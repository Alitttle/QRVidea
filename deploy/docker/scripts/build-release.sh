#!/usr/bin/env bash
# 构建私有化发版 tarball
# 收录：manifests / scripts / db（含 polyv-cuplayer-node 迁移）/ docker-compose / charts / release-manifest.json
# images/：预留 docker save 命令（业务镜像）
#
# 用法:
#   ./scripts/build-release.sh [--version 0.1.0] [--out-dir ./dist] [--offline-bundle]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
# monorepo 根（private-deploy 的上一级）
REPO_ROOT="$(cd "${ROOT_DIR}/.." && pwd)"
NODE_DB_DIR="${REPO_ROOT}/polyv-cuplayer-node/db"

log() { echo "[build-release] $*" >&2; }
warn() { echo "[build-release] WARN: $*" >&2; }
die() { echo "[build-release] ERROR: $*" >&2; exit 1; }

VERSION=""
OUT_DIR="${ROOT_DIR}/dist"
OFFLINE_BUNDLE=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/build-release.sh [--version 0.1.0] [--out-dir ./dist] [--offline-bundle]

说明文档（厂商内部）:
  docs/发版打包说明.md
  （勿写入客户《私有化安装手册》）

一键发版（推荐）:
  ./scripts/release.sh --version 0.1.0
  # = BUILD-IMAGES + SAVE_IMAGES=1 + 本脚本

产物结构（示例）:
  vod-private-<ver>/
    release-manifest.json
    private-deploy/   # manifests scripts db docker-compose charts keys docs install.sh
    images/           # *.tar（docker save）+ SAVE-IMAGES.sh 占位说明
    README.txt

--offline-bundle:
  额外在 images/middleware/ 写入中间件镜像 docker save 命令注释清单
  （mysql/redis/rustfs 等，便于完全离线环境预拉）
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --version) VERSION="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --offline-bundle) OFFLINE_BUNDLE=1; shift ;;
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

STAGE_NAME="vod-private-${VERSION}"
if [[ -n "${RELEASE_ARCH_SUFFIX:-}" ]]; then
  STAGE_NAME="vod-private-${VERSION}-${RELEASE_ARCH_SUFFIX}"
fi
STAGE="${OUT_DIR}/${STAGE_NAME}"
rm -rf "${STAGE}"
mkdir -p "${STAGE}/private-deploy" "${STAGE}/images"

log "组装 private-deploy → ${STAGE}/private-deploy"
# 复制部署资产（排除 dist / 临时文件 / 厂商内部与敏感物）
rsync -a \
  --exclude 'dist/' \
  --exclude '.git/' \
  --include 'docker-compose/.env.template' \
  --include 'docker-compose/.env.private.example' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude 'docker-compose/.env' \
  --exclude 'docker-compose/.env.*' \
  --exclude 'license.json' \
  --exclude 'license.sig' \
  --exclude 'keys/license-private.pem' \
  --exclude 'keys/license-public.pem' \
  --exclude 'keys/*.pem' \
  --exclude 'docs/发版打包说明.md' \
  --exclude 'scripts/generate-license.sh' \
  --exclude 'scripts/release.sh' \
  --exclude 'scripts/release-aarch64.sh' \
  --exclude 'scripts/upload-release-cos.sh' \
  --exclude 'scripts/upload-release-cos.mjs' \
  --exclude 'scripts/test-upload-release-cos.mjs' \
  --exclude 'scripts/test-*.sh' \
  --exclude 'scripts/build-release.sh' \
  --exclude 'scripts/BUILD-IMAGES.sh' \
  --exclude '**/*.pem' \
  --exclude '**/credentials*' \
  --exclude '**/development.ts' \
  --exclude '**/production.ts' \
  --exclude '**/integration.ts' \
  --exclude '**/preRelease.ts' \
  --exclude '**/local.ts' \
  "${ROOT_DIR}/" "${STAGE}/private-deploy/"

# 确保示例公钥说明在包内
mkdir -p "${STAGE}/private-deploy/keys"
if [[ -f "${ROOT_DIR}/keys/license-public.pem.example" ]]; then
  cp -f "${ROOT_DIR}/keys/license-public.pem.example" "${STAGE}/private-deploy/keys/"
