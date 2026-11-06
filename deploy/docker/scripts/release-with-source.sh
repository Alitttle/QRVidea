#!/usr/bin/env bash
# 源码打包：可以只出源码包，也可以在客户安装包上附加 source/。
# 客户包文件名不变。
#   - 只出源码：vod-private-<ver>-source.tar.gz
#   - 安装包+源码：vod-private-<ver>[-aarch64]-with-source.tar.gz
#
# 用法（在 private-deploy/ 下）:
#   ./scripts/release-with-source.sh --version 0.1.0 --source-only
#   ./scripts/release-with-source.sh --version 0.1.0
#   ./scripts/release-with-source.sh --version 0.1.0 --arch aarch64 --skip-build
#   ./scripts/release-with-source.sh --from-tarball ./dist/vod-private-0.1.0-aarch64.tar.gz
#
# 源码包含密钥，默认不上传 COS。没有 --upload。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
REPO_ROOT="$(cd "${ROOT_DIR}/.." && pwd)"
# shellcheck source=include-source.sh
source "${SCRIPT_DIR}/include-source.sh"

log() { echo "[release-with-source] $*" >&2; }
die() { echo "[release-with-source] ERROR: $*" >&2; exit 1; }

VERSION=""
OUT_DIR="${ROOT_DIR}/dist"
ARCH="amd64"
OFFLINE_BUNDLE=0
SKIP_BUILD=0
SKIP_SAVE=0
SOURCE_ONLY=0
DRY_RUN=0
FROM_TARBALL=""

usage() {
  cat <<'EOF'
用法:
  ./scripts/release-with-source.sh --version 0.1.0 [选项]
  ./scripts/release-with-source.sh --version 0.1.0 --source-only
  ./scripts/release-with-source.sh --from-tarball ./dist/vod-private-0.1.0.tar.gz

选项:
  --version VER       版本（--from-tarball 时可省略）
  --source-only       只打源码包，不构建、不生成客户安装包
  --arch amd64|aarch64
                      with-source 模式：amd64 走 release.sh；aarch64 走 release-aarch64.sh
                      （source-only 与架构无关，忽略该参数）
  --out-dir DIR       输出目录（默认 ./dist）
  --offline-bundle    传给底层 release 脚本（source-only 忽略）
  --skip-build        跳过 docker build（source-only 忽略）
  --skip-save         跳过 docker save（source-only 忽略）
  --from-tarball FILE 不重新构建，往已有安装包 gz 里加源码
  --dry-run           只打印步骤
  -h, --help          帮助

产物:
  source-only:    dist/vod-private-<ver>-source.tar.gz
  with-source:    dist/vod-private-<ver>-with-source.tar.gz
                  dist/vod-private-<ver>-aarch64-with-source.tar.gz

说明:
  - source-only 解压后直接是各业务仓库 + private-deploy，可直接按 LOCAL-DEV.md 本地运行
  - with-source 保留原客户包，另写一份带 source/ 的包
  - 两种模式都不上传到公网 COS
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) VERSION="$2"; shift 2 ;;
    --arch) ARCH="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --offline-bundle) OFFLINE_BUNDLE=1; shift ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --skip-save) SKIP_SAVE=1; shift ;;
    --source-only) SOURCE_ONLY=1; shift ;;
    --from-tarball) FROM_TARBALL="$2"; shift 2 ;;
    --upload) die "源码包不上传 COS" ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1（见 --help）" ;;
  esac
done

case "${ARCH}" in
  amd64|aarch64) ;;
  *) die "--arch 只能是 amd64 或 aarch64" ;;
esac

if [[ "${SOURCE_ONLY}" -eq 1 && -n "${FROM_TARBALL}" ]]; then
  die "--source-only 不能和 --from-tarball 一起用"
fi

if [[ "${SOURCE_ONLY}" -eq 1 ]]; then
  [[ "${ARCH}" == "amd64" ]] || log "源码包与 CPU 架构无关，忽略 --arch ${ARCH}"
  [[ "${OFFLINE_BUNDLE}" -eq 0 ]] || log "--source-only 忽略 --offline-bundle"
  [[ "${SKIP_BUILD}" -eq 0 ]] || log "--source-only 忽略 --skip-build"
  [[ "${SKIP_SAVE}" -eq 0 ]] || log "--source-only 忽略 --skip-save"
