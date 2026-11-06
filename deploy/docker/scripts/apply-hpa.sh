#!/usr/bin/env bash
# 为无状态业务 Deployment 应用 HPA（CPU + 内存）
# worker 不扩缩（多实例易重复消费）
#
# 环境变量：
#   VOD_ENABLE_HPA=0           关闭（默认开启）
#   VOD_HPA_CPU_TARGET         CPU 目标利用率 %，默认 50
#   VOD_HPA_MEMORY_TARGET      内存目标利用率 %，默认 70
#   VOD_HPA_MAX                最大副本，默认 6（且 >= min）
#   VOD_APP_REPLICAS*          影响 min（与 scale-app-replicas 相同规则）
#
# 依赖：集群 metrics-server（kubectl top nodes 可用）；缺失时跳过并告警
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"

_log_hpa() { echo "[apply-hpa] $*" >&2; }
_warn_hpa() { echo "[apply-hpa] WARN: $*" >&2; }

# shellcheck disable=SC1091
source "${SCRIPT_DIR}/scale-app-replicas.sh"

# min/max：min=按节点算出的基线；max=VOD_HPA_MAX（默认 6）
compute_hpa_bounds() {
  local sched="${1:-1}"
  local min max
  min="$(compute_app_replicas "${sched}")"
  max="${VOD_HPA_MAX:-6}"
  [[ "${max}" =~ ^[0-9]+$ ]] || max=6
  [[ "${max}" -lt 1 ]] && max=1
  if [[ "${max}" -lt "${min}" ]]; then
    max="${min}"
  fi
  echo "${min} ${max}"
}

metrics_server_ready() {
  command -v kubectl >/dev/null 2>&1 || return 1
  # 任意一种成功即认为可用
  if kubectl get apiservice v1beta1.metrics.k8s.io -o jsonpath='{.status.conditions[?(@.type=="Available")].status}' 2>/dev/null \
    | grep -qi true; then
    return 0
  fi
  if kubectl top nodes >/dev/null 2>&1; then
    return 0
  fi
  return 1
}

apply_one_hpa() {
  local name="$1" min="$2" max="$3"
  local cpu_t="${VOD_HPA_CPU_TARGET:-50}"
  local mem_t="${VOD_HPA_MEMORY_TARGET:-70}"
  [[ "${cpu_t}" =~ ^[0-9]+$ ]] || cpu_t=50
  [[ "${mem_t}" =~ ^[0-9]+$ ]] || mem_t=70

  kubectl -n "${NS}" get deploy "${name}" >/dev/null 2>&1 || return 0

  kubectl apply -f - <<EOF
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ${name}
  namespace: ${NS}
  labels:
    app: ${name}
    app.kubernetes.io/part-of: vod-private
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ${name}
  minReplicas: ${min}
  maxReplicas: ${max}
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: ${cpu_t}
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: ${mem_t}
EOF
  _log_hpa "HPA ${name}: min=${min} max=${max} cpu=${cpu_t}% memory=${mem_t}%"
}

apply_app_hpa_k8s() {
  if [[ "${VOD_ENABLE_HPA:-1}" == "0" ]]; then
    _log_hpa "VOD_ENABLE_HPA=0，跳过"
    return 0
  fi
  command -v kubectl >/dev/null 2>&1 || {
    _warn_hpa "无 kubectl，跳过"
    return 0
  }
  kubectl -n "${NS}" get ns "${NS}" >/dev/null 2>&1 || {
    _warn_hpa "namespace ${NS} 不存在，跳过"
    return 0
  }

  if ! metrics_server_ready; then
    _warn_hpa "未检测到 metrics-server（kubectl top / metrics API 不可用），跳过 HPA"
    _warn_hpa "安装 metrics-server 后可重跑: ${SCRIPT_DIR}/apply-hpa.sh"
    return 0
  fi

  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/node-filter.sh"
  local sched min max
  sched="$(schedulable_node_count)"
  read -r min max <<<"$(compute_hpa_bounds "${sched}")"

  _log_hpa "可调度节点=${sched} → HPA min=${min} max=${max}"

  local dep
  for dep in "${APP_SCALE_DEPLOYS[@]}"; do
    apply_one_hpa "${dep}" "${min}" "${max}" || _warn_hpa "HPA ${dep} 应用失败"
  done
}

if [[ "${BASH_SOURCE[0]:-}" == "${0}" ]]; then
  apply_app_hpa_k8s
fi
