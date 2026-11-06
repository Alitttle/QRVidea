#!/usr/bin/env bash
# 把可改的业务源码放进已组装的安装包目录（source/）。
# 只改副本：云端密钥配置换成私有化 stub，License 私钥、.env、node_modules、.git 不进入包。
#
# 用法:
#   ./scripts/include-source.sh --stage ./dist/vod-private-0.1.0-with-source --repo-root ..
set -euo pipefail

INCLUDE_SOURCE_SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

include_source_log() { echo "[include-source] $*" >&2; }
include_source_die() { echo "[include-source] ERROR: $*" >&2; exit 1; }

include_student_source() {
  local stage="$1"
  local repo_root="$2"
  [[ -d "${stage}" ]] || include_source_die "安装包目录不存在: ${stage}"
  [[ -d "${repo_root}" ]] || include_source_die "仓库根不存在: ${repo_root}"

  local dest="${stage}/source"
  rm -rf "${dest}"
  mkdir -p "${dest}"

  local -a repos=(
    polyv-cuplayer-node
    cuplayer-admin
    mexico-official
    kingsway-front
    kingsway-player
    global-vod-encoder
  )
  local name
  for name in "${repos[@]}"; do
    [[ -d "${repo_root}/${name}" ]] || include_source_die "缺少源码目录: ${repo_root}/${name}"
    include_source_log "收录 ${name}"
    mkdir -p "${dest}/${name}"
    rsync -a \
      --exclude '.git' \
      --exclude 'node_modules/' \
      --exclude 'dist/' \
      --exclude 'coverage/' \
      --exclude '.output/' \
      --exclude '.nuxt/' \
      --exclude '.next/' \
      --exclude '.turbo/' \
      --exclude '.cache/' \
      --include '.env.example' \
      --include '.env.template' \
      --include '.env.private.example' \
      --include '.env.*.example' \
      --exclude '.env' \
      --exclude '.env.*' \
      --exclude 'keys/' \
      --exclude '*.pem' \
      --exclude 'license.json' \
      --exclude 'license.sig' \
      --exclude '*.zip' \
      "${repo_root}/${name}/" "${dest}/${name}/"
  done

  include_source_log "收录 private-deploy（含构建脚本，不含私钥与发版上传）"
  mkdir -p "${dest}/private-deploy"
  rsync -a \
    --exclude '.git' \
    --exclude 'dist/' \
    --exclude 'node_modules/' \
    --exclude 'keys/license-private.pem' \
    --exclude 'scripts/generate-license.sh' \
    --exclude 'scripts/upload-release-cos.sh' \
    --exclude 'scripts/upload-release-cos.mjs' \
    --exclude 'scripts/test-upload-release-cos.mjs' \
    --exclude 'scripts/test-*.sh' \
    --include 'docker-compose/.env.template' \
    --include 'docker-compose/.env.private.example' \
    --include '.env.example' \
    --include '.env.template' \
    --include '.env.private.example' \
    --exclude '.env' \
    --exclude '.env.*' \
    --exclude 'docker-compose/.env' \
    --exclude 'docker-compose/.env.*' \
    --exclude 'license.json' \
    --exclude 'license.sig' \
    --exclude '*.pem' \
    --exclude '*.zip' \
    "${repo_root}/private-deploy/" "${dest}/private-deploy/"

  # 源码包里的 private-deploy 也要带增量迁移 SQL：客户在源码包内重装/升级时
  # upgrade-db.sh 依赖 db/migrations；只带 schema dump 会漏掉 dump 之后的新表/新列。
  local node_db="${dest}/polyv-cuplayer-node/db"
  if [[ -d "${node_db}" ]]; then
    mkdir -p "${dest}/private-deploy/db/migrations" "${dest}/private-deploy/db/from-node"
    find "${node_db}" -maxdepth 1 -type f -name '[0-9][0-9][0-9][0-9]-*.sql' \
      -exec cp -f {} "${dest}/private-deploy/db/migrations/" \;
    find "${node_db}" -maxdepth 1 -type f -name '*.sql' ! -name '[0-9][0-9][0-9][0-9]-*.sql' \
      -exec cp -f {} "${dest}/private-deploy/db/from-node/" \;
    include_source_log "收录 DB 增量迁移 → private-deploy/db/migrations"
  else
    include_source_log "提示: 未找到 ${node_db}，源码包将不含 DB 增量迁移"
  fi

  local pub=""
  if [[ -f "${repo_root}/private-deploy/keys/license-public.pem" ]]; then
    pub="${repo_root}/private-deploy/keys/license-public.pem"
  elif [[ -f "${stage}/private-deploy/keys/license-public.pem" ]]; then
    pub="${stage}/private-deploy/keys/license-public.pem"
  fi
  if [[ -n "${pub}" ]]; then
    mkdir -p "${dest}/private-deploy/keys"
    cp -f "${pub}" "${dest}/private-deploy/keys/license-public.pem"
    include_source_log "已放入公钥（重建镜像需要；私钥不打包）"
  else
    include_source_log "提示: 未找到 license-public.pem，学生重建 API 镜像前需要自行放入"
  fi

  local root_file
  for root_file in README.md AGENTS.md LOCAL-DEV.md .gitmodules; do
    if [[ -f "${repo_root}/${root_file}" ]]; then
      cp -f "${repo_root}/${root_file}" "${dest}/${root_file}"
    fi
  done

  # 源码根目录提供一个稳定入口，实际逻辑在 private-deploy/scripts/local-dev.sh
  cat > "${dest}/local-dev.sh" <<'EOF'
#!/usr/bin/env bash
# 本地调试入口（源码根 → private-deploy/scripts/local-dev.sh）
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "${ROOT}/private-deploy/scripts/local-dev.sh" "$@"
EOF
  chmod +x "${dest}/local-dev.sh"

  # 让源码包解压后第一次 npm run dev 就能自动生成 env（无需先手动 prepare）
  if [[ -f "${INCLUDE_SOURCE_SCRIPT_DIR}/local-dev.sh" ]]; then
    include_source_log "写入本地调试 env loader（首次 npm run dev 自动 prepare）"
    VOD_SOURCE_ROOT="${dest}" bash "${INCLUDE_SOURCE_SCRIPT_DIR}/local-dev.sh" bootstrap \
      || include_source_die "写入 local-dev loader 失败"
  fi

  local sanitize="${dest}/polyv-cuplayer-node/scripts/sanitize-config-for-private-image.sh"
  if [[ -f "${sanitize}" ]]; then
    include_source_log "脱敏 API 源码副本（不改工作区）"
    bash "${sanitize}"
  fi

  include_source_log "擦除源码副本中的云端密钥字面量"
  python3 - "${dest}" <<'PY'
import re
import sys
from pathlib import Path

root = Path(sys.argv[1])
skip_dirs = {".git", "node_modules", "dist", "coverage", ".output"}
text_suffixes = {
    ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte",
    ".json", ".yml", ".yaml", ".env", ".sh", ".md", ".txt", ".html",
}
quoted_secrets = [
    re.compile(r"(['\"])sk_(?:live|test)_[A-Za-z0-9]{20,}\1"),
    re.compile(r"(['\"])pk_(?:live|test)_[A-Za-z0-9]{20,}\1"),
    re.compile(r"(['\"])whsec_[A-Za-z0-9]{20,}\1"),
    re.compile(r"(['\"])AKID[A-Za-z0-9]{16,}\1"),
    re.compile(r"(['\"])LTAI[A-Za-z0-9]{12,}\1"),
    re.compile(r"(['\"])AKLT[A-Za-z0-9]{20,}\1"),
    re.compile(r"(['\"])sk-[a-f0-9]{32,}\1"),
]
cos_fallback = re.compile(
    r"(cosEnvOr\(\s*['\"][^'\"]*(?:SECRET|KEY|TOKEN)[^'\"]*['\"]\s*,\s*)['\"][^'\"]*['\"]"
)
env_fallback = re.compile(
    r"(process\.env\.[A-Z0-9_]*(?:SECRET|KEY|TOKEN)[A-Z0-9_]*\s*\|\|\s*)['\"][^'\"]*['\"]"
)

changed = 0
for path in root.rglob("*"):
    if not path.is_file():
        continue
    rel_parts = path.relative_to(root).parts
    if any(part in skip_dirs for part in rel_parts):
        continue
    if path.suffix.lower() not in text_suffixes and path.name not in {".env.example", ".env.template"}:
        continue
    try:
        text = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    new = text
    for pat in quoted_secrets:
        new = pat.sub(lambda m: m.group(1) + m.group(1), new)
    new = cos_fallback.sub(r"\1''", new)
    new = env_fallback.sub(r"\1''", new)
    if new != text:
        path.write_text(new, encoding="utf-8")
        changed += 1
print(f"[include-source] scrubbed {changed} files", file=sys.stderr)
PY

  scan_student_source "${dest}"

  cat > "${dest}/SOURCE.txt" <<'EOF'
源码在本目录。安装和运行仍用安装包（放入 license.json 与 license.sig 后执行 ./install.sh）。

本地调试（推荐先按安装手册把安装包容器跑起来，再在宿主机跑源码）：

  # 1) 检查安装包容器 / License / 依赖（<PKG> = 安装包里的 private-deploy 目录）
  bash private-deploy/scripts/local-dev.sh check --package-dir <PKG>

  # 2) 首次 npm run dev 会自动安装 License 公钥到 /etc/vod-private/keys（可能提示 sudo 密码）
  #    也可提前手动执行: sudo bash private-deploy/scripts/local-dev.sh license-install

  # 3) 每个项目单独启动（首次 npm run dev 会自动生成各项目 env）
  cd polyv-cuplayer-node && npm run dev
  cd cuplayer-admin && npm run dev
  cd kingsway-front && npm run dev
  详细说明见 LOCAL-DEV.md。

改业务代码后，如果要重新出镜像（必须用 Dockerfile.private，不要用云端 Dockerfile）:

  cd private-deploy
  RELEASE_VERSION=<与安装包相同的版本> DOCKER_PLATFORM=<linux/amd64 或 linux/arm64> ./scripts/BUILD-IMAGES.sh

平台要和包内已有镜像一致。重建完成后，用相同 tag 重启本机 compose，或重新 docker save 再安装。

此副本已去掉云端密钥和 License 私钥。不能自己签发 License。不要把脱敏后的配置提交回云端仓库。
EOF
  include_source_log "源码目录: ${dest}"
}