fi
# 发版时若存在真实公钥则一并放入（私钥永不打包）
if [[ -f "${ROOT_DIR}/keys/license-public.pem" ]]; then
  cp -f "${ROOT_DIR}/keys/license-public.pem" "${STAGE}/private-deploy/keys/"
  log "已收录 keys/license-public.pem"
else
  log "提示: 发版前请放入 keys/license-public.pem（当前仅有 .example）"
fi

# 出包前扫描：禁止把云端密钥 / 私钥打进客户安装包
scan_stage_secrets() {
  local hit=0
  log "扫描安装包敏感内容 → ${STAGE}"

  # 禁止出现的路径（文件本身，而非文档里的文件名提及）
  local forbidden_paths=(
    "private-deploy/scripts/generate-license.sh"
    "private-deploy/scripts/release.sh"
    "private-deploy/scripts/upload-release-cos.sh"
    "private-deploy/scripts/upload-release-cos.mjs"
    "private-deploy/scripts/build-release.sh"
    "private-deploy/scripts/BUILD-IMAGES.sh"
    "private-deploy/docs/发版打包说明.md"
    "private-deploy/keys/license-private.pem"
    "private-deploy/docker-compose/.env"
    "private-deploy/docker-compose/.env.generated"
  )
  for rel in "${forbidden_paths[@]}"; do
    if [[ -e "${STAGE}/${rel}" ]]; then
      warn "发现不应交付的文件: ${rel}"
      hit=1
    fi
  done

  # 真实私钥 PEM 头，且其后紧跟一行 base64 正文才算命中。
  # 只匹配文件头会误报：脚本里的正则/占位符字面量、测试 fixture 都写着
  # "-----BEGIN ... PRIVATE KEY-----" 但没有真实正文（与 include-source.sh 的判定口径一致）。
  local pem_candidates pem_file
  if pem_candidates="$(grep -RIl --exclude='*.example' --exclude='SHA256SUMS' \
    --exclude='build-release.sh' --exclude='BUILD-IMAGES.sh' \
    -e 'BEGIN RSA PRIVATE KEY' -e 'BEGIN OPENSSH PRIVATE KEY' \
    -e 'BEGIN EC PRIVATE KEY' -e 'BEGIN PRIVATE KEY' \
    "${STAGE}" 2>/dev/null)"; then
    while IFS= read -r pem_file; do
      [[ -n "${pem_file}" ]] || continue
      if awk '
        /-----BEGIN ([A-Z]+ )?PRIVATE KEY-----/ { pending = 1; next }
        pending && /^[A-Za-z0-9+\/=]{40,}$/ { found = 1; exit }
        pending { pending = 0 }
        END { exit(found ? 0 : 1) }
      ' "${pem_file}"; then
        warn "发现私钥 PEM 内容: ${pem_file#"${STAGE}/"}"
        hit=1
      fi
    done <<< "${pem_candidates}"
  fi

  # 真实云厂商/支付密钥形态（要求足够长，避免匹配脚本里的字面量模式名）
  # 排除：本打包脚本、gitignore、手册中的占位说明
  local scan_roots=("${STAGE}/private-deploy/manifests" "${STAGE}/private-deploy/docker-compose" "${STAGE}/private-deploy/charts" "${STAGE}/private-deploy/db" "${STAGE}/images")
  local value_patterns=(
    'sk_(live|test)_[A-Za-z0-9]{20,}'
    'pk_(live|test)_[A-Za-z0-9]{20,}'
    'whsec_[A-Za-z0-9]{20,}'
    'AKID[A-Za-z0-9]{16,}'
    'LTAI[A-Za-z0-9]{12,}'
    'AKLT[A-Za-z0-9]{20,}'
    'sk-[a-f0-9]{32,}'
  )
  for root in "${scan_roots[@]}"; do
    [[ -d "${root}" ]] || continue
    for pat in "${value_patterns[@]}"; do
      if grep -RInE --exclude='*.example' --exclude='*.template' --exclude='SHA256SUMS' \
        -e "${pat}" "${root}" 2>/dev/null | head -n 20; then
        hit=1
      fi
    done
  done

  if [[ "${hit}" -ne 0 ]]; then
    die "安装包含敏感或厂商内部文件，已中止打包。请检查上方命中项。"
  fi
  log "敏感内容扫描通过"
}
scan_stage_secrets

