#!/usr/bin/env bash
# 重新探测编码资源并回写 worker/api 环境变量 + ConfigMap，重启 worker
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"

log() { echo "[reconfigure-encoder] $*" >&2; }
die() { echo "[reconfigure-encoder] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  ./scripts/reconfigure-encoder.sh
  ENCODER_MAX_CONCURRENT_JOBS=2 ./scripts/reconfigure-encoder.sh

效果:
  1. 运行 detect-encoder-resources.sh
  2. 更新 ConfigMap vod-private-config 的 encoder.*
  3. kubectl set env api/worker（或 compose .env + restart）
  4. 滚动重启 worker（及可选 encoder-worker）
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

# shellcheck disable=SC1091
source "${SCRIPT_DIR}/detect-encoder-resources.sh"
log() { echo "[reconfigure-encoder] $*" >&2; }
log "编码并发=${ENCODER_MAX_CONCURRENT_JOBS} cpu=${ENCODER_CPU_REQUEST} mem=${ENCODER_MEMORY_REQUEST}"

is_k8s=0
if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
  is_k8s=1
fi

if [[ "${is_k8s}" -eq 1 ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/merge-configmap.sh"
  merge_configmap_literals "${NS}" vod-private-config \
    "encoder.maxConcurrentJobs=${ENCODER_MAX_CONCURRENT_JOBS}" \
    "encoder.cpuRequest=${ENCODER_CPU_REQUEST}" \
    "encoder.memoryRequest=${ENCODER_MEMORY_REQUEST}"

  # Deployment 通过 configMapKeyRef 读取 encoder.*；只更新 ConfigMap + 滚动重启，
  # 勿再用 set env 写字面量（否则下次 install apply 会 value/valueFrom 冲突）。
  for dep in api worker; do
    if kubectl -n "${NS}" get deploy "${dep}" >/dev/null 2>&1; then
      kubectl -n "${NS}" set env "deploy/${dep}" \
        "VOD_MAX_CONCURRENT_ENCODES-" \
        "VOD_ENCODER_CPU-" \
        "VOD_ENCODER_MEMORY-" \
        >/dev/null 2>&1 || true
    fi
  done

  kubectl -n "${NS}" rollout restart deployment/worker 2>/dev/null || true
  kubectl -n "${NS}" rollout restart deployment/api 2>/dev/null || true
  kubectl -n "${NS}" rollout restart deployment/encoder-worker 2>/dev/null || true
  log "已更新 ConfigMap encoder.* 并滚动重启 api/worker（经 valueFrom 生效）"
  exit 0
fi

# Compose
compose_dir="${ROOT_DIR}/docker-compose"
[[ -f "${compose_dir}/docker-compose.yml" ]] || die "未检测到 K8s namespace 或 Compose"

{
  echo "VOD_MAX_CONCURRENT_ENCODES=${ENCODER_MAX_CONCURRENT_JOBS}"
  echo "VOD_ENCODER_CPU=${ENCODER_CPU_REQUEST}"
  echo "VOD_ENCODER_MEMORY=${ENCODER_MEMORY_REQUEST}"
  echo "ENCODER_MAX_CONCURRENT_JOBS=${ENCODER_MAX_CONCURRENT_JOBS}"
} >> "${compose_dir}/.env"

if command -v docker >/dev/null 2>&1; then
  (cd "${compose_dir}" && docker compose up -d api worker encoder-worker)
  log "已更新 Compose .env 并重启 api/worker/encoder-worker"
else
  die "需要 docker"
fi
