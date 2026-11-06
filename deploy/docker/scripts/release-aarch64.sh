#!/usr/bin/env bash
# 一键发版（仅 linux/arm64 / aarch64）：供 Apple Silicon Multipass、ARM 服务器自测
#
# 用法（在 private-deploy/ 下，或仓库根目录）:
#   ./scripts/release-aarch64.sh --version 0.1.0
#   ./private-deploy/scripts/release-aarch64.sh --version 0.1.0
#
# 说明:
#   - 与 release.sh 并行：客户默认包仍用 release.sh（linux/amd64）
#   - 产物：dist/vod-private-<ver>-aarch64.tar.gz
#   - 包内 release-manifest.json.imagePlatform=linux/arm64
#   - 默认不上传 COS；需要时加 --upload
set -euo pipefail

export DOCKER_PLATFORM=linux/arm64
export VOD_IMAGE_PLATFORM=linux/arm64
export RELEASE_ARCH_SUFFIX=aarch64

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

log() { echo "[release-aarch64] $*" >&2; }
die() { echo "[release-aarch64] ERROR: $*" >&2; exit 1; }

VERSION=""
OUT_DIR="${ROOT_DIR}/dist"
OFFLINE_BUNDLE=0
SKIP_BUILD=0
SKIP_SAVE=0
SKIP_UPLOAD=1
DRY_RUN=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/release-aarch64.sh --version 0.1.0 [选项]

选项:
  --version VER       安装包与镜像 tag 版本（必填）
  --out-dir DIR       输出目录（默认 ./dist）
  --offline-bundle    额外生成中间件离线 save 清单
  --skip-build        跳过 docker build
  --skip-save         跳过 docker save（不推荐）
  --skip-upload       跳过 COS（默认已跳过）
  --upload            上传 COS（文件名带 -aarch64）
  --dry-run           只打印将执行的步骤
  -h, --help          帮助

产物:
  dist/vod-private-<ver>-aarch64.tar.gz

客户 amd64 包请用:
  ./scripts/release.sh --version 0.1.0

带源码的包:
  ./scripts/release-with-source.sh --version 0.1.0 --arch aarch64

只打源码包（与学生本地调试，无架构后缀）:
  ./scripts/release-with-source.sh --version 0.1.0 --source-only
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) VERSION="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --offline-bundle) OFFLINE_BUNDLE=1; shift ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --skip-save) SKIP_SAVE=1; shift ;;
    --skip-upload) SKIP_UPLOAD=1; shift ;;
    --upload) SKIP_UPLOAD=0; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1（见 --help）" ;;
  esac
done

if [[ -z "${VERSION}" ]]; then
  if [[ -f "${ROOT_DIR}/release-manifest.json" ]] && command -v python3 >/dev/null 2>&1; then
    VERSION="$(python3 -c "import json; print(json.load(open('${ROOT_DIR}/release-manifest.json')).get('version','') or '')")"
  fi
fi
[[ -n "${VERSION}" ]] || die "需要 --version（或在 release-manifest.json 中设置 version）"

PKG_BASENAME="vod-private-${VERSION}-${RELEASE_ARCH_SUFFIX}"
TARBALL="${OUT_DIR}/${PKG_BASENAME}.tar.gz"

log "version=${VERSION} platform=${DOCKER_PLATFORM} package=${PKG_BASENAME}.tar.gz out-dir=${OUT_DIR} skip-build=${SKIP_BUILD} skip-save=${SKIP_SAVE} skip-upload=${SKIP_UPLOAD}"

if [[ "${DRY_RUN}" -eq 1 ]]; then
  [[ "${SKIP_BUILD}" -eq 1 ]] || log "DRY: DOCKER_PLATFORM=${DOCKER_PLATFORM} RELEASE_VERSION=${VERSION} ${SCRIPT_DIR}/BUILD-IMAGES.sh"
  [[ "${SKIP_SAVE}" -eq 1 ]] || log "DRY: SAVE_IMAGES=1 RELEASE_ARCH_SUFFIX=${RELEASE_ARCH_SUFFIX} → build-release"
  log "DRY: ${SCRIPT_DIR}/build-release.sh --version ${VERSION} --out-dir ${OUT_DIR}"
  log "DRY: 产物 ${TARBALL}"
  [[ "${SKIP_UPLOAD}" -eq 1 ]] || log "DRY: upload-release-cos.sh --file ${TARBALL}"
  exit 0
fi

command -v docker >/dev/null 2>&1 || die "需要 docker"

if command -v python3 >/dev/null 2>&1 && [[ -f "${ROOT_DIR}/release-manifest.json" ]]; then
  python3 - "${ROOT_DIR}/release-manifest.json" "${VERSION}" "${VOD_IMAGE_PLATFORM}" <<'PY'
import json, sys
path, ver, platform = sys.argv[1], sys.argv[2], sys.argv[3]
m = json.load(open(path))
m["version"] = ver
m["imagePlatform"] = platform
images = m.get("images") or {}
for k, v in list(images.items()):
    if isinstance(v, str) and ":" in v:
        images[k] = v.rsplit(":", 1)[0] + ":" + ver
m["images"] = images
json.dump(m, open(path, "w"), indent=2, ensure_ascii=False)
open(path, "a").write("\n")
print(f"[release-aarch64] synced release-manifest.json version={ver} imagePlatform={platform}", file=sys.stderr)
PY
fi

export RELEASE_VERSION="${VERSION}"

if [[ "${SKIP_BUILD}" -eq 0 ]]; then
  log "步骤 1/3：docker build（BUILD-IMAGES.sh, ${DOCKER_PLATFORM}）"
  bash "${SCRIPT_DIR}/BUILD-IMAGES.sh"
else
  log "步骤 1/3：跳过 build（--skip-build）"
fi

RELEASE_ARGS=(--version "${VERSION}" --out-dir "${OUT_DIR}")
[[ "${OFFLINE_BUNDLE}" -eq 1 ]] && RELEASE_ARGS+=(--offline-bundle)

if [[ "${SKIP_SAVE}" -eq 0 ]]; then
  log "步骤 2–3：docker save + 组装安装包（build-release.sh, suffix=${RELEASE_ARCH_SUFFIX}）"
  SAVE_IMAGES=1 bash "${SCRIPT_DIR}/build-release.sh" "${RELEASE_ARGS[@]}"
else
  log "步骤 2–3：仅组装安装包（未 save 镜像）"
  bash "${SCRIPT_DIR}/build-release.sh" "${RELEASE_ARGS[@]}"
fi

[[ -f "${TARBALL}" ]] || die "未找到产物: ${TARBALL}"
log "完成本地包: ${TARBALL}"
log "注意: 仅适用于 linux/arm64 节点；客户 x86 请用 release.sh 产物"

if [[ "${SKIP_UPLOAD}" -eq 0 ]]; then
  log "步骤 4/4：上传 COS（${PKG_BASENAME}.tar.gz）"
  DOWNLOAD_URL="$(bash "${SCRIPT_DIR}/upload-release-cos.sh" --file "${TARBALL}")" \
    || die "COS 上传失败（可用默认不上传或 --skip-upload）"
  log "下载地址:"
  log "  ${DOWNLOAD_URL}"
  printf '%s\n%s\n' "${TARBALL}" "${DOWNLOAD_URL}"
else
  log "步骤 4/4：跳过 COS 上传（aarch64 默认；需要时加 --upload）"
  echo "${TARBALL}"
fi
