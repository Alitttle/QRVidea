#!/usr/bin/env bash
# 离线镜像加载：docker load / nerdctl / ctr（多 socket）
# 由 install.sh / upgrade.sh 在 apply 应用前调用
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

log() { echo "[load-images] $*" >&2; }
warn() { echo "[load-images] WARN: $*" >&2; }
die() { echo "[load-images] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  ./scripts/load-images.sh [--dir ./images] [--tar ./images/api.tar]

环境变量:
  IMAGES_TAR            单个 tar（可含多镜像）
  IMAGES_DIR            镜像目录
  CONTAINERD_ADDRESS    显式指定 containerd.sock
EOF
}

IMAGES_DIR=""
EXTRA_TAR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir) IMAGES_DIR="$2"; shift 2 ;;
    --tar) EXTRA_TAR="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

CANDIDATE_DIRS=()
[[ -n "${IMAGES_DIR}" ]] && CANDIDATE_DIRS+=("${IMAGES_DIR}")
CANDIDATE_DIRS+=(
  "${ROOT_DIR}/images"
  "${ROOT_DIR}/../images"
)

resolve_dirs() {
  local d
  for d in "${CANDIDATE_DIRS[@]}"; do
    if [[ -d "${d}" ]]; then
      echo "${d}"
    fi
  done
}

collect_tars() {
  local -a tars=()
  if [[ -n "${IMAGES_TAR:-}" && -f "${IMAGES_TAR}" ]]; then
    tars+=("${IMAGES_TAR}")
  fi
  if [[ -n "${EXTRA_TAR}" && -f "${EXTRA_TAR}" ]]; then
    tars+=("${EXTRA_TAR}")
  fi
  local dir
  while IFS= read -r dir; do
    [[ -z "${dir}" ]] && continue
    local f
    for f in "${dir}"/*.tar "${dir}"/*.tar.gz; do
      [[ -f "${f}" ]] || continue
      tars+=("${f}")
    done
    for sub in middleware saved; do
      if [[ -d "${dir}/${sub}" ]]; then
        for f in "${dir}/${sub}"/*.tar "${dir}/${sub}"/*.tar.gz; do
          [[ -f "${f}" ]] || continue
          tars+=("${f}")
        done
      fi
    done
  done < <(resolve_dirs)

  if [[ "${#tars[@]}" -eq 0 ]]; then
    return 0
  fi
  printf '%s\n' "${tars[@]}" | awk 'NF && !seen[$0]++'
}

docker_daemon_ok() {
  command -v docker >/dev/null 2>&1 || return 1
  docker info >/dev/null 2>&1
}

containerd_sock_candidates() {
  local -a socks=()
  [[ -n "${CONTAINERD_ADDRESS:-}" ]] && socks+=("${CONTAINERD_ADDRESS}")
  socks+=(
    /run/containerd/containerd.sock
    /var/run/containerd/containerd.sock
    /run/k3s/containerd/containerd.sock
    /var/run/k3s/containerd/containerd.sock
    /run/k0s/containerd.sock
    /var/run/docker/containerd/containerd.sock
  )
  local s
  for s in "${socks[@]}"; do
    [[ -S "${s}" ]] && echo "${s}"
  done | awk 'NF && !seen[$0]++'
}

ctr_cmd_prefix() {
  # 输出可 eval 的前缀，如: ctr   或  k3s ctr
  if command -v ctr >/dev/null 2>&1; then
    echo "ctr"
    return 0
  fi
  if [[ -x /usr/local/bin/k3s ]]; then
    echo "k3s ctr"
    return 0
  fi
  if [[ -x /usr/bin/k3s ]]; then
    echo "k3s ctr"
    return 0
  fi
  if [[ -x /usr/bin/ctr ]]; then
    echo "/usr/bin/ctr"
    return 0
  fi
  return 1
}

import_with_docker() {
  local tar="$1"
  if [[ "${tar}" == *.tar.gz ]]; then
    gunzip -c "${tar}" | docker load
  else
    docker load -i "${tar}"
  fi
}

import_with_nerdctl() {
  local tar="$1"
  command -v nerdctl >/dev/null 2>&1 || return 1
  if [[ "${tar}" == *.tar.gz ]]; then
    gunzip -c "${tar}" | nerdctl -n k8s.io load
  else
    nerdctl -n k8s.io load -i "${tar}"
  fi
}

import_with_ctr() {
  local tar="$1"
  local prefix sock
  prefix="$(ctr_cmd_prefix)" || return 1

  local -a socks=()
  while IFS= read -r sock; do
    [[ -n "${sock}" ]] && socks+=("${sock}")
  done < <(containerd_sock_candidates)

  if [[ "${#socks[@]}" -eq 0 ]]; then
    # 仍尝试默认路径（有的环境 socket 权限导致 -S 检测失败）
    socks+=(/run/containerd/containerd.sock)
  fi

  local err=""
  for sock in "${socks[@]}"; do
    log "尝试 ctr address=${sock}"
    # shellcheck disable=SC2086
    if [[ "${tar}" == *.tar.gz ]]; then
      if err="$(gunzip -c "${tar}" | ${prefix} --address "${sock}" -n k8s.io images import - 2>&1)"; then
        return 0
      fi
    else
      if err="$(${prefix} --address "${sock}" -n k8s.io images import "${tar}" 2>&1)"; then
        return 0
      fi
    fi
    warn "ctr@${sock} 失败: ${err}"
  done
  return 1
}

import_one() {
  local tar="$1"
  log "导入 ${tar}"
  if docker_daemon_ok; then
    import_with_docker "${tar}"
    return 0
  fi
  if command -v docker >/dev/null 2>&1; then
    warn "检测到 docker 客户端但无法连接 daemon，尝试 nerdctl/ctr"
  fi
  if import_with_nerdctl "${tar}"; then
    return 0
  fi
  if import_with_ctr "${tar}"; then
    return 0
  fi
  die "无法导入镜像。请在可访问 containerd 的节点执行（需 root）：
  ctr -n k8s.io images import ${tar}
或设置 CONTAINERD_ADDRESS=/path/to/containerd.sock 后重跑。
多节点集群需在每个可调度节点导入，或推到私有仓库后改 imagePullPolicy。"
}

main() {
  local -a list=()
  while IFS= read -r line; do
    [[ -n "${line}" ]] && list+=("${line}")
  done < <(collect_tars)

  if [[ "${#list[@]}" -eq 0 ]]; then
    warn "未找到镜像 tar（IMAGES_TAR / images/*.tar）；跳过加载"
    return 0
  fi

  local t
  for t in "${list[@]}"; do
    import_one "${t}" || die "导入失败: ${t}"
  done
  log "完成，共 ${#list[@]} 个包"
}

main "$@"
