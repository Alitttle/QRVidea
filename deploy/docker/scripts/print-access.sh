#!/usr/bin/env bash
# 打印对外访问地址（安装 / 升级结束共用）
# 用法: source 本文件后 print_vod_access ["标题"]
# 依赖: NS 或 VOD_NAMESPACE；SCRIPTS 或 SCRIPT_DIR（指向 scripts/）

print_vod_access() {
  local title="${1:-vod-private 安装完成}"
  local scripts_dir="${SCRIPTS:-${SCRIPT_DIR:-}}"
  if [[ -z "${scripts_dir}" ]]; then
    scripts_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  fi
  local ns="${NS:-${VOD_NAMESPACE:-vod-private}}"

  # shellcheck disable=SC1091
  source "${scripts_dir}/apply-expose-services.sh"
  # shellcheck disable=SC1091
  source "${scripts_dir}/detect-access-ip.sh"

  local svc_type=""
  svc_type="$(kubectl -n "${ns}" get svc admin-nodeport -o jsonpath='{.spec.type}' 2>/dev/null || true)"

  if [[ "${svc_type}" == "LoadBalancer" ]]; then
    export_lb_access_ips
    if [[ -z "${VOD_LB_IP_ADMIN:-}" ]]; then
      echo "[print-access] admin LoadBalancer EXTERNAL-IP 尚未就绪，再等待最多 ${VOD_LB_WAIT_TIMEOUT:-120}s..." >&2
      wait_service_external_ip admin-nodeport "${VOD_LB_WAIT_TIMEOUT:-120}" >/dev/null 2>&1 || true
      export_lb_access_ips
    fi
  fi

  if [[ "${svc_type}" == "LoadBalancer" && -n "${VOD_LB_IP_ADMIN:-}" ]]; then
    cat <<EOF

========================================
  ${title}（HTTP LoadBalancer）
========================================
  API:     http://${VOD_LB_IP_API:-<pending>}
  Admin:   http://${VOD_LB_IP_ADMIN}
  Official: http://${VOD_LB_IP_OFFICIAL:-<pending>}
  Watch:   http://${VOD_LB_IP_FRONT:-<pending>}
  HLS:     http://${VOD_LB_IP_HLS:-<pending>}
  Player:  http://${VOD_LB_IP_PLAYER:-<pending>}
  RustFS:  http://${VOD_LB_IP_RUSTFS:-<pending>}:9000
  MySQL:   集群内 mysql.vod-private.svc:3306（未走 LB）

  说明: 以上为各 Service 的 EXTERNAL-IP（CLB）；端口为 80（RustFS 为 9000）。
  CLB VIP 可能与机器公网 EIP 不同；重建 LoadBalancer 后 IP 可能变化。
  改回 NodePort: VOD_EXPOSE_MODE=nodeport ./scripts/apply-expose-services.sh
========================================
EOF
  elif [[ "${svc_type}" == "LoadBalancer" ]]; then
    cat <<EOF

========================================
  ${title}（HTTP LoadBalancer，IP 待分配）
========================================
  Admin/API 等 Service 类型已是 LoadBalancer，但 EXTERNAL-IP 仍为空。
  请执行: kubectl -n ${ns} get svc
  待 EXTERNAL-IP 就绪后用 http://<EXTERNAL-IP>/ 访问（Admin 端口 80）。
========================================
EOF
  elif [[ -n "${svc_type}" ]]; then
    local ip
    ip="$(DETECT_ACCESS_IP_VERBOSE=1 detect_nodeport_access_ip)"
    cat <<EOF

========================================
  ${title}（默认 HTTP NodePort）
========================================
  API:     http://${ip}:30015
  Admin:   http://${ip}:30081
  Official: http://${ip}:30082/mexico/
  Watch:   http://${ip}:30112
  HLS:     http://${ip}:30090
  RustFS:  http://${ip}:30900

  强制指定打印地址: NODE_IP=<ip>
  云上公网无节点 EIP 时请用: VOD_EXPOSE_MODE=loadbalancer ./scripts/apply-expose-services.sh
========================================
EOF
  else
    echo "[print-access] 未检测到 K8s Service admin-nodeport，跳过打印访问地址" >&2
  fi
}
