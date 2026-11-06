#!/usr/bin/env bash
# Redis Sentinel：注入 auth-pass 到 ConfigMap 并滚动重启 sentinel
set -euo pipefail

NS="${VOD_NAMESPACE:-vod-private}"

log() { echo "[configure-redis-sentinel] $*" >&2; }
die() { echo "[configure-redis-sentinel] ERROR: $*" >&2; exit 1; }

command -v kubectl >/dev/null 2>&1 || die "kubectl required"

REDIS_PASSWORD="${REDIS_PASSWORD:-}"
if [[ -z "${REDIS_PASSWORD}" ]]; then
  REDIS_PASSWORD="$(kubectl -n "${NS}" get secret redis-credentials \
    -o jsonpath='{.data.REDIS_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
fi
[[ -n "${REDIS_PASSWORD}" ]] || die "set REDIS_PASSWORD or secret redis-credentials"

# 读取现有 sentinel.conf，替换/追加 auth-pass
CONF="$(kubectl -n "${NS}" get configmap redis-sentinel-config -o jsonpath='{.data.sentinel\.conf}' 2>/dev/null || true)"
[[ -n "${CONF}" ]] || die "缺少 ConfigMap redis-sentinel-config"

# 去掉旧 auth-pass 行后追加
NEW_CONF="$(printf '%s\n' "${CONF}" | grep -v 'sentinel auth-pass mymaster' || true)"
NEW_CONF="${NEW_CONF}
sentinel auth-pass mymaster ${REDIS_PASSWORD}
"

# 同时确保 redis.conf 有 requirepass
REDIS_CONF="$(kubectl -n "${NS}" get configmap redis-sentinel-config -o jsonpath='{.data.redis\.conf}' 2>/dev/null || true)"
if [[ -n "${REDIS_CONF}" ]]; then
  REDIS_CONF="$(printf '%s\n' "${REDIS_CONF}" | grep -v '^requirepass ' || true)"
  REDIS_CONF="${REDIS_CONF}
requirepass ${REDIS_PASSWORD}
masterauth ${REDIS_PASSWORD}
"
fi

# 用临时文件 + kubectl create --from-file 合并（保留其它 key）
TMP="$(mktemp -d)"
printf '%s\n' "${NEW_CONF}" > "${TMP}/sentinel.conf"
if [[ -n "${REDIS_CONF}" ]]; then
  printf '%s\n' "${REDIS_CONF}" > "${TMP}/redis.conf"
fi

# patch data 字段
if command -v python3 >/dev/null 2>&1; then
  python3 - "${NS}" "${TMP}" <<'PY'
import json, os, subprocess, sys
ns, tmp = sys.argv[1], sys.argv[2]
data = {}
for name in ("sentinel.conf", "redis.conf"):
    path = os.path.join(tmp, name)
    if os.path.isfile(path):
        data[name] = open(path).read()
patch = json.dumps({"data": data})
subprocess.check_call(["kubectl", "-n", ns, "patch", "configmap", "redis-sentinel-config", "--type", "merge", "-p", patch])
PY
else
  die "需要 python3 以安全 patch ConfigMap"
fi

rm -rf "${TMP}"

kubectl -n "${NS}" rollout restart statefulset/redis 2>/dev/null || true
kubectl -n "${NS}" rollout restart deployment/redis-sentinel 2>/dev/null \
  || kubectl -n "${NS}" rollout restart statefulset/redis-sentinel 2>/dev/null || true

log "已注入 sentinel auth-pass / redis requirepass，并尝试滚动重启"
