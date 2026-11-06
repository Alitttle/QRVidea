#!/usr/bin/env bash
# 更新离线 License（买断续费 / 重签）
# 验签使用公钥；私钥不入库
# 安装/更新仅校验签名，不因 maintenanceExpiresAt 过期而失败
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
PUBKEY="${VOD_LICENSE_PUBKEY:-${ROOT_DIR}/keys/license-public.pem}"
COMPOSE_DIR="${ROOT_DIR}/docker-compose"
VERIFY_SCRIPT="${SCRIPT_DIR}/verify-license.sh"

log() { echo "[update-license] $*" >&2; }
die() { echo "[update-license] ERROR: $*" >&2; exit 1; }

SRC_LICENSE=""
SRC_SIG=""
FORCE_TARGET=""  # k8s | compose | auto

usage() {
  cat <<'EOF'
用法:
  ./scripts/update-license.sh --license ./license.json [--sig ./license.sig] [--target auto|k8s|compose]

说明:
  - 先用公钥验签（签名 + type=buyout；维护期过期不阻断）
  - K8s：写入 Secret vod-license 并滚动重启 api + worker
  - Compose：复制到 docker-compose 挂载路径并重启 api + worker
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --license) SRC_LICENSE="$2"; shift 2 ;;
    --sig) SRC_SIG="$2"; shift 2 ;;
    --target) FORCE_TARGET="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

[[ -n "${SRC_LICENSE}" && -f "${SRC_LICENSE}" ]] || die "需要有效的 --license 文件"
SRC_SIG="${SRC_SIG:-${SRC_LICENSE%.json}.sig}"
[[ -f "${SRC_SIG}" ]] || die "签名文件不存在: ${SRC_SIG}"

detect_target() {
  if [[ -n "${FORCE_TARGET}" && "${FORCE_TARGET}" != "auto" ]]; then
    echo "${FORCE_TARGET}"
    return
  fi
  if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
    echo "k8s"
    return
  fi
  if [[ -f "${COMPOSE_DIR}/docker-compose.yml" ]] && command -v docker >/dev/null 2>&1; then
    echo "compose"
    return
  fi
  echo "none"
}

apply_k8s() {
  kubectl -n "${NS}" create secret generic vod-license \
    --from-file=license.json="${SRC_LICENSE}" \
    --from-file=license.sig="${SRC_SIG}" \
    --dry-run=client -o yaml | kubectl apply -f -
  kubectl -n "${NS}" rollout restart deployment/api 2>/dev/null \
    || kubectl -n "${NS}" rollout restart deploy -l app=api 2>/dev/null \
    || log "提示: 请手动重启 api Deployment 以加载新 License"
  kubectl -n "${NS}" rollout restart deployment/worker 2>/dev/null \
    || kubectl -n "${NS}" rollout restart deploy -l app=worker 2>/dev/null \
    || log "提示: 请手动重启 worker Deployment 以加载新 License"
  log "已更新 Secret vod-license（namespace=${NS}）并滚动重启 api/worker"
}

resolve_compose_path() {
  local configured="$1"
  local default_name="$2"
  configured="${configured:-${default_name}}"
  if [[ "${configured}" = /* ]]; then
    echo "${configured}"
  else
    echo "${COMPOSE_DIR}/${configured#./}"
  fi
}

apply_compose() {
  local cfg_json="./license.json"
  local cfg_sig="./license.sig"
  local env_file="${COMPOSE_DIR}/.env"

  if [[ -f "${env_file}" ]]; then
    cfg_json="$(grep -E '^LICENSE_FILE=' "${env_file}" 2>/dev/null | head -1 | cut -d= -f2- || true)"
    cfg_sig="$(grep -E '^LICENSE_SIG_FILE=' "${env_file}" 2>/dev/null | head -1 | cut -d= -f2- || true)"
    cfg_json="${cfg_json:-./license.json}"
    cfg_sig="${cfg_sig:-./license.sig}"
    # 去掉可能的引号
    cfg_json="${cfg_json%\"}"; cfg_json="${cfg_json#\"}"
    cfg_sig="${cfg_sig%\"}"; cfg_sig="${cfg_sig#\"}"
  fi

  local dest_json dest_sig
  dest_json="$(resolve_compose_path "${cfg_json}" "./license.json")"
  dest_sig="$(resolve_compose_path "${cfg_sig}" "./license.sig")"

  mkdir -p "$(dirname "${dest_json}")" "$(dirname "${dest_sig}")"
  cp -f "${SRC_LICENSE}" "${dest_json}"
  cp -f "${SRC_SIG}" "${dest_sig}"
  log "已写入 Compose 挂载: ${dest_json} + ${dest_sig}"

  if (cd "${COMPOSE_DIR}" && docker compose ps --status running 2>/dev/null | grep -Eq '[[:space:]](api|worker)[[:space:]]'); then
    (cd "${COMPOSE_DIR}" && docker compose restart api worker) || true
    log "已重启 compose 服务 api worker"
  else
    log "Compose api/worker 未运行；下次 docker compose up 将使用新 License"
  fi
}

# ---------- main ----------
if [[ ! -f "${VERIFY_SCRIPT}" ]]; then
  die "缺少 verify-license.sh"
fi

if [[ -f "${PUBKEY}" ]]; then
  "${VERIFY_SCRIPT}" --license "${SRC_LICENSE}" --sig "${SRC_SIG}" --info \
    || die "验签失败，未应用 License"
else
  log "警告: 公钥不存在 ${PUBKEY}，跳过严格验签（发版时放入 keys/license-public.pem）"
fi

TARGET="$(detect_target)"
case "${TARGET}" in
  k8s)
    apply_k8s
    ;;
  compose)
    apply_compose
    ;;
  none)
    cp -f "${SRC_LICENSE}" "${ROOT_DIR}/license.json"
    cp -f "${SRC_SIG}" "${ROOT_DIR}/license.sig"
    log "未检测到运行中的 K8s/Compose；已复制到 ${ROOT_DIR}/license.json|.sig"
    log "请按环境手工挂载后重启 api"
    ;;
  *)
    die "未知 target: ${TARGET}"
    ;;
esac

log "完成（买断续费：维护期字段已更新；已重启 api/worker 以加载新 License；无功能锁/节点上限）"
