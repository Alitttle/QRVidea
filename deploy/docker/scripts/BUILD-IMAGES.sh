#!/usr/bin/env bash
# 构建私有化业务镜像（API/Worker 必须用 Dockerfile.private，避免云端 config 密钥进镜像）
#
# 用法（在 monorepo 根或 private-deploy 下）:
#   RELEASE_VERSION=0.1.0 ./scripts/BUILD-IMAGES.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
REPO_ROOT="$(cd "${ROOT_DIR}/../.." && pwd)"
VERSION="${RELEASE_VERSION:-0.1.0}"

log() { echo "[BUILD-IMAGES] $*" >&2; }
die() { echo "[BUILD-IMAGES] ERROR: $*" >&2; exit 1; }

command -v docker >/dev/null 2>&1 || die "需要 docker"

# 客户 K8s 节点多为 linux/amd64；在 Apple Silicon Mac 上必须显式指定，否则 ctr import 报
# 「no match for platform in manifest」
PLATFORM="${DOCKER_PLATFORM:-linux/amd64}"
log "构建平台 DOCKER_PLATFORM=${PLATFORM}"

# The bootstrap base enables HTTPS apt downloads without changing Node or app dependencies.
BUILD_ARGS=(--build-arg HTTP_PROXY --build-arg HTTPS_PROXY --build-arg NO_PROXY)
BASE_IMAGE="${NODE_IMAGE:-vod-private/node-build:${VERSION}}"
if [[ -z "${NODE_IMAGE:-}" ]]; then
  docker build --platform "${PLATFORM}" "${BUILD_ARGS[@]}" \
    -t "${BASE_IMAGE}" "${ROOT_DIR}/images/node-build"
fi
BUILD_ARGS+=(--build-arg "NODE_IMAGE=${BASE_IMAGE}")

NODE_DIR="${REPO_ROOT}/services/api"
[[ -f "${NODE_DIR}/Dockerfile.private" ]] || die "缺少 ${NODE_DIR}/Dockerfile.private"

# 公钥唯一源：private-deploy/keys；注入 build context（勿拷私钥）
PUBKEY_SRC="${LICENSE_PUBLIC_KEY:-${ROOT_DIR}/keys/license-public.pem}"
[[ -f "${PUBKEY_SRC}" ]] || die "缺少公钥 ${PUBKEY_SRC}（发版前放入 private-deploy/keys/license-public.pem）"
mkdir -p "${NODE_DIR}/keys"
cp -f "${PUBKEY_SRC}" "${NODE_DIR}/keys/license-public.pem"
log "已注入公钥 → ${NODE_DIR}/keys/license-public.pem"

# API / Worker 共用同一镜像；运行时用 NODE_SERVER_TYPE 区分
log "构建 API/Worker（Dockerfile.private, slim）→ vod-private/polyv-cuplayer-node:${VERSION}"
docker build --platform "${PLATFORM}" "${BUILD_ARGS[@]}" -f "${NODE_DIR}/Dockerfile.private" \
  -t "vod-private/polyv-cuplayer-node:${VERSION}" \
  "${NODE_DIR}"

build_if_present() {
  local name="$1"
  local context="$2"
  local dockerfile="${3:-Dockerfile}"
  if [[ ! -f "${context}/${dockerfile}" ]]; then
    log "跳过（无 Dockerfile）: ${name} (${dockerfile})"
    return 0
  fi
  log "构建 ${name}:${VERSION} (${dockerfile})"
  docker build --platform "${PLATFORM}" "${BUILD_ARGS[@]}" -f "${context}/${dockerfile}" \
    -t "vod-private/${name}:${VERSION}" \
    "${context}"
}

build_if_present "cuplayer-admin" "${REPO_ROOT}/apps/b-admin"
build_if_present "mexico-official" "${REPO_ROOT}/apps/a-site" "Dockerfile"
build_if_present "kingsway-front" "${REPO_ROOT}/apps/b-watch" "Dockerfile.private"
build_if_present "kingsway-player" "${REPO_ROOT}/services/player"
build_if_present "global-vod-encoder" "${REPO_ROOT}/services/encoder-worker" "Dockerfile.private"
build_if_present "nginx-vod" "${ROOT_DIR}/images/nginx-vod"
build_if_present "s3mc" "${ROOT_DIR}/images/s3mc"

log "完成。请用 SAVE_IMAGES=1 ./scripts/build-release.sh 或 scripts/SAVE-IMAGES.sh 导出 tar"
echo "vod-private/polyv-cuplayer-node:${VERSION}"
echo "vod-private/cuplayer-admin:${VERSION}"
echo "vod-private/mexico-official:${VERSION}"
echo "vod-private/kingsway-front:${VERSION}"
echo "vod-private/kingsway-player:${VERSION}"
echo "vod-private/global-vod-encoder:${VERSION}"
echo "vod-private/nginx-vod:${VERSION}"
echo "vod-private/s3mc:${VERSION}"
