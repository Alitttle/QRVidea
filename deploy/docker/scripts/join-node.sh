#!/usr/bin/env bash
# 将新节点加入已有 K3s 集群（仅 k8s 路径）
# License 买断模型：不检查节点数上限
set -euo pipefail

log() { echo "[join-node] $*" >&2; }
die() { echo "[join-node] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  ./scripts/join-node.sh --server https://<master-ip>:6443 --token <node-token>

在 master 上获取 token:
  sudo cat /var/lib/rancher/k3s/server/node-token

环境变量:
  K3S_URL / K3S_TOKEN  可代替参数

说明:
  - 仅 Linux；macOS / Compose 不支持跨机 join
  - 加入后可在 master 执行: sudo k3s kubectl get nodes
  - 加入后可重跑 detect-encoder-resources.sh 刷新并发建议
EOF
}

SERVER="${K3S_URL:-}"
TOKEN="${K3S_TOKEN:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --server) SERVER="$2"; shift 2 ;;
    --token) TOKEN="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

[[ "$(uname -s)" == "Linux" ]] || die "join-node 仅支持 Linux"
[[ -n "${SERVER}" && -n "${TOKEN}" ]] || { usage; die "需要 --server 与 --token"; }

if command -v k3s >/dev/null 2>&1 || [[ -x /usr/local/bin/k3s ]]; then
  log "检测到已安装 k3s，将以 agent 加入"
else
  log "安装 k3s agent..."
  curl -sfL https://get.k3s.io | K3S_URL="${SERVER}" K3S_TOKEN="${TOKEN}" sh -s - agent
  log "k3s agent 安装完成"
  exit 0
fi

# 已安装时写入服务配置并重启（stub）
log "请确认 /etc/systemd/system/k3s-agent.service.env 含 K3S_URL/K3S_TOKEN 后执行:"
log "  systemctl restart k3s-agent"
log "加入后可选: ./scripts/detect-encoder-resources.sh"
