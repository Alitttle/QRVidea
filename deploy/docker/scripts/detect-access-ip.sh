#!/usr/bin/env bash
# 探测安装完成后打印用的访问 IP：优先外网，其次节点 ExternalIP，再次 InternalIP
# 可 source 后调用 detect_access_ip；也可直接执行打印一行 IP
set -euo pipefail

is_ipv4() {
  local ip="${1:-}"
  [[ "${ip}" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || return 1
  local o IFS=.
  # shellcheck disable=SC2086
  set -- ${ip}
  for o in "$1" "$2" "$3" "$4"; do
    [[ "${o}" -ge 0 && "${o}" -le 255 ]] 2>/dev/null || return 1
  done
  return 0
}

# RFC1918 / 链路本地 / loopback → 内网
is_private_ipv4() {
  local ip="${1:-}"
  is_ipv4 "${ip}" || return 0
  case "${ip}" in
    10.*|192.168.*|127.*|169.254.*) return 0 ;;
  esac
  local a b
  a="${ip%%.*}"
  b="${ip#*.}"
  b="${b%%.*}"
  if [[ "${a}" -eq 172 && "${b}" -ge 16 && "${b}" -le 31 ]]; then
    return 0
  fi
  return 1
}

is_public_ipv4() {
  local ip="${1:-}"
  is_ipv4 "${ip}" || return 1
  is_private_ipv4 "${ip}" && return 1
  return 0
}

# 从本机出口探测公网 IP（短超时；失败静默）
probe_egress_public_ip() {
  local url ip=""
  for url in \
    "https://api.ipify.org" \
    "https://ifconfig.me/ip" \
    "http://metadata.tencentyun.com/latest/meta-data/public-ipv4"; do
    ip="$(curl -fsS --connect-timeout 2 --max-time 3 "${url}" 2>/dev/null | tr -d '[:space:]' || true)"
    if is_public_ipv4 "${ip}"; then
      echo "${ip}"
      return 0
    fi
  done
  return 1
}

kubectl_node_ip() {
  local kind="$1" # ExternalIP | InternalIP
  command -v kubectl >/dev/null 2>&1 || return 1
  # 取第一个非空地址（任意节点）
  local raw
  raw="$(kubectl get nodes -o jsonpath="{.items[*].status.addresses[?(@.type==\"${kind}\")].address}" 2>/dev/null || true)"
  # jsonpath 多值空格分隔
  local ip
  for ip in ${raw}; do
    if is_ipv4 "${ip}"; then
      echo "${ip}"
      return 0
    fi
  done
  return 1
}

# 输出一行：优先 NODE_IP → ExternalIP → 出口公网 → InternalIP → 127.0.0.1
# 若设置 DETECT_ACCESS_IP_VERBOSE=1，额外向 stderr 说明来源
detect_access_ip() {
  local ip="" src=""

  if [[ -n "${NODE_IP:-}" ]]; then
    ip="${NODE_IP}"
    src="NODE_IP"
  elif ip="$(kubectl_node_ip ExternalIP)"; then
    src="kubectl ExternalIP"
  elif ip="$(probe_egress_public_ip)"; then
    src="egress public"
  elif ip="$(kubectl_node_ip InternalIP)"; then
    src="kubectl InternalIP"
  else
    ip="127.0.0.1"
    src="fallback"
  fi

  if [[ "${DETECT_ACCESS_IP_VERBOSE:-0}" == "1" ]]; then
    echo "[detect-access-ip] ${src} → ${ip}" >&2
  fi
  echo "${ip}"
}

# NodePort 打印专用：不用「本机出口公网 IP」（跳板机 EIP ≠ 节点 NodePort 入口）
# 优先 NODE_IP → 节点 ExternalIP → 节点 InternalIP → 127.0.0.1
# 若仅有内网节点 IP，调用方可提示改用 LoadBalancer
detect_nodeport_access_ip() {
  local ip="" src=""

  if [[ -n "${NODE_IP:-}" ]]; then
    ip="${NODE_IP}"
    src="NODE_IP"
  elif ip="$(kubectl_node_ip ExternalIP)"; then
    src="kubectl ExternalIP"
  elif ip="$(kubectl_node_ip InternalIP)"; then
    src="kubectl InternalIP"
  else
    ip="127.0.0.1"
    src="fallback"
  fi

  if [[ "${DETECT_ACCESS_IP_VERBOSE:-0}" == "1" ]]; then
    echo "[detect-access-ip] nodeport ${src} → ${ip}" >&2
  fi
  echo "${ip}"
}

# 若当前打印 IP 为公网，附带内网提示（可选）
detect_access_ip_internal_hint() {
  local pub="${1:-}"
  local int=""
  int="$(kubectl_node_ip InternalIP 2>/dev/null || true)"
  if [[ -n "${int}" && "${int}" != "${pub}" ]]; then
    echo "${int}"
  fi
}

if [[ "${BASH_SOURCE[0]:-}" == "${0}" ]]; then
  DETECT_ACCESS_IP_VERBOSE="${DETECT_ACCESS_IP_VERBOSE:-0}" detect_access_ip
fi