# 收录 DB：基线 schema（若有）+ 从 polyv-cuplayer-node/db 收集迁移
mkdir -p "${STAGE}/private-deploy/db/migrations" "${STAGE}/private-deploy/db/seed"
if [[ -d "${NODE_DB_DIR}" ]]; then
  log "收集迁移自 ${NODE_DB_DIR}"
  # 日期前缀增量 SQL → migrations/
  find "${NODE_DB_DIR}" -maxdepth 1 -type f -name '[0-9][0-9][0-9][0-9]-*.sql' -exec cp -f {} "${STAGE}/private-deploy/db/migrations/" \;
  # 其余 SQL 作为参考/一次性脚本放入 db/from-node/（避免与基线混淆）
  mkdir -p "${STAGE}/private-deploy/db/from-node"
  find "${NODE_DB_DIR}" -maxdepth 1 -type f -name '*.sql' ! -name '[0-9][0-9][0-9][0-9]-*.sql' \
    -exec cp -f {} "${STAGE}/private-deploy/db/from-node/" \;
else
  log "警告: 未找到 ${NODE_DB_DIR}，跳过迁移收集"
fi

cp -f "${ROOT_DIR}/release-manifest.json" "${STAGE}/release-manifest.json" 2>/dev/null \
  || die "缺少 release-manifest.json"

# 钉死发版 version + 业务镜像 tag（与 SAVE-IMAGES / compose / k8s 一致）
MANIFEST="${STAGE}/release-manifest.json"
IMAGE_PLATFORM_PIN="${VOD_IMAGE_PLATFORM:-${DOCKER_PLATFORM:-linux/amd64}}"
if command -v python3 >/dev/null 2>&1; then
  log "钉死 release-manifest version=${VERSION} imagePlatform=${IMAGE_PLATFORM_PIN} 与 images.*"
  python3 - "${MANIFEST}" "${VERSION}" "${REPO_ROOT}" "${IMAGE_PLATFORM_PIN}" <<'PY'
import json, subprocess, sys, os
from datetime import datetime, timezone

manifest_path, version, repo_root, image_platform = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
m = json.load(open(manifest_path))
m["version"] = version
m["imagePlatform"] = image_platform
m["images"] = {
    "api": f"vod-private/polyv-cuplayer-node:{version}",
    "worker": f"vod-private/polyv-cuplayer-node:{version}",
    "admin": f"vod-private/cuplayer-admin:{version}",
    "official": f"vod-private/mexico-official:{version}",
    "front": f"vod-private/kingsway-front:{version}",
    "player": f"vod-private/kingsway-player:{version}",
    "encoder": f"vod-private/global-vod-encoder:{version}",
    "nginxVod": f"vod-private/nginx-vod:{version}",
    "s3mc": f"vod-private/s3mc:{version}",
}
mw = m.get("middleware") or {}
rustfs = mw.get("rustfs") or {}
if isinstance(rustfs, dict):
    rustfs["bucketInitImage"] = f"vod-private/s3mc:{version}"
    mw["rustfs"] = rustfs
    m["middleware"] = mw
subs = m.get("submodules") or {}
for name, meta in list(subs.items()):
    path = os.path.join(repo_root, name)
    if not os.path.isdir(path):
        continue
    try:
        commit = subprocess.check_output(
            ["git", "-C", path, "rev-parse", "HEAD"],
            text=True,
        ).strip()
        if isinstance(meta, dict):
            meta["commit"] = commit
        else:
            subs[name] = {"commit": commit, "ref": "main"}
    except Exception as e:
        print(f"[build-release] WARN: cannot rev-parse {name}: {e}", file=sys.stderr)
