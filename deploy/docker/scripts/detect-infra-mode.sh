#!/usr/bin/env bash
# 探测中间件拓扑：standalone | cluster
# 规则：节点数 ≥3 且总内存 ≥16G → cluster；否则 standalone
# 额外：探测 StorageClass、可调度 worker 节点数；RustFS distributed 需 ≥4 节点
# 覆盖：VOD_INFRA_MODE=standalone|cluster
set -euo pipefail

_DIM_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "${_DIM_SCRIPT_DIR}/node-filter.sh"

_log_dim() { echo "[detect-infra-mode] $*" >&2; }

mem_total_gb() {
  if [[ "$(uname -s)" == "Darwin" ]]; then
    local bytes
    bytes="$(sysctl -n hw.memsize 2>/dev/null || echo 0)"
    echo $((bytes / 1024 / 1024 / 1024))
    return
  fi
  if [[ -r /proc/meminfo ]]; then
    local kb
    kb="$(awk '/MemTotal/ {print $2}' /proc/meminfo)"
    echo $((kb / 1024 / 1024))
    return
  fi
  echo 0
}

node_count() {
  if command -v kubectl >/dev/null 2>&1 && kubectl get nodes >/dev/null 2>&1; then
    kubectl get nodes --no-headers 2>/dev/null | wc -l | tr -d ' '
    return
  fi
  echo 1
}

# 带 worker / kingsway=job 角色的节点（可选）
worker_node_count() {
  if command -v kubectl >/dev/null 2>&1 && kubectl get nodes >/dev/null 2>&1; then
    local n
    n="$(kubectl get nodes -l 'node-role.kubernetes.io/worker' --no-headers 2>/dev/null | wc -l | tr -d ' ')"
    if [[ "${n}" -eq 0 ]]; then
      n="$(kubectl get nodes -l 'kingsway=job' --no-headers 2>/dev/null | wc -l | tr -d ' ')"
    fi
    echo "${n}"
    return
  fi
  echo 0
}

has_storage_class() {
  if command -v kubectl >/dev/null 2>&1 && kubectl get storageclass >/dev/null 2>&1; then
    local n
    n="$(kubectl get storageclass --no-headers 2>/dev/null | wc -l | tr -d ' ')"
    [[ "${n}" -gt 0 ]]
    return
  fi
  return 1
}

detect_infra_mode() {
  if [[ -n "${VOD_INFRA_MODE:-}" ]]; then
    case "${VOD_INFRA_MODE}" in
      standalone|cluster)
        _log_dim "使用环境变量 VOD_INFRA_MODE=${VOD_INFRA_MODE}"
        echo "${VOD_INFRA_MODE}"
        return 0
        ;;
      *)
        _log_dim "警告: 无效 VOD_INFRA_MODE=${VOD_INFRA_MODE}，忽略"
        ;;
    esac
  fi

  # Compose 路径强制单机
  if [[ "${VOD_DEPLOY_TARGET:-}" == "compose" ]]; then
    _log_dim "Compose 部署 → standalone"
    echo "standalone"
    return 0
  fi

  local nodes sched workers mem elastic
  nodes="$(node_count)"
  sched="$(schedulable_node_count)"
  workers="$(worker_node_count)"
  mem="$(mem_total_gb)"
  elastic="$(elastic_node_count)"
  _log_dim "节点数=${nodes} 可调度(排除弹性)=${sched} 弹性节点=${elastic} worker标签=${workers} 内存约=${mem}G"

  if ! has_storage_class; then
    _log_dim "警告: 未检测到 StorageClass；PVC 可能 Pending（K3s 默认 local-path 通常可用）"
  else
    _log_dim "已检测到 StorageClass"
  fi

  # 可调度节点优先；无则退回总节点数
  local effective="${sched}"
  [[ "${effective}" -gt 0 ]] || effective="${nodes}"

  if [[ "${effective}" -ge 3 && "${mem}" -ge 16 ]]; then
    if [[ "${workers}" -gt 0 && "${workers}" -lt 2 ]]; then
      _log_dim "警告: worker 标签节点 <2，编码 Job 可能排队；仍选 cluster"
    fi
    _log_dim "满足集群条件（≥3 可调度节点且 ≥16G）→ cluster"
    echo "cluster"
    return 0
  fi

  if [[ "${effective}" -eq 2 ]]; then
    _log_dim "2 节点默认 standalone；可加入第 3 节点后设 VOD_INFRA_MODE=cluster"
  fi

  _log_dim "→ standalone"
  echo "standalone"
}

# RustFS distributed 官方建议 ≥4；3 节点 cluster 时 RustFS 仍用 standalone
select_rustfs_mode() {
  local infra="${1:-standalone}"
  local nodes
  nodes="$(schedulable_node_count)"
  [[ "${nodes}" -gt 0 ]] || nodes="$(node_count)"
  if [[ "${infra}" == "cluster" && "${nodes}" -ge 4 ]]; then
    echo "distributed"
  else
    if [[ "${infra}" == "cluster" && "${nodes}" -lt 4 ]]; then
      _log_dim "cluster 但节点 <4 → RustFS 用 standalone（避免 distributed 副本不足）"
    fi
    echo "standalone"
  fi
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  detect_infra_mode
else
  VOD_INFRA_MODE="$(detect_infra_mode)"
  export VOD_INFRA_MODE
  RUSTFS_MODE="$(select_rustfs_mode "${VOD_INFRA_MODE}")"
  export RUSTFS_MODE
fi
