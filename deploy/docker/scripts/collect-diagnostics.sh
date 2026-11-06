#!/usr/bin/env bash
# 采集诊断信息（发给厂商支持）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
OUT_DIR="${DIAG_OUT_DIR:-${ROOT_DIR}/diagnostics/$(date -u +%Y%m%dT%H%M%SZ)}"
API_BASE="${API_HOST:-http://127.0.0.1:30015}"

log() { echo "[collect-diagnostics] $*" >&2; }
die() { echo "[collect-diagnostics] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  ./scripts/collect-diagnostics.sh [--out-dir ./diagnostics/manual]

采集:
  - release-manifest.json 版本
  - schema_version / vod_schema_migrations（若可连 MySQL）
  - deploy-info curl
  - Redis 编码队列深度
  - kubectl/compose 状态与日志尾部
  - 环境变量 dump（脱敏）
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

mkdir -p "${OUT_DIR}"
log "输出目录: ${OUT_DIR}"

redact_env() {
  # 脱敏：密码/密钥/token 类
  sed -E \
    -e 's/(PASSWORD|SECRET|TOKEN|KEY|PASS|CREDENTIAL|PRIVATE)([^=]*)=.*/\1\2=***REDACTED***/Ig' \
    -e 's/(AKID[A-Za-z0-9]+)/***REDACTED***/g'
}

[[ -f "${ROOT_DIR}/release-manifest.json" ]] && cp -f "${ROOT_DIR}/release-manifest.json" "${OUT_DIR}/"

{
  echo "collectedAt=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "uname=$(uname -a 2>/dev/null || true)"
  echo "deployTarget=${VOD_DEPLOY_TARGET:-unknown}"
  if [[ -f "${ROOT_DIR}/release-manifest.json" ]] && command -v python3 >/dev/null 2>&1; then
    python3 -c "import json; m=json.load(open('${ROOT_DIR}/release-manifest.json')); print('releaseVersion='+str(m.get('version','')))"
  fi
} > "${OUT_DIR}/env.txt"

# 脱敏环境变量快照
{
  echo "# redacted process-relevant env"
  env | grep -E '^(MYSQL_|REDIS_|RUSTFS_|VOD_|DEPLOY_|NODE_|STORAGE_|ENCODER_|API_|LICENSE_)' | redact_env || true
} > "${OUT_DIR}/env-redacted.txt" 2>/dev/null || true

# deploy-info
if command -v curl >/dev/null 2>&1; then
  log "curl deploy-info"
  curl -sf --max-time 5 "${API_BASE}/deploy-info" > "${OUT_DIR}/deploy-info.json" 2>"${OUT_DIR}/deploy-info.err" \
    || curl -sf --max-time 5 "${API_BASE}/api/deploy-info" > "${OUT_DIR}/deploy-info.json" 2>>"${OUT_DIR}/deploy-info.err" \
    || echo '{"error":"unreachable"}' > "${OUT_DIR}/deploy-info.json"
fi

# schema_version / migrations
query_schema() {
  local pass="${MYSQL_ROOT_PASSWORD:-${MYSQL_PASSWORD:-}}"
  local host="${MYSQL_HOST:-127.0.0.1}"
  local port="${MYSQL_PORT:-3306}"
  local user="${MYSQL_USER:-root}"
  if ! command -v mysql >/dev/null 2>&1; then
    echo "mysql_client=missing"
    return 0
  fi
  local args=(-h"${host}" -P"${port}" -u"${user}" -N -e)
  if [[ -n "${pass}" ]]; then
    args=(-h"${host}" -P"${port}" -u"${user}" -p"${pass}" -N -e)
  fi
  {
    echo "-- vod_schema_migrations"
    mysql "${args[@]}" "SELECT filename, applied_at FROM cuplayer.vod_schema_migrations ORDER BY id;" 2>/dev/null \
      || echo "(table missing or unreachable)"
  } > "${OUT_DIR}/schema_migrations.txt"
}

if [[ -f "${ROOT_DIR}/docker-compose/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/docker-compose/.env" || true
  set +a
fi
query_schema || true

# queue depth
queue_depth() {
  local host="${REDIS_HOST:-127.0.0.1}"
  local port="${REDIS_PORT:-6379}"
  local pass="${REDIS_PASSWORD:-}"
  if ! command -v redis-cli >/dev/null 2>&1; then
    echo "redis_cli=missing" > "${OUT_DIR}/queue-depth.txt"
    return 0
  fi
  {
    if [[ -n "${pass}" ]]; then
      echo "encode_queue_llen=$(redis-cli -h "${host}" -p "${port}" -a "${pass}" --no-auth-warning LLEN cuplayer:encode:queue 2>/dev/null || echo err)"
      echo "encode_running_scard=$(redis-cli -h "${host}" -p "${port}" -a "${pass}" --no-auth-warning SCARD cuplayer:encode:running 2>/dev/null || echo err)"
    else
      echo "encode_queue_llen=$(redis-cli -h "${host}" -p "${port}" LLEN cuplayer:encode:queue 2>/dev/null || echo err)"
      echo "encode_running_scard=$(redis-cli -h "${host}" -p "${port}" SCARD cuplayer:encode:running 2>/dev/null || echo err)"
    fi
  } > "${OUT_DIR}/queue-depth.txt"
}
queue_depth || true

if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
  log "采集 K8s 状态 namespace=${NS}"
  kubectl -n "${NS}" get all,cm,pvc,ingress -o wide > "${OUT_DIR}/k8s-get-all.txt" 2>&1 || true
  kubectl -n "${NS}" get secret -o name > "${OUT_DIR}/k8s-secrets-names.txt" 2>&1 || true
  kubectl -n "${NS}" describe nodes > "${OUT_DIR}/k8s-nodes.txt" 2>&1 || true
  # ConfigMap（无 Secret 明文）
  kubectl -n "${NS}" get configmap vod-private-config -o yaml > "${OUT_DIR}/vod-private-config.yaml" 2>&1 || true
  for dep in api worker admin front nginx-vod; do
    kubectl -n "${NS}" logs "deploy/${dep}" --tail=200 > "${OUT_DIR}/logs-${dep}.txt" 2>&1 || true
  done
  # 编码 Job / 事件 / RustFS 健康
  kubectl -n "${NS}" get jobs,pods -l app.kubernetes.io/component=encoder -o wide \
    > "${OUT_DIR}/k8s-encoder-jobs.txt" 2>&1 || true
  kubectl -n "${NS}" get jobs -o wide > "${OUT_DIR}/k8s-jobs-all.txt" 2>&1 || true
  kubectl -n "${NS}" get events --sort-by=.lastTimestamp > "${OUT_DIR}/k8s-events.txt" 2>&1 || true
  if command -v mc >/dev/null 2>&1; then
    {
      echo "# RustFS bucket list (best-effort)"
      mc alias set voddiag "${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}" \
        "${RUSTFS_ACCESS_KEY:-rustfsadmin}" "${RUSTFS_SECRET_KEY:-}" >/dev/null 2>&1 || true
      mc ls voddiag 2>&1 || echo "mc ls failed"
      mc alias remove voddiag >/dev/null 2>&1 || true
    } > "${OUT_DIR}/rustfs-admin-info.txt" 2>&1 || true
  fi
  # License 指纹（不落签名原文）
  if kubectl -n "${NS}" get secret vod-license >/dev/null 2>&1; then
    kubectl -n "${NS}" get secret vod-license -o jsonpath='{.metadata.name}{.metadata.uid}' \
      > "${OUT_DIR}/license-fingerprint.txt" 2>&1 || true
  fi
elif [[ -f "${ROOT_DIR}/docker-compose/docker-compose.yml" ]] && command -v docker >/dev/null 2>&1; then
  log "采集 Compose 状态"
  (cd "${ROOT_DIR}/docker-compose" && docker compose ps -a) > "${OUT_DIR}/compose-ps.txt" 2>&1 || true
  for svc in api worker admin front nginx-vod mysql redis rustfs; do
    (cd "${ROOT_DIR}/docker-compose" && docker compose logs --tail=200 "${svc}") \
      > "${OUT_DIR}/logs-${svc}.txt" 2>&1 || true
  done
else
  log "未检测到 K8s/Compose，仅保存基础信息"
fi

TAR="${OUT_DIR}.tar.gz"
tar -C "$(dirname "${OUT_DIR}")" -czf "${TAR}" "$(basename "${OUT_DIR}")"
log "完成: ${TAR}"
echo "${TAR}"