m["submodules"] = subs
m["builtAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
json.dump(m, open(manifest_path, "w"), indent=2, ensure_ascii=False)
open(manifest_path, "a").write("\n")
PY
  cp -f "${MANIFEST}" "${ROOT_DIR}/release-manifest.json" 2>/dev/null || true
  cp -f "${MANIFEST}" "${STAGE}/private-deploy/release-manifest.json" 2>/dev/null || true
else
  warn "无 python3，跳过 release-manifest 回填"
fi

# 安装包内 compose IMAGE_TAG / k8s 镜像 tag 与 VERSION 对齐
pin_image_tags() {
  local ver="$1"
  local base="${STAGE}/private-deploy"
  local env_tpl="${base}/docker-compose/.env.template"
  if [[ -f "${env_tpl}" ]]; then
    if grep -q '^IMAGE_TAG=' "${env_tpl}"; then
      sed -i.bak -E "s/^IMAGE_TAG=.*/IMAGE_TAG=${ver}/" "${env_tpl}"
    else
      printf '\nIMAGE_TAG=%s\n' "${ver}" >> "${env_tpl}"
    fi
    rm -f "${env_tpl}.bak"
  fi
  local f
  while IFS= read -r -d '' f; do
    sed -i.bak -E \
      "s#(image:[[:space:]]*vod-private/[^:]+):[^[:space:]]+#\\1:${ver}#g; s#(value:[[:space:]]*vod-private/[^:]+):[^[:space:]]+#\\1:${ver}#g" \
      "${f}"
    rm -f "${f}.bak"
  done < <(find "${base}/manifests/apps" "${base}/manifests/nginx-vod" \
    -type f \( -name '*.yaml' -o -name '*.yml' \) -print0 2>/dev/null)
  log "已钉死安装包内业务镜像 tag → ${ver}"
}
pin_image_tags "${VERSION}"

# images/：业务镜像 docker save（复制仓库 scripts/SAVE-IMAGES.sh）
MANIFEST="${STAGE}/release-manifest.json"
SAVE_SH="${STAGE}/images/SAVE-IMAGES.sh"
if [[ -f "${ROOT_DIR}/scripts/SAVE-IMAGES.sh" ]]; then
  cp -f "${ROOT_DIR}/scripts/SAVE-IMAGES.sh" "${SAVE_SH}"
  chmod +x "${SAVE_SH}"
  log "已复制 scripts/SAVE-IMAGES.sh → images/SAVE-IMAGES.sh"
else
  cat > "${SAVE_SH}" <<'EOS'
#!/usr/bin/env bash
set -euo pipefail
echo "[SAVE-IMAGES] missing private-deploy/scripts/SAVE-IMAGES.sh"
EOS
  chmod +x "${SAVE_SH}"
fi

if [[ "${SAVE_IMAGES:-0}" == "1" ]]; then
  # 直接写入 images/*.tar（load-images.sh 扫描 images/ 与 images/middleware/，不含 images/saved/）
  log "SAVE_IMAGES=1：执行 docker save → ${STAGE}/images"
  bash "${ROOT_DIR}/scripts/SAVE-IMAGES.sh" "${STAGE}/images" \
    || warn "SAVE-IMAGES 未完全成功（部分镜像可能未构建）"
  # 避免把厂商侧 SAVE 脚本误当成客户必跑步骤；保留亦可，客户 install 只 load *.tar
fi

if [[ "${OFFLINE_BUNDLE}" -eq 1 ]]; then
  mkdir -p "${STAGE}/images/middleware"
  cat > "${STAGE}/images/middleware/SAVE-MIDDLEWARE.sh" <<'EOM'
#!/usr/bin/env bash
# --offline-bundle：中间件镜像离线包占位
# 在可联网构建机执行下列 docker pull && docker save，再随安装包交付
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# docker pull mysql:8.0
# docker save -o "${HERE}/mysql-8.0.tar" mysql:8.0

# docker pull redis:7-alpine
# docker save -o "${HERE}/redis-7-alpine.tar" redis:7-alpine

# docker pull rustfs/rustfs:1.0.1
# docker save -o "${HERE}/rustfs.tar" rustfs/rustfs:1.0.1

# 桶客户端在业务镜像 vod-private/s3mc 里，由 SAVE-IMAGES.sh 打进安装包

# （可选）K3s / pause 等运行时镜像按客户环境补充

echo "[SAVE-MIDDLEWARE] uncomment docker save lines for fully offline installs"
EOM
  chmod +x "${STAGE}/images/middleware/SAVE-MIDDLEWARE.sh"
  log "已生成 images/middleware/SAVE-MIDDLEWARE.sh（--offline-bundle）"
fi

cat > "${STAGE}/README.txt" <<EOF
vod-private ${VERSION}
======================
1. 解压后进入 private-deploy/
2. 放入厂商签发的 license.json + license.sig
3. 确认 keys/license-public.pem 存在
4. 执行 ./install.sh
5. 详见 docs/私有化安装手册.md 与 docs/运维手册.md

数据库：
- 新装：scripts/init-db.sh（schema dump + seed）
- 升级：scripts/upgrade-db.sh（仅增量 migrations，禁止 dump 覆盖）
EOF

# SHA256SUMS
log "生成 SHA256SUMS"
(
  cd "${STAGE}"
  if command -v shasum >/dev/null 2>&1; then
    find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 shasum -a 256 > SHA256SUMS
  else
    find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
  fi
)

# 打 tar.gz（避免 macOS xattr 写入 PAX 头，Linux GNU tar 会刷屏
# 「Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'」）
# 说明：本机 bsdtar 往往既无 --no-xattrs，COPYFILE_DISABLE 也挡不住已有
# com.apple.provenance；优先用 python3 tarfile（默认不写入 xattr）。
mkdir -p "${OUT_DIR}"
TARBALL="${OUT_DIR}/${STAGE_NAME}.tar.gz"
create_portable_tarball() {
  local out="$1"
  local parent="$2"
  local name="$3"
  local src="${parent}/${name}"

  # 尽量清掉源树 xattr / Finder 垃圾（失败不阻断）
  export COPYFILE_DISABLE=1
  if command -v xattr >/dev/null 2>&1; then
    xattr -cr "${src}" 2>/dev/null || true
  fi
  find "${src}" \( -name '.DS_Store' -o -name '._*' \) -delete 2>/dev/null || true

  if command -v gtar >/dev/null 2>&1; then
    gtar -C "${parent}" --format=gnu --owner=0 --group=0 --numeric-owner \
      -czf "${out}" "${name}"
    return 0
  fi
  if tar --version 2>&1 | grep -qi 'gnu tar'; then
    tar -C "${parent}" --format=gnu --owner=0 --group=0 --numeric-owner \
      -czf "${out}" "${name}"
    return 0
  fi
  if command -v python3 >/dev/null 2>&1; then
    log "使用 python3 tarfile 打包（跳过 macOS xattr PAX 头）"
    python3 - "${out}" "${parent}" "${name}" <<'PY'
import os, sys, tarfile

out, parent, name = sys.argv[1], sys.argv[2], sys.argv[3]
src = os.path.join(parent, name)

def filter_tar(ti: tarfile.TarInfo):
    # 不带 macOS 扩展属性；统一 uid/gid，便于跨平台
    ti.uid = 0
    ti.gid = 0
    ti.uname = "root"
    ti.gname = "root"
    ti.pax_headers = {}
    base = os.path.basename(ti.name)
    if base in {".DS_Store"} or base.startswith("._"):
        return None
    return ti

# GNU_FORMAT 避免 PAX/ustar 混用带来的兼容噪音
with tarfile.open(out, "w:gz", format=tarfile.GNU_FORMAT, compresslevel=9) as tf:
    tf.add(src, arcname=name, filter=filter_tar)
PY
    return 0
  fi

  # 最后回退：本机 bsdtar（Linux 解压仍可能刷 provenance 警告）
  warn "无 gtar/python3，回退 bsdtar；Linux 解压可能出现 LIBARCHIVE.xattr 警告"
  local -a opts=(-C "${parent}" -czf "${out}")
  tar --help 2>&1 | grep -q -- '--no-mac-metadata' && opts+=(--no-mac-metadata)
  tar --help 2>&1 | grep -q -- '--no-xattrs' && opts+=(--no-xattrs)
  tar "${opts[@]}" "${name}"
}
create_portable_tarball "${TARBALL}" "${OUT_DIR}" "${STAGE_NAME}"
log "完成: ${TARBALL}"
log "目录: ${STAGE}"

# 可选 COS 上传：推荐走 release.sh（默认上传）。此处 COS_UPLOAD=1 复用同一脚本。
if [[ "${COS_UPLOAD:-0}" == "1" ]]; then
  log "COS_UPLOAD=1：上传到素材永久桶（upload-release-cos.sh）"
  if [[ -x "${ROOT_DIR}/scripts/upload-release-cos.sh" ]] || [[ -f "${ROOT_DIR}/scripts/upload-release-cos.sh" ]]; then
    DOWNLOAD_URL="$(bash "${ROOT_DIR}/scripts/upload-release-cos.sh" --file "${TARBALL}")" \
      && log "客户下载地址: ${DOWNLOAD_URL}" \
      || warn "COS 上传失败（不影响本地 tar.gz）"
  else
    warn "缺少 scripts/upload-release-cos.sh"
  fi
fi

echo "${TARBALL}"
