#!/usr/bin/env bash
# 构建完全离线安装包：docker save 业务+中间件镜像 + charts + manifests → 单 tar
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
REPO_ROOT="$(cd "${ROOT_DIR}/.." && pwd)"

log() { echo "[build-offline-bundle] $*" >&2; }
die() { echo "[build-offline-bundle] ERROR: $*" >&2; exit 1; }

VERSION=""
OUT_DIR="${ROOT_DIR}/dist"
SKIP_SAVE=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/build-offline-bundle.sh [--version 0.1.0] [--out-dir ./dist] [--skip-save]

产物:
  vod-private-offline-<ver>.tar.gz
    private-deploy/   # 完整部署资产
    images/           # docker save 的 *.tar
    charts/           # 若存在
    SHA256SUMS
    release-manifest.json

--skip-save: 不执行 docker save（仅打包已有 images/ 与 manifests）
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) VERSION="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --skip-save) SKIP_SAVE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

if [[ -z "${VERSION}" ]]; then
  if [[ -f "${ROOT_DIR}/release-manifest.json" ]] && command -v python3 >/dev/null 2>&1; then
    VERSION="$(python3 -c "import json; print(json.load(open('${ROOT_DIR}/release-manifest.json')).get('version','0.0.0'))")"
  else
    VERSION="0.0.0-dev"
  fi
fi

STAGE="${OUT_DIR}/vod-private-offline-${VERSION}"
rm -rf "${STAGE}"
mkdir -p "${STAGE}/images" "${STAGE}/private-deploy"

log "先调用 build-release 组装 private-deploy..."
bash "${SCRIPT_DIR}/build-release.sh" --version "${VERSION}" --out-dir "${OUT_DIR}" --offline-bundle

# 复用 build-release 的 stage
REL_STAGE="${OUT_DIR}/vod-private-${VERSION}"
if [[ -d "${REL_STAGE}/private-deploy" ]]; then
  rsync -a "${REL_STAGE}/private-deploy/" "${STAGE}/private-deploy/"
  cp -f "${REL_STAGE}/release-manifest.json" "${STAGE}/release-manifest.json"
  if [[ -d "${REL_STAGE}/images" ]]; then
    rsync -a "${REL_STAGE}/images/" "${STAGE}/images/"
  fi
fi

MANIFEST="${STAGE}/release-manifest.json"
[[ -f "${MANIFEST}" ]] || die "缺少 release-manifest.json"

save_image() {
  local name="$1"
  local image="$2"
  local out="${STAGE}/images/${name}.tar"
  if docker image inspect "${image}" >/dev/null 2>&1; then
    log "docker save ${image} → ${out}"
    docker save -o "${out}" "${image}"
  else
    log "跳过（本地无镜像）: ${image}"
  fi
}

if [[ "${SKIP_SAVE}" -eq 0 ]]; then
  command -v docker >/dev/null 2>&1 || die "需要 docker 执行 save（或加 --skip-save）"
  # 业务镜像：与正式发版一致，单 tar 多镜像层去重
  RELEASE_VERSION="${VERSION}" bash "${SCRIPT_DIR}/SAVE-IMAGES.sh" "${STAGE}/images" \
    || log "WARN: SAVE-IMAGES 未完全成功"
  # 中间件：本地无则尝试 docker pull 再 save
  mkdir -p "${STAGE}/images/middleware"
  for pair in \
    "mysql-8.0:mysql:8.0" \
    "redis-7-alpine:redis:7-alpine" \
    "rustfs:rustfs/rustfs:1.0.1"
  do
    name="${pair%%:*}"
    img="${pair#*:}"
    if ! docker image inspect "${img}" >/dev/null 2>&1; then
      if [[ "${OFFLINE_PULL:-1}" == "1" ]]; then
        log "docker pull ${img}"
        docker pull "${img}" || log "pull 失败: ${img}"
      fi
    fi
    if docker image inspect "${img}" >/dev/null 2>&1; then
      log "docker save ${img}"
      docker save -o "${STAGE}/images/middleware/${name}.tar" "${img}"
    else
      log "跳过中间件（本地无）: ${img}"
    fi
  done
  # 生成可重复执行的 SAVE-MIDDLEWARE.sh
  cat > "${STAGE}/images/middleware/SAVE-MIDDLEWARE.sh" <<'EOM'
#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
pull_save() {
  local name="$1" img="$2"
  docker pull "${img}" || true
  docker image inspect "${img}" >/dev/null 2>&1 || { echo "missing ${img}"; return 1; }
  docker save -o "${HERE}/${name}.tar" "${img}"
}
pull_save mysql-8.0 mysql:8.0
pull_save redis-7-alpine redis:7-alpine
pull_save rustfs rustfs/rustfs:1.0.1
echo "[SAVE-MIDDLEWARE] done"
EOM
  chmod +x "${STAGE}/images/middleware/SAVE-MIDDLEWARE.sh"
fi

# charts
if [[ -d "${ROOT_DIR}/charts" ]]; then
  mkdir -p "${STAGE}/charts"
  rsync -a "${ROOT_DIR}/charts/" "${STAGE}/charts/"
fi

# SHA256SUMS
(
  cd "${STAGE}"
  find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 shasum -a 256 > SHA256SUMS 2>/dev/null \
    || find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
)

mkdir -p "${OUT_DIR}"
TARBALL="${OUT_DIR}/vod-private-offline-${VERSION}.tar.gz"
export COPYFILE_DISABLE=1
if command -v gtar >/dev/null 2>&1; then
  gtar -C "${OUT_DIR}" --format=gnu --owner=0 --group=0 --numeric-owner \
    -czf "${TARBALL}" "vod-private-offline-${VERSION}"
elif tar --version 2>&1 | grep -qi 'gnu tar'; then
  tar -C "${OUT_DIR}" --format=gnu --owner=0 --group=0 --numeric-owner \
    -czf "${TARBALL}" "vod-private-offline-${VERSION}"
else
  _opts=(-C "${OUT_DIR}" -czf "${TARBALL}")
  tar --help 2>&1 | grep -q -- '--no-mac-metadata' && _opts+=(--no-mac-metadata)
  tar --help 2>&1 | grep -q -- '--no-xattrs' && _opts+=(--no-xattrs)
  tar "${_opts[@]}" "vod-private-offline-${VERSION}"
fi
log "完成: ${TARBALL}"
echo "${TARBALL}"
