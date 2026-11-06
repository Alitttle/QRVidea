#!/usr/bin/env bash
# 探测部署目标：compose（Docker Compose）或 k8s（K3s/K8s）
# 输出：VOD_DEPLOY_TARGET=compose|k8s（stdout 最后一行也可被 source）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC2034
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

_log_ddt() { echo "[detect-deploy-target] $*" >&2; }

detect_deploy_target() {
  # 显式覆盖优先
  if [[ -n "${VOD_DEPLOY_TARGET:-}" ]]; then
    case "${VOD_DEPLOY_TARGET}" in
      compose|k8s)
        _log_ddt "使用环境变量 VOD_DEPLOY_TARGET=${VOD_DEPLOY_TARGET}"
        echo "${VOD_DEPLOY_TARGET}"
        return 0
        ;;
      *)
        _log_ddt "警告: 无效 VOD_DEPLOY_TARGET=${VOD_DEPLOY_TARGET}，忽略并自动探测"
        ;;
    esac
  fi

  local uname_s
  uname_s="$(uname -s)"

  # macOS → Compose（演示/验收）
  if [[ "${uname_s}" == "Darwin" ]]; then
    _log_ddt "检测到 macOS → compose"
    echo "compose"
    return 0
  fi

  # Linux：已有可用 kubectl 上下文 → k8s
  if command -v kubectl >/dev/null 2>&1; then
    if kubectl cluster-info >/dev/null 2>&1; then
      _log_ddt "检测到可用 Kubernetes 集群 → k8s"
      echo "k8s"
      return 0
    fi
  fi

  # Linux：已安装 k3s
  if [[ -x /usr/local/bin/k3s ]] || command -v k3s >/dev/null 2>&1; then
    _log_ddt "检测到 k3s → k8s"
    echo "k8s"
    return 0
  fi

  # Linux 无 K8s：由 install.sh 安装 k3s 后走 k8s
  if [[ "${uname_s}" == "Linux" ]]; then
    _log_ddt "Linux 且无现成 K8s → 将安装 k3s，目标 k8s"
    echo "k8s"
    return 0
  fi

  # 兜底：有 Docker 则 compose
  if command -v docker >/dev/null 2>&1; then
    _log_ddt "兜底：检测到 Docker → compose"
    echo "compose"
    return 0
  fi

  _log_ddt "无法判定部署目标，默认 k8s"
  echo "k8s"
}

# 被 source 时设置变量；直接执行时打印
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  detect_deploy_target
else
  VOD_DEPLOY_TARGET="$(detect_deploy_target)"
  export VOD_DEPLOY_TARGET
fi