fi

if [[ -z "${VERSION}" && -z "${FROM_TARBALL}" && -f "${ROOT_DIR}/release-manifest.json" ]]; then
  VERSION="$(python3 -c "import json; print(json.load(open('${ROOT_DIR}/release-manifest.json')).get('version','') or '')")"
fi

base_name_for_version() {
  local ver="$1"
  if [[ "${ARCH}" == "aarch64" ]]; then
    echo "vod-private-${ver}-aarch64"
  else
    echo "vod-private-${ver}"
  fi
}

create_portable_tarball() {
  local out="$1"
  local parent="$2"
  local name="$3"
  local src="${parent}/${name}"
  export COPYFILE_DISABLE=1
  if command -v xattr >/dev/null 2>&1; then
    xattr -cr "${src}" 2>/dev/null || true
  fi
  find "${src}" \( -name '.DS_Store' -o -name '._*' \) -delete 2>/dev/null || true
  if command -v python3 >/dev/null 2>&1; then
    log "使用 python3 tarfile 打包"
    python3 - "${out}" "${parent}" "${name}" <<'PY'
import os, sys, tarfile
out, parent, name = sys.argv[1], sys.argv[2], sys.argv[3]
src = os.path.join(parent, name)

def filter_tar(ti: tarfile.TarInfo):
    ti.uid = 0
    ti.gid = 0
    ti.uname = "root"
    ti.gname = "root"
    ti.pax_headers = {}
    base = os.path.basename(ti.name)
    if base in {".DS_Store"} or base.startswith("._"):
        return None
    return ti

with tarfile.open(out, "w:gz", format=tarfile.GNU_FORMAT, compresslevel=6) as tf:
    tf.add(src, arcname=name, filter=filter_tar)
PY
    return 0
  fi
  tar -C "${parent}" -czf "${out}" "${name}"
}

write_checksums() {
  local dir="$1"
  (
    cd "${dir}"
    if command -v shasum >/dev/null 2>&1; then
      find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 shasum -a 256 > SHA256SUMS
    else
      find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
    fi
  )
}

finish_with_source() {
  local stage="$1"
  local with_name="$2"
  local dest="${OUT_DIR}/${with_name}"
  [[ -d "${stage}" ]] || die "找不到已组装目录: ${stage}"
  if [[ "${stage}" != "${dest}" ]]; then
    rm -rf "${dest}"
    if ! cp -cR "${stage}" "${dest}" 2>/dev/null; then
      mkdir -p "${dest}"
      rsync -a "${stage}/" "${dest}/"
    fi
  fi
  include_student_source "${dest}" "${REPO_ROOT}"
  if [[ -f "${dest}/README.txt" ]]; then
    cat >> "${dest}/README.txt" <<EOF

源码:
- 见 source/SOURCE.txt
- 学生改代码后在 source/private-deploy 用 BUILD-IMAGES.sh 重建镜像
EOF
  fi
  log "生成 SHA256SUMS"
  write_checksums "${dest}"
  local tarball="${OUT_DIR}/${with_name}.tar.gz"
  create_portable_tarball "${tarball}" "${OUT_DIR}" "${with_name}"
  log "完成: ${tarball}"
  echo "${tarball}"
}

finish_source_only() {
  local name="$1"
  local tarball="$2"
  # 不能把 OUT_DIR/<name> 当 stage：它很可能就是用户解压后的工作目录，
  # 旧逻辑 rm -rf 会把正在运行的源码目录删掉。
  local tmp
  tmp="$(mktemp -d "${OUT_DIR}/.${name}.tmp.XXXXXX")"
  # include_student_source 会把源码写到 tmp/source；source-only 包顶层直接就是源码
  include_student_source "${tmp}" "${REPO_ROOT}"
  mv "${tmp}/source" "${tmp}/${name}"
  log "生成 SHA256SUMS"
  write_checksums "${tmp}/${name}"
  create_portable_tarball "${tarball}" "${tmp}" "${name}"
  rm -rf "${tmp}"
  log "完成: ${tarball}"
  echo "${tarball}"
}

