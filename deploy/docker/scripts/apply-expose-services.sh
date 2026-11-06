#!/usr/bin/env bash
# 按 VOD_EXPOSE_MODE 应用对外 Service：nodeport（默认）| loadbalancer
# 并回写 vod-private-config 公网 URL（供 Admin/Front 运行时注入）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"

_log_ex() { echo "[apply-expose] $*" >&2; }
_warn_ex() { echo "[apply-expose] WARN: $*" >&2; }

# 从现网 admin Service 推断暴露模式（升级未显式指定 VOD_EXPOSE_MODE 时用）
detect_cluster_expose_mode() {
  local t label
  t="$(kubectl -n "${NS}" get svc admin-nodeport -o jsonpath='{.spec.type}' 2>/dev/null || true)"
  case "${t}" in
    LoadBalancer) echo loadbalancer; return 0 ;;
    NodePort) echo nodeport; return 0 ;;
  esac
  label="$(kubectl -n "${NS}" get svc admin-nodeport -o jsonpath='{.metadata.labels.expose}' 2>/dev/null || true)"
  case "${label}" in
    loadbalancer) echo loadbalancer; return 0 ;;
    nodeport) echo nodeport; return 0 ;;
  esac
  return 1
}

resolve_expose_mode() {
  local mode="${VOD_EXPOSE_MODE:-}"
  if [[ -z "${mode}" ]]; then
    # 升级默认勿把 LoadBalancer 误打回 NodePort（否则 http://IP/ :80 会失效）
    mode="$(detect_cluster_expose_mode 2>/dev/null || true)"
    mode="${mode:-nodeport}"
  fi
  mode="$(echo "${mode}" | tr '[:upper:]' '[:lower:]')"
  case "${mode}" in
    nodeport|loadbalancer|lb)
      [[ "${mode}" == "lb" ]] && mode="loadbalancer"
      echo "${mode}"
      ;;
    *)
      _warn_ex "无效 VOD_EXPOSE_MODE=${VOD_EXPOSE_MODE}，回退 nodeport"
      echo "nodeport"
      ;;
  esac
}

wait_service_external_ip() {
  local svc="$1"
  local timeout="${2:-${VOD_LB_WAIT_TIMEOUT:-180}}"
  local elapsed=0 ip=""
  while [[ "${elapsed}" -lt "${timeout}" ]]; do
    ip="$(kubectl -n "${NS}" get svc "${svc}" -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || true)"
    if [[ -z "${ip}" ]]; then
      ip="$(kubectl -n "${NS}" get svc "${svc}" -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || true)"
    fi
    if [[ -n "${ip}" && "${ip}" != "<pending>" ]]; then
      echo "${ip}"
      return 0
    fi
    sleep 5
    elapsed=$((elapsed + 5))
  done
  return 1
}

# 导出供 print_access 使用：VOD_LB_IP_ADMIN 等
export_lb_access_ips() {
  local svc role ip
  for role in api admin official front hls player rustfs; do
    case "${role}" in
      api) svc=api-nodeport ;;
      admin) svc=admin-nodeport ;;
      official) svc=official-nodeport ;;
      front) svc=front-nodeport ;;
      hls) svc=hls-nodeport ;;
      player) svc=player-nodeport ;;
      rustfs) svc=rustfs-nodeport ;;
    esac
    ip="$(kubectl -n "${NS}" get svc "${svc}" -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || true)"
    if [[ -z "${ip}" ]]; then
      ip="$(kubectl -n "${NS}" get svc "${svc}" -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || true)"
    fi
    export "VOD_LB_IP_$(echo "${role}" | tr '[:lower:]' '[:upper:]')=${ip}"
  done
}

# 合并 patch ConfigMap 公网 URL 并滚动依赖服务
patch_public_endpoint_args() {
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/merge-configmap.sh"
  if [[ "$#" -eq 0 ]]; then
    return 0
  fi
  merge_configmap_literals "${NS}" vod-private-config "$@" \
    && _log_ex "已更新 vod-private-config 公网 endpoint" \
    || _warn_ex "更新 ConfigMap 公网 endpoint 失败（可稍后手工 patch）"
  for dep in api admin official front; do
    kubectl -n "${NS}" rollout restart "deploy/${dep}" >/dev/null 2>&1 || true
  done
}

