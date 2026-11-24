#!/usr/bin/env bash
# Ensure RustFS buckets stay private and nginx-vod can read via AK/SK (SigV4).
# Idempotent. Supports K8s (mc in pod/job) and Compose (docker run mc).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NS="${NS:-vod-private}"

log() { echo "[rustfs-auth] $*" >&2; }
warn() { echo "[rustfs-auth] WARN: $*" >&2; }

MC_IMAGE="${MC_IMAGE:-vod-private/s3mc:${IMAGE_TAG:-0.1.0}}"
RUSTFS_ACCESS_KEY="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
RUSTFS_SECRET_KEY="${RUSTFS_SECRET_KEY:-}"
BUCKETS=(vod-upload vod-mp4 vod-material)

if [[ -z "${RUSTFS_SECRET_KEY}" ]]; then
  if command -v kubectl >/dev/null 2>&1 && kubectl -n "${NS}" get secret rustfs-credentials >/dev/null 2>&1; then
    RUSTFS_ACCESS_KEY="$(kubectl -n "${NS}" get secret rustfs-credentials -o jsonpath='{.data.RUSTFS_ACCESS_KEY}' | base64 -d)"
    RUSTFS_SECRET_KEY="$(kubectl -n "${NS}" get secret rustfs-credentials -o jsonpath='{.data.RUSTFS_SECRET_KEY}' | base64 -d)"
  fi
fi

if [[ -z "${RUSTFS_SECRET_KEY}" ]]; then
  warn "RUSTFS_SECRET_KEY 未设置且无法从 Secret 读取；跳过"
  exit 0
fi

ensure_buckets_private() {
  local endpoint="$1"
  local mc_bin="${2:-mc}"
  "${mc_bin}" alias set local "${endpoint}" "${RUSTFS_ACCESS_KEY}" "${RUSTFS_SECRET_KEY}"
  local b
  for b in "${BUCKETS[@]}"; do
    "${mc_bin}" mb -p "local/${b}" 2>/dev/null || true
    # 强制私有：禁止匿名 download（nginx-vod 用 AK/SK SigV4 拉流）
    "${mc_bin}" anonymous set none "local/${b}" || exit 1
  done
  log "buckets private: ${BUCKETS[*]}"
}

# Prefer in-cluster Job if kubectl available
if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
  ENDPOINT="${RUSTFS_INTERNAL_ENDPOINT:-http://rustfs.${NS}.svc:9000}"
  log "K8s: ensure private buckets via mc Job → ${ENDPOINT}"
  kubectl -n "${NS}" delete job rustfs-nginx-vod-auth --ignore-not-found >/dev/null 2>&1 || true
  cat <<EOF | kubectl apply -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: rustfs-nginx-vod-auth
  namespace: ${NS}
spec:
  ttlSecondsAfterFinished: 120
  template:
    spec:
      restartPolicy: OnFailure
      containers:
        - name: mc
          image: ${MC_IMAGE}
          env:
            - name: S3_ACCESS_KEY
              value: "${RUSTFS_ACCESS_KEY}"
            - name: S3_SECRET_KEY
              value: "${RUSTFS_SECRET_KEY}"
            - name: S3_ENDPOINT
              value: "${ENDPOINT}"
          command: ["/bin/sh", "-c"]
          args:
            - |
              set -e
              mc alias set local "\${S3_ENDPOINT}" "\${S3_ACCESS_KEY}" "\${S3_SECRET_KEY}"
              for b in vod-upload vod-mp4; do
                mc mb -p "local/\$b" || true
                mc anonymous set none "local/\$b" || exit 1
              done
              mc mb -p local/vod-material || true
              mc anonymous set none local/vod-material || exit 1
              echo ok
EOF
  kubectl -n "${NS}" wait --for=condition=complete job/rustfs-nginx-vod-auth --timeout=120s \
    || warn "Job 未在超时内完成（RustFS 可能尚未 Ready）"
  exit 0
fi

# Compose / local: docker run mc against published RustFS port
if command -v docker >/dev/null 2>&1; then
  ENDPOINT="${RUSTFS_PUBLIC_ENDPOINT:-http://host.docker.internal:30900}"
  # On Linux compose network, prefer service name when run from compose network
  if docker network ls --format '{{.Name}}' | grep -q 'vod-private'; then
    ENDPOINT="${RUSTFS_INTERNAL_ENDPOINT:-http://rustfs:9000}"
    NET_ARGS=(--network vod-private_default)
  else
    NET_ARGS=()
  fi
  log "Compose: ensure private buckets → ${ENDPOINT}"
  # mc 镜像 ENTRYPOINT 已是 mc；必须覆盖为 sh，否则会变成 mc /bin/sh -c ...
  docker run --rm "${NET_ARGS[@]}" \
    --entrypoint /bin/sh \
    -e S3_ACCESS_KEY="${RUSTFS_ACCESS_KEY}" \
    -e S3_SECRET_KEY="${RUSTFS_SECRET_KEY}" \
    "${MC_IMAGE}" \
    -c "
      mc alias set local '${ENDPOINT}' \"\${S3_ACCESS_KEY}\" \"\${S3_SECRET_KEY}\" &&
      for b in vod-upload vod-mp4; do
        mc mb -p local/\$b || true
        mc anonymous set none local/\$b || exit 1
      done
      mc mb -p local/vod-material || true
      mc anonymous set none local/vod-material || exit 1
    "
  exit 0
fi

warn "无 kubectl/docker，跳过 bucket 策略配置"
exit 0