if [[ "${SOURCE_ONLY}" -eq 1 ]]; then
  [[ -n "${VERSION}" ]] || die "--source-only 需要 --version（或 release-manifest.json 里有 version）"
  source_name="vod-private-${VERSION}-source"
  source_tarball="${OUT_DIR}/${source_name}.tar.gz"
  if [[ "${DRY_RUN}" -eq 1 ]]; then
    log "DRY: 收录业务源码 + private-deploy（脱敏、去私钥）"
    log "DRY: 打包 ${source_tarball}"
    log "DRY: 不上传 COS"
    exit 0
  fi
  mkdir -p "${OUT_DIR}"
  finish_source_only "${source_name}" "${source_tarball}"
  exit 0
fi

if [[ -n "${FROM_TARBALL}" ]]; then
  [[ -f "${FROM_TARBALL}" ]] || die "找不到安装包: ${FROM_TARBALL}"
  inner="$(basename "${FROM_TARBALL}" .tar.gz)"
  [[ "${inner}" != *-with-source ]] || die "该包已经带源码: ${FROM_TARBALL}"
  with_name="${inner}-with-source"
  if [[ "${DRY_RUN}" -eq 1 ]]; then
    log "DRY: 解压 ${FROM_TARBALL}"
    log "DRY: 写入 source/ 并打包 ${OUT_DIR}/${with_name}.tar.gz"
    exit 0
  fi
  work="$(mktemp -d "${TMPDIR:-/tmp}/vod-private-source.XXXXXX")"
  tar -xzf "${FROM_TARBALL}" -C "${work}"
  unpacked="$(find "${work}" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
  [[ -n "${unpacked}" ]] || die "安装包里没有顶层目录"
  mkdir -p "${OUT_DIR}"
  rm -rf "${OUT_DIR}/${with_name}"
  mv "${unpacked}" "${OUT_DIR}/${with_name}"
  rm -rf "${work}"
  finish_with_source "${OUT_DIR}/${with_name}" "${with_name}"
  exit 0
fi

[[ -n "${VERSION}" ]] || die "需要 --version（或 --from-tarball）"
base_name="$(base_name_for_version "${VERSION}")"
with_name="${base_name}-with-source"
customer_tarball="${OUT_DIR}/${base_name}.tar.gz"

if [[ "${DRY_RUN}" -eq 1 ]]; then
  if [[ "${ARCH}" == "aarch64" ]]; then
    log "DRY: ${SCRIPT_DIR}/release-aarch64.sh --version ${VERSION} --out-dir ${OUT_DIR} --skip-upload"
  else
    log "DRY: ${SCRIPT_DIR}/release.sh --version ${VERSION} --out-dir ${OUT_DIR} --skip-upload"
  fi
  log "DRY: 在 ${OUT_DIR}/${base_name} 上附加 source/ → ${OUT_DIR}/${with_name}.tar.gz"
  log "DRY: 不上传 COS"
  exit 0
fi

release_args=(--version "${VERSION}" --out-dir "${OUT_DIR}")
[[ "${OFFLINE_BUNDLE}" -eq 1 ]] && release_args+=(--offline-bundle)
[[ "${SKIP_BUILD}" -eq 1 ]] && release_args+=(--skip-build)
[[ "${SKIP_SAVE}" -eq 1 ]] && release_args+=(--skip-save)

if [[ "${ARCH}" == "aarch64" ]]; then
  log "步骤 1：release-aarch64.sh（客户包，不上传）"
  bash "${SCRIPT_DIR}/release-aarch64.sh" "${release_args[@]}"
else
  log "步骤 1：release.sh --skip-upload（客户包）"
  bash "${SCRIPT_DIR}/release.sh" "${release_args[@]}" --skip-upload
fi

[[ -d "${OUT_DIR}/${base_name}" ]] || die "release 未留下目录 ${OUT_DIR}/${base_name}"
[[ -f "${customer_tarball}" ]] || die "release 未留下 ${customer_tarball}"
log "客户包保持不变: ${customer_tarball}"
log "步骤 2：附加源码并另存 ${with_name}.tar.gz"
finish_with_source "${OUT_DIR}/${base_name}" "${with_name}"
