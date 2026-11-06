#!/usr/bin/env bash
# 确保 helm 可用（RustFS 等 chart 依赖）。可 source 后 ensure_helm，或直接执行。
# 与 install_k3s_if_needed 同理：裸机/K3s 环境常无预装 helm，不能静默跳过 RustFS。
set -euo pipefail

_helm_log() { echo "[ensure-helm] $*" >&2; }
_helm_die() { echo "[ensure-helm] ERROR: $*" >&2; exit 1; }

# 已在 PATH 或常见路径
helm_bin() {
  if command -v helm >/dev/null 2>&1; then
    command -v helm
    return 0
  fi
  local p
  for p in /usr/local/bin/helm /usr/bin/helm; do
    if [[ -x "${p}" ]]; then
      echo "${p}"
      return 0
    fi
  done
  return 1
}

# 下载官方 get-helm-3（需出网）；可用 HELM_INSTALL_DIR 覆盖安装目录（默认 /usr/local/bin）
install_helm_binary() {
  [[ "$(uname -s)" == "Linux" ]] || _helm_die "自动安装 helm 仅支持 Linux（当前 $(uname -s)）。请先安装 helm 后重试。"
  command -v curl >/dev/null 2>&1 || _helm_die "需要 curl 以下载 helm"
  local dest="${HELM_INSTALL_DIR:-/usr/local/bin}"
  _helm_log "未检测到 helm，正在安装到 ${dest}（get-helm-3）..."
  if [[ -w "${dest}" ]] || [[ "$(id -u)" -eq 0 ]]; then
    curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | HELM_INSTALL_DIR="${dest}" bash
  else
    curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | HELM_INSTALL_DIR="${dest}" sudo -E bash
  fi
  hash -r 2>/dev/null || true
  helm_bin >/dev/null || _helm_die "helm 安装后仍不可用（检查 ${dest}/helm 与 PATH）"
  _helm_log "helm 已就绪: $(helm_bin) ($("$(helm_bin)" version --short 2>/dev/null || true))"
}

# 保证当前 shell 能执行 helm；成功后 export 无额外变量（依赖 PATH）
ensure_helm() {
  local bin=""
  if bin="$(helm_bin)"; then
    _helm_log "已找到 helm: ${bin}"
    # 不在 PATH 时临时补上
    case ":${PATH}:" in
      *":$(dirname "${bin}"):"*) ;;
      *) export PATH="$(dirname "${bin}"):${PATH}" ;;
    esac
    return 0
  fi
  if [[ "${VOD_SKIP_HELM_INSTALL:-0}" == "1" ]]; then
    _helm_die "未找到 helm，且 VOD_SKIP_HELM_INSTALL=1。RustFS 需要 helm，请安装 helm 或去掉该变量后重试。"
  fi
  install_helm_binary
  bin="$(helm_bin)" || _helm_die "helm 安装失败"
  case ":${PATH}:" in
    *":$(dirname "${bin}"):"*) ;;
    *) export PATH="$(dirname "${bin}"):${PATH}" ;;
  esac
}

if [[ "${BASH_SOURCE[0]:-}" == "${0}" ]]; then
  ensure_helm
  helm version
fi
