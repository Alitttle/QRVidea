#!/usr/bin/env bash
# 将本地已构建的业务镜像一次性 docker save（多镜像同 tar，层去重）
# 注意：api/worker 共用 vod-private/polyv-cuplayer-node（见 BUILD-IMAGES.sh）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
OUT_DIR="${1:-${ROOT_DIR}/images/saved}"
VERSION="${RELEASE_VERSION:-0.1.0}"

log() { echo "[SAVE-IMAGES] $*" >&2; }
die() { echo "[SAVE-IMAGES] ERROR: $*" >&2; exit 1; }

command -v docker >/dev/null 2>&1 || die "需要 docker"

mkdir -p "${OUT_DIR}"

IMAGES=(
  "vod-private/polyv-cuplayer-node:${VERSION}"
  "vod-private/cuplayer-admin:${VERSION}"
  "vod-private/mexico-official:${VERSION}"
  "vod-private/kingsway-front:${VERSION}"
  "vod-private/kingsway-player:${VERSION}"
  "vod-private/global-vod-encoder:${VERSION}"
  "vod-private/nginx-vod:${VERSION}"
  "vod-private/s3mc:${VERSION}"
)

PRESENT=()
MISSING=0
for img in "${IMAGES[@]}"; do
  if docker image inspect "${img}" >/dev/null 2>&1; then
    PRESENT+=("${img}")
  else
    log "跳过（本地无镜像）: ${img}"
    MISSING=$((MISSING + 1))
  fi
done

[[ "${#PRESENT[@]}" -gt 0 ]] || die "未找到任何业务镜像；请先 docker build"

# 单文件多镜像：共享层只存一份，显著减小安装包
OUT_TAR="${OUT_DIR}/vod-private-images-${VERSION}.tar"
log "docker save (${#PRESENT[@]} images, layer-dedup) → ${OUT_TAR}"
docker save -o "${OUT_TAR}" "${PRESENT[@]}"

# 清理旧版「一镜像一 tar」，避免 load-images 重复导入且体积膨胀
shopt -s nullglob
for old in "${OUT_DIR}"/vod-private_*.tar; do
  log "移除旧单镜像 tar: $(basename "${old}")"
  rm -f "${old}"
done
shopt -u nullglob

(
  cd "${OUT_DIR}"
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 ./*.tar > SHA256SUMS 2>/dev/null || true
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum ./*.tar > SHA256SUMS 2>/dev/null || true
  fi
)

log "完成: saved=1 tar images=${#PRESENT[@]} missing=${MISSING} file=${OUT_TAR}"
echo "${OUT_DIR}"
