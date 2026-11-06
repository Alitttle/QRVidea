#!/usr/bin/env bash
# 按可调度节点数设置无状态业务副本；worker 固定 1
#
# 规则：
#   app_replicas = min(max(schedulable, 1), VOD_APP_REPLICAS_MAX)  默认 MAX=3
#   覆盖：VOD_APP_REPLICAS=<n>  （worker 仍为 1，可用 VOD_WORKER_REPLICAS 覆盖，默认 1）
#
# 用法：
#   source 后：compute_app_replicas <sched> ； scale_app_replicas_k8s
#   直接执行：./scale-app-replicas.sh   （对当前集群执行 scale）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"

_log_sar() { echo "[scale-app-replicas] $*" >&2; }

# 纯函数：根据可调度节点数计算业务副本（便于单测）
compute_app_replicas() {
  local sched="${1:-1}"
  local max="${VOD_APP_REPLICAS_MAX:-3}"
  local n

  if [[ -n "${VOD_APP_REPLICAS:-}" ]]; then
    n="${VOD_APP_REPLICAS}"
  else
    n="${sched}"
    [[ "${n}" =~ ^[0-9]+$ ]] || n=1
    [[ "${n}" -lt 1 ]] && n=1
    [[ "${max}" =~ ^[0-9]+$ ]] || max=3
    [[ "${max}" -lt 1 ]] && max=1
    [[ "${n}" -gt "${max}" ]] && n="${max}"
  fi

  [[ "${n}" =~ ^[0-9]+$ ]] || n=1
  [[ "${n}" -lt 1 ]] && n=1
  echo "${n}"
}

compute_worker_replicas() {
  local n="${VOD_WORKER_REPLICAS:-1}"
  [[ "${n}" =~ ^[0-9]+$ ]] || n=1
  # 产品约束：默认且推荐为 1；显式 >1 仅调试用并告警
  if [[ "${n}" -ne 1 ]]; then
    _log_sar "WARN: VOD_WORKER_REPLICAS=${n}（推荐保持 1，多实例可能重复消费）"
  fi
  [[ "${n}" -lt 1 ]] && n=1
  echo "${n}"
}

# 无状态业务 + HLS；不含 worker / 中间件
APP_SCALE_DEPLOYS=(api admin front player nginx-vod)

scale_app_replicas_k8s() {
  command -v kubectl >/dev/null 2>&1 || {
    _log_sar "无 kubectl，跳过"
    return 0
  }
  kubectl -n "${NS}" get ns "${NS}" >/dev/null 2>&1 || {
    _log_sar "namespace ${NS} 不存在，跳过"
    return 0
  }

  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/node-filter.sh"
  # 禁止 cordon eklet；仅用 list_schedulable_nodes 排除弹性节点做副本估算

  local sched elastic=0
  sched="$(schedulable_node_count)"
  elastic="$(elastic_node_count)"

  local app_n worker_n
  app_n="$(compute_app_replicas "${sched}")"
  worker_n="$(compute_worker_replicas)"

  if [[ "${elastic}" -gt 0 ]]; then
    _log_sar "已排除 ${elastic} 个弹性节点（eklet 等，无法本地 import 镜像）"
  fi
  _log_sar "可调度节点(排除弹性)=${sched} → 业务副本=${app_n}（上限 VOD_APP_REPLICAS_MAX=${VOD_APP_REPLICAS_MAX:-3}） worker=${worker_n}"

  local dep
  for dep in "${APP_SCALE_DEPLOYS[@]}"; do
    if kubectl -n "${NS}" get deploy "${dep}" >/dev/null 2>&1; then
      kubectl -n "${NS}" scale "deploy/${dep}" --replicas="${app_n}" >/dev/null
      _log_sar "deploy/${dep} → ${app_n}"
    fi
  done

  if kubectl -n "${NS}" get deploy worker >/dev/null 2>&1; then
    kubectl -n "${NS}" scale deploy/worker --replicas="${worker_n}" >/dev/null
    _log_sar "deploy/worker → ${worker_n}"
  fi

  # CPU/内存 HPA（worker 除外；子进程调用避免与 apply-hpa 循环 source）
  if [[ -x "${SCRIPT_DIR}/apply-hpa.sh" || -f "${SCRIPT_DIR}/apply-hpa.sh" ]]; then
    bash "${SCRIPT_DIR}/apply-hpa.sh" || _log_sar "WARN: HPA 未完全成功（可稍后重跑 scripts/apply-hpa.sh）"
  fi
}

if [[ "${BASH_SOURCE[0]:-}" == "${0}" ]]; then
  scale_app_replicas_k8s
fi