scan_student_source() {
  local dest="$1"
  local hit=0
  include_source_log "扫描源码副本敏感内容"

  if [[ -e "${dest}/private-deploy/keys/license-private.pem" ]] \
    || [[ -e "${dest}/private-deploy/scripts/generate-license.sh" ]] \
    || find "${dest}" -name 'license-private.pem' -print -quit | grep -q .; then
    include_source_log "发现 License 私钥或签发脚本"
    hit=1
  fi

  # 界面占位符只有 -----BEGIN PRIVATE KEY-----，没有正文。正文是一行以上的 base64。
  if ! python3 - "${dest}" <<'PY'
import re, sys
from pathlib import Path
root = Path(sys.argv[1])
header = re.compile(r"-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----")
body = re.compile(r"^[A-Za-z0-9+/=]{40,}$", re.M)
found = False
for path in root.rglob("*"):
    if not path.is_file():
        continue
    if path.suffix.lower() in {".png", ".jpg", ".jpeg", ".gif", ".webp", ".woff", ".woff2", ".ico", ".tar", ".gz"}:
        continue
    try:
        text = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    if header.search(text) and body.search(text):
        print(path)
        found = True
sys.exit(1 if found else 0)
PY
  then
    include_source_log "发现私钥 PEM 内容"
    hit=1
  fi

  local -a value_patterns=(
    'sk_(live|test)_[A-Za-z0-9]{20,}'
    'pk_(live|test)_[A-Za-z0-9]{20,}'
    'whsec_[A-Za-z0-9]{20,}'
    'AKID[A-Za-z0-9]{16,}'
    'LTAI[A-Za-z0-9]{12,}'
    'AKLT[A-Za-z0-9]{20,}'
    'sk-[a-f0-9]{32,}'
  )
  local pat
  for pat in "${value_patterns[@]}"; do
    if grep -RInE --exclude='*.example' --exclude='*.template' --exclude='SOURCE.txt' \
      -e "${pat}" "${dest}" 2>/dev/null | head -n 20; then
      hit=1
    fi
  done

  if [[ "${hit}" -ne 0 ]]; then
    include_source_die "源码副本仍含密钥或私钥，已中止。上面是命中位置。"
  fi
  include_source_log "源码敏感扫描通过"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  STAGE=""
  REPO_ROOT=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --stage) STAGE="$2"; shift 2 ;;
      --repo-root) REPO_ROOT="$2"; shift 2 ;;
      -h|--help)
        sed -n '2,8p' "$0"
        exit 0
        ;;
      *) include_source_die "未知参数: $1" ;;
    esac
  done
  [[ -n "${STAGE}" && -n "${REPO_ROOT}" ]] || include_source_die "需要 --stage 与 --repo-root"
  include_student_source "${STAGE}" "${REPO_ROOT}"
fi
