#!/usr/bin/env bash
# 可调度节点过滤：排除 TKE eklet 等无法本地 import 镜像的弹性节点
# 供 detect-infra-mode / load-images-k8s / scale-app-replicas source
#
# 禁止对弹性节点执行 kubectl cordon（共享集群会影响其它业务）。
# 仅在计数/导入镜像时「跳过」弹性节点，不改节点调度状态。
#
# VOD_INCLUDE_ELASTIC_NODES=1  — 不过滤（调试）
# VOD_CORDON_ELASTIC_NODES     — 已废弃，任何取值都不会 cordon

_log_nf() { echo "[node-filter] $*" >&2; }

is_elastic_node_name() {
  case "${1:-}" in
    eklet-*|virtual-kubelet*|vk-*) return 0 ;;
    *) return 1 ;;
  esac
}

is_elastic_node() {
  local name="${1:-}"
  [[ -n "${name}" ]] || return 1
  [[ "${VOD_INCLUDE_ELASTIC_NODES:-0}" == "1" ]] && return 1
  is_elastic_node_name "${name}" && return 0
  local inst eklet
  inst="$(kubectl get node "${name}" -o jsonpath='{.metadata.labels.node\.kubernetes\.io/instance-type}' 2>/dev/null || true)"
  [[ "${inst}" == "eklet" ]] && return 0
  eklet="$(kubectl get node "${name}" -o jsonpath='{.metadata.labels.eks\.tke\.cloud\.tencent\.com/eklet}' 2>/dev/null || true)"
  [[ "${eklet}" == "true" || "${eklet}" == "1" ]] && return 0
  return 1
}

list_schedulable_nodes() {
  if ! command -v kubectl >/dev/null 2>&1 || ! kubectl get nodes >/dev/null 2>&1; then
    return 0
  fi
  local name status rest
  while read -r name status rest; do
    [[ -n "${name}" ]] || continue
    [[ "${status}" == "Ready" ]] || continue
    [[ "${rest}" == *SchedulingDisabled* ]] && continue
    if is_elastic_node "${name}"; then
      continue
    fi
    echo "${name}"
  done < <(kubectl get nodes --no-headers 2>/dev/null || true)
}

# Ready、可调度、排除弹性 → 用于副本数 / 镜像导入
schedulable_node_count() {
  if command -v kubectl >/dev/null 2>&1 && kubectl get nodes >/dev/null 2>&1; then
    list_schedulable_nodes | wc -l | tr -d ' '
    return
  fi
  echo 1
}

elastic_node_count() {
  if ! command -v kubectl >/dev/null 2>&1 || ! kubectl get nodes >/dev/null 2>&1; then
    echo 0
    return
  fi
  local name n=0 inst eklet
  while read -r name _; do
    [[ -n "${name}" ]] || continue
    if is_elastic_node_name "${name}"; then
      n=$((n + 1))
      continue
    fi
    inst="$(kubectl get node "${name}" -o jsonpath='{.metadata.labels.node\.kubernetes\.io/instance-type}' 2>/dev/null || true)"
    eklet="$(kubectl get node "${name}" -o jsonpath='{.metadata.labels.eks\.tke\.cloud\.tencent\.com/eklet}' 2>/dev/null || true)"
    if [[ "${inst}" == "eklet" || "${eklet}" == "true" || "${eklet}" == "1" ]]; then
      n=$((n + 1))
    fi
  done < <(kubectl get nodes --no-headers 2>/dev/null || true)
  echo "${n}"
}

# 历史兼容：曾用于 cordon eklet；现永久 no-op，禁止改共享集群节点调度状态。
cordon_elastic_nodes() {
  if [[ -n "${VOD_CORDON_ELASTIC_NODES:-}" && "${VOD_CORDON_ELASTIC_NODES}" != "0" ]]; then
    _log_nf "忽略 VOD_CORDON_ELASTIC_NODES=${VOD_CORDON_ELASTIC_NODES}：已禁止 cordon 弹性节点"
  fi
  return 0
}
