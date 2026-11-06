#!/usr/bin/env bash
# RustFS 版本选择：钉死 1.0.1（P2：删除 latest/fallback 回退链）
# 覆盖：RUSTFS_VERSION=1.0.1（须对应 manifests/rustfs/versions/<ver>.yaml）
# 用法：
#   source detect-rustfs-version.sh    # 导出 RUSTFS_VERSION
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
VERSIONS_DIR="${ROOT_DIR}/manifests/rustfs/versions"
NS="${VOD_NAMESPACE:-vod-private}"
DEFAULT_VERSION="1.0.1"

log() { echo "[detect-rustfs-version] $*" >&2; }
warn() { echo "[detect-rustfs-version] WARN: $*" >&2; }

rustfs_version_candidates() {
  local ver="${RUSTFS_VERSION:-${DEFAULT_VERSION}}"
  if [[ ! -f "${VERSIONS_DIR}/${ver}.yaml" ]]; then
    warn "缺少 ${VERSIONS_DIR}/${ver}.yaml；回退 ${DEFAULT_VERSION}"
    ver="${DEFAULT_VERSION}"
  fi
  echo "${ver}"
}

# 健康检查：Pod Ready +（可选）mc 探活。无回退链，失败即报错给调用方。
rustfs_health_ok() {
  local ver="${1:-${DEFAULT_VERSION}}"
  log "健康检查 version=${ver}"

  if [[ -n "${RUSTFS_FORCE_HEALTH_FAIL:-}" ]]; then
    warn "RUSTFS_FORCE_HEALTH_FAIL 置位 → 失败"
    return 1
  fi

  # 无集群时：仅检查 values 文件存在（安装前探测）
  if ! command -v kubectl >/dev/null 2>&1 || ! kubectl get ns "${NS}" >/dev/null 2>&1; then
    local values="${VERSIONS_DIR}/${ver}.yaml"
    if [[ -f "${values}" ]]; then
      log "无运行中集群；values 文件存在 → OK (${values})"
      return 0
    fi
    warn "缺少 ${values}"
    return 1
  fi

  # Pod Ready（helm chart label）
  local ready=0
  if kubectl -n "${NS}" get pods -l app=rustfs --no-headers 2>/dev/null | grep -q Running; then
    ready=1
  elif kubectl -n "${NS}" get pods -l app.kubernetes.io/name=rustfs --no-headers 2>/dev/null | grep -q Running; then
    ready=1
  fi
  if [[ "${ready}" -ne 1 ]]; then
    if kubectl -n "${NS}" wait --for=condition=ready pod -l app.kubernetes.io/name=rustfs --timeout=30s 2>/dev/null; then
      ready=1
    elif kubectl -n "${NS}" wait --for=condition=ready pod -l app=rustfs --timeout=30s 2>/dev/null; then
      ready=1
    fi
  fi
  if [[ "${ready}" -ne 1 ]]; then
    warn "RustFS Pod 未 Ready"
    return 1
  fi

  # CrashLoop / ImagePullBackOff 检测
  if kubectl -n "${NS}" get pods -l app.kubernetes.io/name=rustfs -o jsonpath='{range .items[*]}{.status.containerStatuses[0].state.waiting.reason}{"\n"}{end}' 2>/dev/null \
    | grep -Eq 'CrashLoopBackOff|ImagePullBackOff|ErrImagePull|CreateContainerConfigError'; then
    warn "RustFS Pod 处于错误等待态"
    return 1
  fi

  # 可选：mc alias 探活（有 mc 时）
  if command -v mc >/dev/null 2>&1; then
    local endpoint="${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}"
    local access="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
    local secret="${RUSTFS_SECRET_KEY:-}"
    if [[ -z "${secret}" ]]; then
      secret="$(kubectl -n "${NS}" get secret rustfs-credentials -o jsonpath='{.data.RUSTFS_SECRET_KEY}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      access="$(kubectl -n "${NS}" get secret rustfs-credentials -o jsonpath='{.data.RUSTFS_ACCESS_KEY}' 2>/dev/null | base64 -d 2>/dev/null || echo rustfsadmin)"
    fi
    if [[ -n "${secret}" ]]; then
      local alias="vodhealth$$"
      if mc alias set "${alias}" "${endpoint}" "${access}" "${secret}" >/dev/null 2>&1 \
        && mc ls "${alias}" >/dev/null 2>&1; then
        mc alias remove "${alias}" >/dev/null 2>&1 || true
        log "mc 探活 OK"
        return 0
      fi
      mc alias remove "${alias}" >/dev/null 2>&1 || true
      warn "mc 探活失败（Pod Ready 仍算通过）"
    fi
  fi

  log "RustFS Pod Ready → OK"
  return 0
}

select_rustfs_version() {
  local ver
  ver="$(rustfs_version_candidates)"
  log "RustFS 版本: ${ver}"
  if rustfs_health_ok "${ver}"; then
    echo "${ver}"
    return 0
  fi
  # P2：无回退链，失败即报错（由 install.sh 决定是否终止）
  warn "RustFS ${ver} 健康检查失败（无回退版本）"
  echo "${ver}"
  return 1
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  select_rustfs_version
else
  RUSTFS_VERSION_SELECTED="$(select_rustfs_version || true)"
  export RUSTFS_VERSION_SELECTED
  RUSTFS_VERSION="${RUSTFS_VERSION:-${RUSTFS_VERSION_SELECTED:-${DEFAULT_VERSION}}}"
  export RUSTFS_VERSION
fi
