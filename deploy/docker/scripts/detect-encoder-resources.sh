#!/usr/bin/env bash
# 按节点 CPU/内存估算编码并发与 Job 资源请求
# 写入建议值到 stdout（KEY=VALUE），install.sh 写入 vod-private-config
set -euo pipefail

log() { echo "[detect-encoder-resources] $*" >&2; }

cpu_cores() {
  if [[ "$(uname -s)" == "Darwin" ]]; then
    sysctl -n hw.ncpu 2>/dev/null || echo 2
    return
  fi
  nproc 2>/dev/null || grep -c ^processor /proc/cpuinfo 2>/dev/null || echo 2
}

mem_gb() {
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
  echo 4
}

detect_encoder_resources() {
  local cores mem
  cores="$(cpu_cores)"
  mem="$(mem_gb)"
  log "本机/首节点 CPU=${cores} 内存=${mem}G"

  # 粗略：每路编码约 1 核 + 2G；至少留 2 核给系统与 API
  local max_jobs=1
  local cpu_req="1000m"
  local mem_req="2048Mi"

  if [[ "${cores}" -ge 8 && "${mem}" -ge 16 ]]; then
    max_jobs=2
    cpu_req="2000m"
    mem_req="4096Mi"
  fi
  if [[ "${cores}" -ge 16 && "${mem}" -ge 32 ]]; then
    max_jobs=4
    cpu_req="4000m"
    mem_req="8192Mi"
  fi

  # 环境变量覆盖
  max_jobs="${ENCODER_MAX_CONCURRENT_JOBS:-${max_jobs}}"
  cpu_req="${ENCODER_CPU_REQUEST:-${cpu_req}}"
  mem_req="${ENCODER_MEMORY_REQUEST:-${mem_req}}"

  log "建议 maxConcurrentJobs=${max_jobs} cpu=${cpu_req} memory=${mem_req}"
  echo "ENCODER_MAX_CONCURRENT_JOBS=${max_jobs}"
  echo "ENCODER_CPU_REQUEST=${cpu_req}"
  echo "ENCODER_MEMORY_REQUEST=${mem_req}"
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  detect_encoder_resources
else
  # shellcheck disable=SC1090
  eval "$(detect_encoder_resources)"
  export ENCODER_MAX_CONCURRENT_JOBS ENCODER_CPU_REQUEST ENCODER_MEMORY_REQUEST
fi
