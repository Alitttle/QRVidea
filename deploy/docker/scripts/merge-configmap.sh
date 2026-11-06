#!/usr/bin/env bash
# 合并更新 ConfigMap：只 patch 指定 key，不整表覆盖
# 用法:
#   source merge-configmap.sh
#   merge_configmap_literals vod-private vod-private-config apiHost=http://x encoder.maxConcurrentJobs=2
set -euo pipefail

merge_configmap_literals() {
  local ns="$1"
  local name="$2"
  shift 2
  [[ $# -gt 0 ]] || return 0

  if ! command -v kubectl >/dev/null 2>&1; then
    echo "[merge-configmap] ERROR: kubectl required" >&2
    return 1
  fi

  # 确保 ConfigMap 存在
  if ! kubectl -n "${ns}" get configmap "${name}" >/dev/null 2>&1; then
    kubectl -n "${ns}" create configmap "${name}" --dry-run=client -o yaml | kubectl apply -f -
  fi

  # 用 kubectl patch --type merge 合并 data 字段
  local patch_json='{"data":{'
  local first=1
  local kv key val
  for kv in "$@"; do
    key="${kv%%=*}"
    val="${kv#*=}"
    # JSON escape
    val="${val//\\/\\\\}"
    val="${val//\"/\\\"}"
    if [[ "${first}" -eq 1 ]]; then
      first=0
    else
      patch_json+=','
    fi
    patch_json+="\"${key}\":\"${val}\""
  done
  patch_json+='}}'

  kubectl -n "${ns}" patch configmap "${name}" --type merge -p "${patch_json}"
}
