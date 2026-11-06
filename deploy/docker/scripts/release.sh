#!/usr/bin/env bash
# 一键发版：docker build → docker save → build-release.sh → 客户安装包 tar.gz
#
# 用法（在 private-deploy/ 下）:
#   ./scripts/release.sh --version 0.1.0
#   ./scripts/release.sh --version 0.1.0 --out-dir ./dist --offline-bundle
#   ./scripts/release.sh --version 0.1.0 --skip-build   # 本地已有镜像时跳过 build
#   ./scripts/release.sh --version 0.1.0 --skip-upload  # 只出包，不上传 COS
#
# 说明:
#   - 本脚本固定打 linux/amd64 客户包（产物 vod-private-<ver>.tar.gz）
#   - Apple Silicon / ARM 节点请用 ./scripts/release-aarch64.sh
#   - API/Worker 走 Dockerfile.private（见 BUILD-IMAGES.sh）
#   - 镜像 tar 写入安装包 images/*.tar，供客户 load-images.sh 本地导入（无需拉仓库）
#   - 打包完成后默认上传到云端素材永久桶（static.kingswayvideo.com），并打印客户下载地址
set -euo pipefail

# 客户默认包：仅 amd64（勿改为 multi-arch；ARM 走 release-aarch64.sh）
export DOCKER_PLATFORM="${DOCKER_PLATFORM:-linux/amd64}"
export VOD_IMAGE_PLATFORM="${VOD_IMAGE_PLATFORM:-linux/amd64}"
unset RELEASE_ARCH_SUFFIX 2>/dev/null || true

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

log() { echo "[release] $*" >&2; }
die() { echo "[release] ERROR: $*" >&2; exit 1; }

VERSION=""
OUT_DIR="${ROOT_DIR}/dist"
OFFLINE_BUNDLE=0
SKIP_BUILD=0
SKIP_SAVE=0
SKIP_UPLOAD=0
DRY_RUN=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/release.sh --version 0.1.0 [选项]

选项:
  --version VER       安装包与镜像 tag 版本（必填，推荐）
  --out-dir DIR       输出目录（默认 ./dist）
  --offline-bundle    额外生成中间件离线 save 清单
  --skip-build        跳过 docker build（假定本地已有对应 tag 镜像）
  --skip-save         跳过 docker save（仅打部署资产包，不推荐交付客户）
  --skip-upload       跳过上传腾讯云 COS（默认会上传并打印客户下载地址）
  --dry-run           只打印将执行的步骤，不真正 build/save/打包
  -h, --help          帮助

流水线:
  1) BUILD-IMAGES.sh          # docker build --platform linux/amd64
  2) SAVE-IMAGES.sh           # docker save → 暂存后由 build-release 收入包内
  3) build-release.sh         # 组装 → dist/vod-private-<ver>.tar.gz
  4) upload-release-cos.sh    # 上传到素材永久桶

ARM64 / aarch64 安装包请用:
  ./scripts/release-aarch64.sh --version 0.1.0

带源码的教学/运营包（另存 *-with-source.tar.gz，不上传 COS）:
  ./scripts/release-with-source.sh --version 0.1.0

只打源码包（学生本地调试，不构建镜像）:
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

if [[ "${DOCKER_PLATFORM}" != "linux/amd64" ]]; then
  die "release.sh 仅支持 linux/amd64（当前 DOCKER_PLATFORM=${DOCKER_PLATFORM}）。ARM 请用 release-aarch64.sh"
fi

log "version=${VERSION} platform=${DOCKER_PLATFORM} out-dir=${OUT_DIR} skip-build=${SKIP_BUILD} skip-save=${SKIP_SAVE} skip-upload=${SKIP_UPLOAD} offline=${OFFLINE_BUNDLE}"

if [[ "${DRY_RUN}" -eq 1 ]]; then
  [[ "${SKIP_BUILD}" -eq 1 ]] || log "DRY: DOCKER_PLATFORM=${DOCKER_PLATFORM} RELEASE_VERSION=${VERSION} ${SCRIPT_DIR}/BUILD-IMAGES.sh"
  [[ "${SKIP_SAVE}" -eq 1 ]] || log "DRY: SAVE_IMAGES=1 → build-release 内 docker save"
  log "DRY: ${SCRIPT_DIR}/build-release.sh --version ${VERSION} --out-dir ${OUT_DIR}$([[ ${OFFLINE_BUNDLE} -eq 1 ]] && echo ' --offline-bundle')"
  [[ "${SKIP_UPLOAD}" -eq 1 ]] || log "DRY: ${SCRIPT_DIR}/upload-release-cos.sh --file ${OUT_DIR}/vod-private-${VERSION}.tar.gz"
  exit 0
fi

command -v docker >/dev/null 2>&1 || die "需要 docker"

# 同步 manifest 版本（便于回填与客户对照）
if command -v python3 >/dev/null 2>&1 && [[ -f "${ROOT_DIR}/release-manifest.json" ]]; then
  python3 - "${ROOT_DIR}/release-manifest.json" "${VERSION}" "${VOD_IMAGE_PLATFORM}" <<'PY'
import json, sys
path, ver, platform = sys.argv[1], sys.argv[2], sys.argv[3]
m = json.load(open(path))
m["version"] = ver
m["imagePlatform"] = platform
# 镜像 tag 与版本对齐
images = m.get("images") or {}
for k, v in list(images.items()):
    if isinstance(v, str) and ":" in v:
        images[k] = v.rsplit(":", 1)[0] + ":" + ver
m["images"] = images
json.dump(m, open(path, "w"), indent=2, ensure_ascii=False)
open(path, "a").write("\n")
print(f"[release] synced release-manifest.json version={ver} imagePlatform={platform}", file=sys.stderr)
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
  log "步骤 2–3：docker save + 组装安装包（build-release.sh）"
  SAVE_IMAGES=1 bash "${SCRIPT_DIR}/build-release.sh" "${RELEASE_ARGS[@]}"
else
  log "步骤 2–3：仅组装安装包（未 save 镜像；客户将无法离线 load）"
  bash "${SCRIPT_DIR}/build-release.sh" "${RELEASE_ARGS[@]}"
fi

TARBALL="${OUT_DIR}/vod-private-${VERSION}.tar.gz"
[[ -f "${TARBALL}" ]] || die "未找到产物: ${TARBALL}"
log "完成本地包: ${TARBALL}"

DOWNLOAD_URL=""
if [[ "${SKIP_UPLOAD}" -eq 0 ]]; then
  log "步骤 4/4：上传 COS 素材永久桶（upload-release-cos.sh）"
  DOWNLOAD_URL="$(bash "${SCRIPT_DIR}/upload-release-cos.sh" --file "${TARBALL}")" \
    || die "COS 上传失败（可用 --skip-upload 跳过）"
  log "客户下载地址（可发给客户）:"
  log "  ${DOWNLOAD_URL}"
  # stdout：第一行本地路径，第二行客户下载 URL（便于管道截取）
  printf '%s\n%s\n' "${TARBALL}" "${DOWNLOAD_URL}"
else
  log "步骤 4/4：跳过 COS 上传（--skip-upload）"
  echo "${TARBALL}"
fi