patch_public_endpoints_from_lb() {
  local admin_ip="${VOD_LB_IP_ADMIN:-}"
  local front_ip="${VOD_LB_IP_FRONT:-}"
  local hls_ip="${VOD_LB_IP_HLS:-}"
  local api_ip="${VOD_LB_IP_API:-}"
  local rustfs_ip="${VOD_LB_IP_RUSTFS:-}"
  local player_ip="${VOD_LB_IP_PLAYER:-}"
  [[ -n "${admin_ip}" || -n "${api_ip}" ]] || return 0

  local args=()
  [[ -n "${api_ip}" ]] && args+=("apiHost=http://${api_ip}")
  [[ -n "${admin_ip}" ]] && args+=("adminDomain=http://${admin_ip}")
  [[ -n "${front_ip}" ]] && args+=("watchDomain=http://${front_ip}" "frontEndUrl=http://${front_ip}")
  [[ -n "${hls_ip}" ]] && args+=("vodHlsDomain=http://${hls_ip}")
  if [[ -n "${rustfs_ip}" ]]; then
    args+=("rustfsPublicEndpoint=http://${rustfs_ip}:9000")
    args+=("materialCdnBase=http://${rustfs_ip}:9000/vod-material")
  fi
  if [[ -n "${player_ip}" ]]; then
    args+=("playerScriptUrl=http://${player_ip}/vod-player.min.js")
  elif [[ -n "${admin_ip}" ]]; then
    # 极端情况 player LB 未就绪时勿留 127.0.0.1
    _warn_ex "player EXTERNAL-IP 为空，playerScriptUrl 未更新"
  fi

  if [[ "${#args[@]}" -gt 0 ]]; then
    patch_public_endpoint_args "${args[@]}"
  fi
}

patch_public_endpoints_from_nodeport() {
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/detect-access-ip.sh"
  local ip
  # NodePort 必须用节点可达 IP，禁止用「出口公网 IP」（本机 Multipass/跳板机 EIP ≠ NodePort 入口）
  ip="$(detect_nodeport_access_ip 2>/dev/null || true)"
  if [[ -z "${ip}" ]]; then
    _warn_ex "未能探测访问 IP，保留 ConfigMap 默认 127.0.0.1（仅本机浏览器可用）"
    return 0
  fi
  _log_ex "NodePort 节点 IP → ${ip}，回写 ConfigMap（可用 NODE_IP= 覆盖）"
  patch_public_endpoint_args \
    "apiHost=http://${ip}:30015" \
    "adminDomain=http://${ip}:30081" \
    "officialDomain=http://${ip}:30082" \
    "watchDomain=http://${ip}:30112" \
    "frontEndUrl=http://${ip}:30112" \
    "vodHlsDomain=http://${ip}:30090" \
    "rustfsPublicEndpoint=http://${ip}:30900" \
    "materialCdnBase=http://${ip}:30900/vod-material" \
    "playerScriptUrl=http://${ip}:30088/vod-player.min.js"
}

apply_expose_services_k8s() {
  local mode
  mode="$(resolve_expose_mode)"
  export VOD_EXPOSE_MODE="${mode}"
  _log_ex "对外暴露模式: ${mode}（VOD_EXPOSE_MODE）"

  if [[ "${mode}" == "loadbalancer" ]]; then
    _log_ex "应用 LoadBalancer Service（云上会创建 CLB，注意费用；测完可改回 nodeport）"
    kubectl apply -f "${ROOT_DIR}/manifests/ingress/loadbalancer-services.yaml"
    _log_ex "等待 admin EXTERNAL-IP（timeout=${VOD_LB_WAIT_TIMEOUT:-180}s）..."
    local admin_ip=""
    if admin_ip="$(wait_service_external_ip admin-nodeport)"; then
      _log_ex "admin LoadBalancer → ${admin_ip}"
    else
      _warn_ex "等待 LoadBalancer IP 超时；Service 可能仍 Pending（权限/配额）。可 kubectl -n ${NS} get svc 查看"
    fi
    # 尽量等 player 也就绪（Admin 依赖 playerScriptUrl）
    wait_service_external_ip player-nodeport 90 >/dev/null 2>&1 || true
    wait_service_external_ip api-nodeport 60 >/dev/null 2>&1 || true
    export_lb_access_ips
    patch_public_endpoints_from_lb || true
  else
    kubectl apply -f "${ROOT_DIR}/manifests/ingress/nodeport-services.yaml"
    patch_public_endpoints_from_nodeport || true
  fi
}

if [[ "${BASH_SOURCE[0]:-}" == "${0}" ]]; then
  apply_expose_services_k8s
fi
