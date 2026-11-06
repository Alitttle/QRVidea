#!/usr/bin/env bash
# 本地调试：业务源码在宿主机跑，MySQL / Redis / RustFS / nginx-vod 继续用安装包里的 Compose 容器。
#
# 典型流程：
#   1) 先按安装手册把安装包跑起来（install.sh 或 docker compose up -d）
#   2) 解压源码包，进入源码根目录
#   3) 每个项目直接 npm run dev（首次会自动执行 prepare 生成 env）
#   4) 需要检查环境时运行 check --package-dir /path/to/vod-private-<ver>
#
# 本脚本只读取安装包的 .env 和 License，不会修改已安装环境。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
# 源码根：源码包里是解压目录；主仓里是 vod-private 根
LOCAL_DEV_SOURCE_ROOT="${VOD_SOURCE_ROOT:-$(cd "${ROOT_DIR}/.." && pwd)}"
PUBKEY_IN_CONTAINER="/etc/vod-private/keys/license-public.pem"

log() { echo "[local-dev] $*" >&2; }
warn() { echo "[local-dev] WARN: $*" >&2; }
die() { echo "[local-dev] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  ./private-deploy/scripts/local-dev.sh <命令> [选项]

命令:
  prepare           生成各项目本地运行所需 env（npm run dev 首次会自动执行）
  check             检查安装包容器、License、依赖和本地端口（默认）
  env               打印本地调试环境变量（不真正启动服务）
  run <服务>        带环境变量启动源码服务
  license-install   把源码包里的 License 公钥装到 /etc/vod-private/keys（需 sudo 一次）
  bootstrap         为源码包写入 env loader（打包时由 include-source.sh 调用）

run 支持的服务:
  api         polyv-cuplayer-node API      → http://127.0.0.1:3015
  worker      polyv-cuplayer-node Worker
  admin       cuplayer-admin 管理端         → http://127.0.0.1:8080
  front       kingsway-front 观看页         → http://127.0.0.1:10400
  encoder     global-vod-encoder 转码 Worker
  official    mexico-official 官网          → http://127.0.0.1:30082/mexico/
  player      kingsway-player 播放器静态资源

选项:
  --package-dir DIR   安装包目录（含 install.sh 的 private-deploy/，或解压后的包根目录）
                      默认自动在 . / 源码根 / 源码根上一级 查找 docker-compose/.env
  --out FILE          env 命令输出到文件（默认同时打印到终端）
  --force            prepare/run 时覆盖已存在的本地 env 文件
  -h, --help          帮助

环境变量:
  VOD_PACKAGE_DIR       同 --package-dir
  VOD_SOURCE_ROOT       源码根目录（默认按脚本位置推断）
  VOD_LOCAL_API_PORT    API 本地端口（默认 3015）
  VOD_LOCAL_ADMIN_PORT  管理端本地端口（默认 8080）
  VOD_LOCAL_FRONT_PORT  观看页本地端口（默认 10400）
  VOD_LOCAL_WATCH_ORIGIN 观看页地址（默认 http://127.0.0.1:<FRONT_PORT>；只调 API 时可指向已安装观看页）
  VOD_LOCAL_OFFICIAL_PORT 官网本地端口（默认 30082）
  VOD_LOCAL_SKIP_LICENSE_INSTALL=1  npm run dev 时跳过自动安装 License 公钥

示例:
  cd polyv-cuplayer-node && npm run dev   # 首次会自动执行 prepare 并生成 env
  ./private-deploy/scripts/local-dev.sh prepare --package-dir ../vod-private-0.1.0/private-deploy  # 可选：手动预生成

  ./private-deploy/scripts/local-dev.sh check --package-dir ../vod-private-0.1.0/private-deploy
  ./private-deploy/scripts/local-dev.sh run api --package-dir ../vod-private-0.1.0/private-deploy
EOF
}

env_file_get() {
  local file="$1" key="$2" line=""
  [[ -f "${file}" ]] || return 0
  line="$(grep -E "^[[:space:]]*${key}=" "${file}" 2>/dev/null | tail -1 || true)"
  [[ -n "${line}" ]] || return 0
  line="${line#*=}"
  line="${line%$'\r'}"
  # 去掉值两端的空白（保留中间空格）
  line="$(printf '%s' "${line}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
  # 去掉成对引号
  case "${line}" in
    \"*\") line="${line#\"}"; line="${line%\"}" ;;
    \'*\') line="${line#\'}"; line="${line%\'}" ;;
  esac
  printf '%s' "${line}"
}

is_private_deploy_dir() {
  local dir="$1"
  [[ -f "${dir}/install.sh" && -f "${dir}/docker-compose/docker-compose.yml" ]]
}

resolve_package_dir() {
  local explicit="${1:-${VOD_PACKAGE_DIR:-}}"
  local cand=""

  if [[ -n "${explicit}" ]]; then
    [[ -d "${explicit}" ]] || die "安装包目录不存在: ${explicit}"
    cand="$(cd "${explicit}" && pwd)"
    if is_private_deploy_dir "${cand}"; then
      printf '%s' "${cand}"
      return 0
    fi
    if is_private_deploy_dir "${cand}/private-deploy"; then
      printf '%s' "${cand}/private-deploy"
      return 0
    fi
    die "不是可识别的安装包目录: ${cand}（需要有 install.sh 和 docker-compose/）"
  fi

  for cand in "${PWD}" "${LOCAL_DEV_SOURCE_ROOT}" "${LOCAL_DEV_SOURCE_ROOT}/.." "${ROOT_DIR}"; do
    [[ -d "${cand}" ]] || continue
    cand="$(cd "${cand}" && pwd)"
    # 必须已经安装过（docker-compose/.env 存在），避免把源码包自己的 private-deploy 当成安装包
    if is_private_deploy_dir "${cand}" && [[ -f "${cand}/docker-compose/.env" ]]; then
      printf '%s' "${cand}"
      return 0
    fi
    if is_private_deploy_dir "${cand}/private-deploy" && [[ -f "${cand}/private-deploy/docker-compose/.env" ]]; then
      printf '%s' "${cand}/private-deploy"
      return 0
    fi
    # 源码包常与安装包解压在同一层目录：source/ 与 vod-private-<ver>/ 并列
    local child
    for child in "${cand}"/*; do
      [[ -d "${child}" ]] || continue
      if is_private_deploy_dir "${child}" && [[ -f "${child}/docker-compose/.env" ]]; then
        printf '%s' "${child}"
        return 0
      fi
      if is_private_deploy_dir "${child}/private-deploy" && [[ -f "${child}/private-deploy/docker-compose/.env" ]]; then
        printf '%s' "${child}/private-deploy"
        return 0
      fi
    done
  done

  die "找不到安装包目录。请用 --package-dir 指向含 install.sh 的 private-deploy/ 目录（安装包解压后 ./private-deploy 或包根目录）"
}

pick_env() {
  local key="$1" fallback="${2:-}" value=""
  # 安装包 .env 是凭证的唯一来源；只允许少量本地端口类变量用 shell 环境覆盖
  value="$(env_file_get "${LOCAL_ENV_FILE:-}" "${key}")"
  if [[ -z "${value}" ]]; then
    case "${key}" in
      VOD_LOCAL_*|RUSTFS_HOST_PORT|NGINX_VOD_HOST_PORT|PLAYER_HOST_PORT)
        value="$(printenv "${key}" 2>/dev/null || true)"
        ;;
    esac
  fi
  [[ -n "${value}" ]] || value="${fallback}"
  printf '%s' "${value}"
}

load_local_env() {
  local package_dir="$1"
  LOCAL_PACKAGE_DIR="${package_dir}"
  LOCAL_ENV_FILE="${package_dir}/docker-compose/.env"
  [[ -f "${LOCAL_ENV_FILE}" ]] || LOCAL_ENV_FILE="${package_dir}/.env"
  [[ -f "${LOCAL_ENV_FILE}" ]] || die "找不到安装包 .env: ${package_dir}/docker-compose/.env（请先执行 install.sh）"

  MYSQL_HOST="127.0.0.1"
  MYSQL_PORT="$(pick_env MYSQL_HOST_PORT 3306)"
  MYSQL_USER="$(pick_env MYSQL_USER vod)"
  MYSQL_PASSWORD="$(pick_env MYSQL_PASSWORD changeme_app)"
  MYSQL_ROOT_PASSWORD="$(pick_env MYSQL_ROOT_PASSWORD changeme_root)"

  REDIS_HOST="127.0.0.1"
  REDIS_PORT="$(pick_env REDIS_HOST_PORT 6379)"
  REDIS_PASSWORD="$(pick_env REDIS_PASSWORD changeme_redis)"

  RUSTFS_HOST_PORT="$(pick_env RUSTFS_HOST_PORT 30900)"
  RUSTFS_INTERNAL_ENDPOINT="http://127.0.0.1:${RUSTFS_HOST_PORT}"
  RUSTFS_PUBLIC_ENDPOINT="${RUSTFS_INTERNAL_ENDPOINT}"
  RUSTFS_ENDPOINT="${RUSTFS_INTERNAL_ENDPOINT}"
  RUSTFS_ACCESS_KEY="$(pick_env RUSTFS_ACCESS_KEY rustfsadmin)"
  RUSTFS_SECRET_KEY="$(pick_env RUSTFS_SECRET_KEY changeme_rustfs)"
  RUSTFS_REGION="$(pick_env RUSTFS_REGION us-east-1)"
  RUSTFS_BUCKET_VIDEO="$(pick_env RUSTFS_BUCKET_VIDEO vod-upload)"
  RUSTFS_BUCKET_MP4="$(pick_env RUSTFS_BUCKET_MP4 vod-mp4)"
  RUSTFS_BUCKET_IMAGE="$(pick_env RUSTFS_BUCKET_IMAGE vod-material)"

  NGINX_VOD_HOST_PORT="$(pick_env NGINX_VOD_HOST_PORT 30090)"
  VOD_HLS_DOMAIN="$(pick_env VOD_HLS_DOMAIN "http://127.0.0.1:${NGINX_VOD_HOST_PORT}")"
  # 宿主机源码直接访问 nginx-vod 映射端口，不能用容器服务名
  VOD_HLS_INTERNAL_DOMAIN="${VOD_HLS_DOMAIN}"

  API_LOCAL_PORT="$(pick_env VOD_LOCAL_API_PORT 3015)"
  ADMIN_LOCAL_PORT="$(pick_env VOD_LOCAL_ADMIN_PORT 8080)"
  FRONT_LOCAL_PORT="$(pick_env VOD_LOCAL_FRONT_PORT 10400)"
  OFFICIAL_LOCAL_PORT="$(pick_env VOD_LOCAL_OFFICIAL_PORT 30082)"
  PLAYER_SCRIPT_URL="$(pick_env PLAYER_SCRIPT_URL "http://127.0.0.1:$(pick_env PLAYER_HOST_PORT 30088)/vod-player.min.js")"

  FRONT_END_URL="${VOD_LOCAL_WATCH_ORIGIN:-http://127.0.0.1:${FRONT_LOCAL_PORT}}"
  WATCH_DOMAIN="${FRONT_END_URL}"
  CALLBACK_BASE_URL="http://127.0.0.1:${API_LOCAL_PORT}"
  MATERIAL_CDN_BASE="http://127.0.0.1:${RUSTFS_HOST_PORT}/${RUSTFS_BUCKET_IMAGE}"
  VOD_MAX_CONCURRENT_ENCODES="$(pick_env VOD_MAX_CONCURRENT_ENCODES 1)"
  VOD_ENCODER_CPU="$(pick_env VOD_ENCODER_CPU 1000m)"
  VOD_ENCODER_MEMORY="$(pick_env VOD_ENCODER_MEMORY 2048Mi)"

  LICENSE_PATH="${LOCAL_PACKAGE_DIR}/license.json"
  if [[ ! -f "${LICENSE_PATH}" ]]; then
    local lic_candidate
    for lic_candidate in \
      "${LOCAL_PACKAGE_DIR}/docker-compose/license.json" \
      "$(dirname "${LOCAL_PACKAGE_DIR}")/license.json"
    do
      if [[ -f "${lic_candidate}" ]]; then
        LICENSE_PATH="${lic_candidate}"
        break
      fi
    done
  fi
  # 允许显式指定 License（例如放在别处）
  [[ -n "${LICENSE_FILE:-}" ]] && LICENSE_PATH="${LICENSE_FILE}"
  LICENSE_SIG_PATH="${LICENSE_PATH%.json}.sig"
  [[ -n "${LICENSE_SIG_FILE:-}" ]] && LICENSE_SIG_PATH="${LICENSE_SIG_FILE}"

  PUBKEY_SRC="${LOCAL_DEV_SOURCE_ROOT}/private-deploy/keys/license-public.pem"
  [[ -f "${PUBKEY_SRC}" ]] || PUBKEY_SRC="${ROOT_DIR}/keys/license-public.pem"
}

local_env_keys() {
  cat <<'EOF'
DEPLOY_MODE
VOD_DEPLOY_TARGET
STORAGE_PROVIDER
MYSQL_HOST
MYSQL_PORT
MYSQL_USER
MYSQL_PASSWORD
REDIS_HOST
REDIS_PORT
REDIS_PASSWORD
RUSTFS_INTERNAL_ENDPOINT
RUSTFS_PUBLIC_ENDPOINT
RUSTFS_ENDPOINT
RUSTFS_ACCESS_KEY
RUSTFS_SECRET_KEY
RUSTFS_REGION
RUSTFS_BUCKET_VIDEO
RUSTFS_BUCKET_MP4
RUSTFS_BUCKET_IMAGE
VOD_HLS_DOMAIN
VOD_HLS_INTERNAL_DOMAIN
WATCH_DOMAIN
FRONT_END_URL
MATERIAL_CDN_BASE
LICENSE_PATH
LICENSE_SIG_PATH
CALLBACK_BASE_URL
VOD_MAX_CONCURRENT_ENCODES
VOD_ENCODER_CPU
VOD_ENCODER_MEMORY
EOF
}

export_local_env() {
  DEPLOY_MODE=private
  VOD_DEPLOY_TARGET=compose
  STORAGE_PROVIDER=rustfs
  RUSTFS_ENDPOINT="${RUSTFS_INTERNAL_ENDPOINT}"

  export DEPLOY_MODE VOD_DEPLOY_TARGET STORAGE_PROVIDER
  export MYSQL_HOST MYSQL_PORT MYSQL_USER MYSQL_PASSWORD
  export REDIS_HOST REDIS_PORT REDIS_PASSWORD
  export RUSTFS_INTERNAL_ENDPOINT RUSTFS_PUBLIC_ENDPOINT RUSTFS_ENDPOINT
  export RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY RUSTFS_REGION
  export RUSTFS_BUCKET_VIDEO RUSTFS_BUCKET_MP4 RUSTFS_BUCKET_IMAGE
  export VOD_HLS_DOMAIN VOD_HLS_INTERNAL_DOMAIN
  export WATCH_DOMAIN FRONT_END_URL MATERIAL_CDN_BASE
  export LICENSE_PATH LICENSE_SIG_PATH CALLBACK_BASE_URL
  export VOD_MAX_CONCURRENT_ENCODES VOD_ENCODER_CPU VOD_ENCODER_MEMORY
}

shell_quote() {
  local value="$1"
  value="${value//\'/\'\\\'\'}"
  printf "'%s'" "${value}"
}

write_env_file() {
  local out="$1"
  mkdir -p "$(dirname "${out}")"
  {
    echo "# generated by private-deploy/scripts/local-dev.sh"
    echo "# package: ${LOCAL_PACKAGE_DIR}"
    local key value
    local_env_keys | while IFS= read -r key; do
      [[ -n "${key}" ]] || continue
      value="$(printenv "${key}" 2>/dev/null || true)"
      printf 'export %s=%s\n' "${key}" "$(shell_quote "${value}")"
    done
  } > "${out}"
  chmod 600 "${out}"
  log "已写入本地环境文件: ${out}"
}

print_local_env() {
  local key value
  local_env_keys | while IFS= read -r key; do
    [[ -n "${key}" ]] || continue
    value="$(printenv "${key}" 2>/dev/null || true)"
    case "${key}" in
      *PASSWORD*|*SECRET*) value="***" ;;
    esac
    printf 'export %s=%s\n' "${key}" "$(shell_quote "${value}")"
  done
}

write_admin_env() {
  local force="${1:-0}"
  local path="${LOCAL_DEV_SOURCE_ROOT}/cuplayer-admin/env/.env.local"
  if [[ -f "${path}" ]] && ! head -n 1 "${path}" 2>/dev/null | grep -q 'generated by private-deploy/scripts/local-dev.sh'; then
    if [[ "${force}" != "1" ]]; then
      log "已存在非生成文件 ${path}，跳过（需要覆盖请加 --force）"
      return 0
    fi
  fi
  mkdir -p "$(dirname "${path}")"
  cat > "${path}" <<EOF
### generated by private-deploy/scripts/local-dev.sh
### 管理端本机开发：API 指向宿主机源码 API，观看页指向本机 Nuxt
API_HOST = http://127.0.0.1:${API_LOCAL_PORT}

WEB_DOMAIN = http://127.0.0.1:${ADMIN_LOCAL_PORT}
WATCH_DOMAIN = ${FRONT_END_URL}
VITE_WATCH_DOMAIN = ${FRONT_END_URL}
VITE_PLAYER_WATCH_DOMAIN = 127.0.0.1:${FRONT_LOCAL_PORT}

VITE_PLAYER_SCRIPT_URL = ${PLAYER_SCRIPT_URL}
VITE_MATERIAL_CDN_DOMAIN = 127.0.0.1:${RUSTFS_HOST_PORT}

VITE_DEPLOY_MODE = private
VITE_ENABLE_GOOGLE_LOGIN = false
EOF
  log "已写入管理端 env: ${path}"
}

write_front_env() {
  local force="${1:-0}"
  local path="${LOCAL_DEV_SOURCE_ROOT}/kingsway-front/.env.local"
  if [[ -f "${path}" ]] && ! head -n 1 "${path}" 2>/dev/null | grep -q 'generated by private-deploy/scripts/local-dev.sh'; then
    if [[ "${force}" != "1" ]]; then
      log "已存在非生成文件 ${path}，跳过（需要覆盖请加 --force）"
      return 0
    fi
  fi
  cat > "${path}" <<EOF
### generated by private-deploy/scripts/local-dev.sh
### 观看页本机开发：SSR/浏览器 API 指向宿主机源码 API
NUXT_ENV_NAME=dev
NUXT_CLIENT_API_DOMAIN=http://localhost:${FRONT_LOCAL_PORT}
NUXT_SERVICE_API_DOMAIN=http://127.0.0.1:${API_LOCAL_PORT}
NUXT_SERVICE_API_REFEER=http://127.0.0.1:${API_LOCAL_PORT}
NUXT_PUBLIC_API_BASE_URL=http://127.0.0.1:${API_LOCAL_PORT}
NUXT_PUBLIC_PLAYER_SCRIPT_URL=${PLAYER_SCRIPT_URL}
NUXT_PUBLIC_VOD_HLS_DOMAIN=${VOD_HLS_DOMAIN}
NUXT_PUBLIC_MATERIAL_CDN_BASE=${MATERIAL_CDN_BASE}
NUXT_PUBLIC_WATCH_DOMAIN=${FRONT_END_URL}
NUXT_PUBLIC_PLAYER_WATCH_DOMAIN=${FRONT_END_URL}
EOF
  log "已写入观看页 env: ${path}"
}

NODE_ENV_LOADER="load-local-dev-env.cjs"

write_node_env_loader() {
  local project_dir="$1"
  mkdir -p "${project_dir}/scripts"
  cat > "${project_dir}/scripts/${NODE_ENV_LOADER}" <<'EOF'
/* generated by private-deploy/scripts/local-dev.sh */
/* 在 npm run dev / dev-worker 启动 Node 前加载本地 env；其他脚本不影响。
 * 首次运行且 env 不存在时，自动执行 local-dev.sh prepare。 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const DEV_LIFECYCLES = /^(dev|dev-worker|start:dev|start:debug)$/;

function projectEnvRelative(projectName) {
  switch (projectName) {
    case 'polyv-cuplayer-node':
    case 'global-vod-encoder':
    case 'mexico-official':
      return '.env.local-dev';
    case 'cuplayer-admin':
      return 'env/.env.local';
    case 'kingsway-front':
      return '.env.local';
    default:
      return '.env.local-dev';
  }
}

function readPackageDir(sourceRoot) {
  try {
    const raw = fs.readFileSync(path.join(sourceRoot, '.local-dev-package'), 'utf8');
    return raw.trim();
  } catch {
    return '';
  }
}

function packageEnvMtime(packageDir) {
  if (!packageDir) return 0;
  try {
    return fs.statSync(path.join(packageDir, 'docker-compose', '.env')).mtimeMs;
  } catch {
    return 0;
  }
}

function ensurePrepared(sourceRoot, projectEnv) {
  const exists = fs.existsSync(projectEnv);
  if (exists) {
    const pkgMtime = packageEnvMtime(readPackageDir(sourceRoot));
    if (!pkgMtime || pkgMtime <= fs.statSync(projectEnv).mtimeMs) {
      return true;
    }
    console.error('[local-dev] 安装包 .env 有更新，重新生成本地 env ...');
  }

  if (process.env.VOD_LOCAL_PREPARE_TRIED === '1') {
    return false;
  }
  process.env.VOD_LOCAL_PREPARE_TRIED = '1';

  const script = path.join(sourceRoot, 'private-deploy', 'scripts', 'local-dev.sh');
  if (!fs.existsSync(script)) {
    console.error(
      '[local-dev] 缺少 ' +
        script +
        '，请手动准备本地 env: bash private-deploy/scripts/local-dev.sh prepare --package-dir <安装包里的 private-deploy>',
    );
    return false;
  }

  const args = [script, 'prepare'];
  const packageDir = readPackageDir(sourceRoot);
  if (packageDir && fs.existsSync(path.join(packageDir, 'docker-compose', '.env'))) {
    args.push('--package-dir', packageDir);
  }

  console.error('[local-dev] 首次运行，自动生成各项目本地 env ...');
  try {
    execFileSync('bash', args, { stdio: 'inherit', cwd: sourceRoot });
  } catch {
    console.error('[local-dev] 自动生成失败，请手动执行:');
    console.error(
      '  bash ' + script + ' prepare --package-dir <安装包里的 private-deploy>',
    );
    return false;
  }
  return fs.existsSync(projectEnv);
}

function loadEnvFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return;
  }

  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7).trim();
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('"') && value.endsWith('"'))
    ) {
      value = value.slice(1, -1);
    }
    // 本地 env 文件优先于 shell 里可能残留的云端变量（如 MYSQL_HOST/MYSQL_USER），
    // 否则会出现“云端 host + 本地密码”的混合连接配置。
    process.env[key] = value;
  }
}

function ensureLicenseInstalled(sourceRoot) {
  const deployMode = (process.env.DEPLOY_MODE || process.env.deployMode || '')
    .trim()
    .toLowerCase();
  if (deployMode !== 'private') {
    return;
  }

  const installed = '/etc/vod-private/keys/license-public.pem';
  const sourcePub = path.join(
    sourceRoot,
    'private-deploy',
    'keys',
    'license-public.pem',
  );

  let installedBuf = null;
  try {
    installedBuf = fs.readFileSync(installed);
  } catch {
    installedBuf = null;
  }
  let sourceBuf = null;
  try {
    sourceBuf = fs.readFileSync(sourcePub);
  } catch {
    sourceBuf = null;
  }

  if (installedBuf && (!sourceBuf || installedBuf.equals(sourceBuf))) {
    return;
  }
  if (!sourceBuf) {
    console.error('[local-dev] 源码包缺少 License 公钥: ' + sourcePub);
    return;
  }
  if (process.env.VOD_LOCAL_SKIP_LICENSE_INSTALL === '1') {
    console.error(
      '[local-dev] 已跳过 License 公钥自动安装（VOD_LOCAL_SKIP_LICENSE_INSTALL=1）',
    );
    return;
  }
  if (process.env.VOD_LICENSE_INSTALL_TRIED === '1') {
    return;
  }
  process.env.VOD_LICENSE_INSTALL_TRIED = '1';

  const script = path.join(sourceRoot, 'private-deploy', 'scripts', 'local-dev.sh');
  if (!fs.existsSync(script)) {
    console.error(
      '[local-dev] 缺少 ' + script + '，请手动安装 License 公钥: sudo bash <源码包>/private-deploy/scripts/local-dev.sh license-install',
    );
    return;
  }

  console.error(
    installedBuf
      ? '[local-dev] License 公钥与源码包不一致，自动重新安装（可能需要输入 sudo 密码）...'
      : '[local-dev] 检测到 License 公钥未安装，自动执行 license-install（可能需要输入 sudo 密码）...',
  );
  try {
    execFileSync('bash', [script, 'license-install'], {
      stdio: 'inherit',
      cwd: sourceRoot,
    });
  } catch {
    console.error('[local-dev] License 公钥安装失败，请手动执行:');
    console.error('  sudo bash ' + script + ' license-install');
  }
}

(function main() {
  const lifecycle = process.env.npm_lifecycle_event || '';
  if (!DEV_LIFECYCLES.test(lifecycle)) {
    return;
  }

  const projectDir = path.join(__dirname, '..');
  const projectName = path.basename(projectDir);
  const sourceRoot = path.join(projectDir, '..');
  const projectEnv = process.env.VOD_LOCAL_ENV_FILE
    ? path.resolve(projectDir, process.env.VOD_LOCAL_ENV_FILE)
    : path.join(projectDir, projectEnvRelative(projectName));

  if (!ensurePrepared(sourceRoot, projectEnv)) {
    return;
  }
  loadEnvFile(projectEnv);

  if (projectName === 'polyv-cuplayer-node') {
    ensureLicenseInstalled(sourceRoot);
  }
})();
EOF
  chmod 0644 "${project_dir}/scripts/${NODE_ENV_LOADER}"
}

write_npmrc_node_options() {
  local project_dir="$1"
  local path="${project_dir}/.npmrc"
  # 用 ${PWD} 让 npm/pnpm 在读取 .npmrc 时展开成绝对路径。
  # 相对路径会在依赖包 postinstall（cwd 变成 node_modules/<pkg>）时找不到 loader。
  local line="node-options=--require \${PWD}/scripts/${NODE_ENV_LOADER}"
  local legacy_line="node-options=--require ./scripts/${NODE_ENV_LOADER}"
  if [[ -f "${path}" ]]; then
    if grep -qF "${line}" "${path}"; then
      return 0
    fi
    if grep -qF "${legacy_line}" "${path}"; then
      local tmp
      tmp="$(mktemp "${path}.XXXXXX")"
      awk -v old="${legacy_line}" -v new="${line}" '
        $0 == old { print new; next }
        { print }
      ' "${path}" > "${tmp}"
      mv "${tmp}" "${path}"
      log "已更新 npm node-options 为绝对路径: ${path}"
      return 0
    fi
    if grep -q '^[[:space:]]*node-options=' "${path}"; then
      warn "${path} 已有 node-options，跳过（本地 env 可能不会自动加载）"
      return 0
    fi
    {
      echo
      echo "# generated by private-deploy/scripts/local-dev.sh"
      echo "${line}"
    } >> "${path}"
    log "已追加 npm node-options: ${path}"
    return 0
  fi
  cat > "${path}" <<EOF
# generated by private-deploy/scripts/local-dev.sh
${line}
EOF
  log "已写入 npm node-options: ${path}"
}

write_project_env_file() {
  local out="$1"
  shift || true
  local force="${FORCE_ENV:-0}"
  if [[ -f "${out}" ]] && ! head -n 1 "${out}" 2>/dev/null | grep -q 'generated by private-deploy/scripts/local-dev.sh'; then
    if [[ "${force}" != "1" ]]; then
      warn "已存在非生成文件，跳过: ${out}（需要覆盖请加 --force）"
      return 0
    fi
  fi
  mkdir -p "$(dirname "${out}")"
  {
    echo "# generated by private-deploy/scripts/local-dev.sh"
    echo "# package: ${LOCAL_PACKAGE_DIR}"
    local key value
    local_env_keys | while IFS= read -r key; do
      [[ -n "${key}" ]] || continue
      value="$(printenv "${key}" 2>/dev/null || true)"
      printf '%s=%s\n' "${key}" "${value}"
    done
    local extra
    for extra in "$@"; do
      [[ -n "${extra}" ]] || continue
      printf '%s\n' "${extra}"
    done
  } > "${out}"
  chmod 600 "${out}"
  log "已写入项目 env: ${out}"
}

prepare_project_envs() {
  local package_dir="$1" force_env="${2:-0}"
  load_local_env "${package_dir}"
  export_local_env
  export FORCE_ENV="${force_env}"

  # 记录安装包位置，后续 npm run dev 自动 prepare 时可直接复用
  printf '%s\n' "${LOCAL_PACKAGE_DIR}" > "${LOCAL_DEV_SOURCE_ROOT}/.local-dev-package"
  chmod 600 "${LOCAL_DEV_SOURCE_ROOT}/.local-dev-package"

  if [[ -d "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node" ]]; then
    write_project_env_file "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node/.env.local-dev" \
      "PORT=${API_LOCAL_PORT}"
    write_node_env_loader "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node"
    write_npmrc_node_options "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node"
  fi

  if [[ -d "${LOCAL_DEV_SOURCE_ROOT}/global-vod-encoder" ]]; then
    write_project_env_file "${LOCAL_DEV_SOURCE_ROOT}/global-vod-encoder/.env.local-dev" \
      "QUEUE_CONSUMER=1" \
      "ENCODER_MODE=queue-worker"
    write_node_env_loader "${LOCAL_DEV_SOURCE_ROOT}/global-vod-encoder"
    write_npmrc_node_options "${LOCAL_DEV_SOURCE_ROOT}/global-vod-encoder"
  fi

  if [[ -d "${LOCAL_DEV_SOURCE_ROOT}/mexico-official" ]]; then
    write_project_env_file "${LOCAL_DEV_SOURCE_ROOT}/mexico-official/.env.local-dev" \
      "PORT=${OFFICIAL_LOCAL_PORT}"
    write_node_env_loader "${LOCAL_DEV_SOURCE_ROOT}/mexico-official"
    write_npmrc_node_options "${LOCAL_DEV_SOURCE_ROOT}/mexico-official"
  fi

  if [[ -d "${LOCAL_DEV_SOURCE_ROOT}/cuplayer-admin" ]]; then
    write_admin_env "${force_env}"
    write_node_env_loader "${LOCAL_DEV_SOURCE_ROOT}/cuplayer-admin"
    write_npmrc_node_options "${LOCAL_DEV_SOURCE_ROOT}/cuplayer-admin"
  fi
  if [[ -d "${LOCAL_DEV_SOURCE_ROOT}/kingsway-front" ]]; then
    write_front_env "${force_env}"
    write_node_env_loader "${LOCAL_DEV_SOURCE_ROOT}/kingsway-front"
    write_npmrc_node_options "${LOCAL_DEV_SOURCE_ROOT}/kingsway-front"
  fi

  cat <<EOF

[local-dev] 本地 env 已准备好，可以直接在各项目运行 npm run dev：
  cd polyv-cuplayer-node && npm run dev      # API http://127.0.0.1:${API_LOCAL_PORT}
  cd polyv-cuplayer-node && npm run dev-worker
  cd cuplayer-admin && npm run dev           # Admin http://127.0.0.1:${ADMIN_LOCAL_PORT}
  cd kingsway-front && npm run dev           # Watch ${FRONT_END_URL}
  cd global-vod-encoder && npm run dev       # 转码 Worker
  cd mexico-official && npm run dev          # Official http://127.0.0.1:${OFFICIAL_LOCAL_PORT}/mexico/

  首次运行 API / Worker 会自动安装公钥（可能提示 sudo 密码）；也可手动执行:
    sudo bash ${SCRIPT_DIR}/local-dev.sh license-install

  也可以继续用 local-dev.sh run api|admin|front|worker|encoder。
EOF
}

bootstrap_loaders() {
  local project project_dir
  for project in \
    polyv-cuplayer-node \
    global-vod-encoder \
    mexico-official \
    cuplayer-admin \
    kingsway-front
  do
    project_dir="${LOCAL_DEV_SOURCE_ROOT}/${project}"
    [[ -d "${project_dir}" ]] || continue
    write_node_env_loader "${project_dir}"
    write_npmrc_node_options "${project_dir}"
  done
  log "已写入本地 env loader；首次 npm run dev 会自动执行 prepare"
}

port_open() {
  local host="$1" port="$2"
  # bash /dev/tcp 在 macOS / Linux 都能用，优先于 nc（BSD nc 不一定支持 -z）
  (exec 3<>"/dev/tcp/${host}/${port}") >/dev/null 2>&1 && return 0
  if command -v nc >/dev/null 2>&1; then
    nc -z -w 2 "${host}" "${port}" >/dev/null 2>&1 && return 0
  fi
  return 1
}

check_port() {
  local label="$1" host="$2" port="$3"
  if port_open "${host}" "${port}"; then
    echo "  [OK]   ${label} ${host}:${port}"
    return 0
  fi
  echo "  [MISS] ${label} ${host}:${port}"
  return 1
}

ensure_pubkey_for_run() {
  [[ -f "${LICENSE_PATH}" ]] || die "找不到 License: ${LICENSE_PATH}（确认 --package-dir 指向安装包）"
  [[ -f "${LICENSE_SIG_PATH}" ]] || die "找不到 License 签名: ${LICENSE_SIG_PATH}"
  if [[ -f "${PUBKEY_IN_CONTAINER}" ]]; then
    return 0
  fi
  log "本地 API/Worker 需要 ${PUBKEY_IN_CONTAINER}（与镜像内烘焙路径一致）"
  log "先执行一次：sudo bash ${SCRIPT_DIR}/local-dev.sh license-install"
  return 1
}

license_install() {
  [[ -f "${PUBKEY_SRC}" ]] || die "找不到源码包公钥: ${PUBKEY_SRC}"
  log "安装 License 公钥 → ${PUBKEY_IN_CONTAINER}"
  if [[ "${EUID}" -eq 0 ]]; then
    mkdir -p "$(dirname "${PUBKEY_IN_CONTAINER}")"
    install -m 0644 "${PUBKEY_SRC}" "${PUBKEY_IN_CONTAINER}"
  else
    command -v sudo >/dev/null 2>&1 || die "需要 root 或 sudo 才能写入 ${PUBKEY_IN_CONTAINER}"
    sudo mkdir -p "$(dirname "${PUBKEY_IN_CONTAINER}")"
    sudo install -m 0644 "${PUBKEY_SRC}" "${PUBKEY_IN_CONTAINER}"
  fi
  log "完成。后续不再需要 sudo。"
}

check_all() {
  local package_dir="$1"
  load_local_env "${package_dir}"
  export_local_env

  echo "[local-dev] 源码根: ${LOCAL_DEV_SOURCE_ROOT}"
  echo "[local-dev] 安装包: ${LOCAL_PACKAGE_DIR}"
  echo "[local-dev] 环境文件: ${LOCAL_ENV_FILE}"
  echo "[local-dev] License: ${LICENSE_PATH}（签名: ${LICENSE_SIG_PATH}）"
  echo

  local failed=0
  echo "[local-dev] 中间件 / 已安装服务:"
  check_port "MySQL" 127.0.0.1 "${MYSQL_PORT}" || failed=1
  check_port "Redis" 127.0.0.1 "${REDIS_PORT}" || failed=1
  check_port "RustFS" 127.0.0.1 "${RUSTFS_HOST_PORT}" || failed=1
  check_port "nginx-vod" 127.0.0.1 "${NGINX_VOD_HOST_PORT}" || failed=1
  # API 容器不是本地调试的必需项；只提示
  check_port "已安装 API（可选，本地 API 用 ${API_LOCAL_PORT}）" 127.0.0.1 30015 || true
  echo

  echo "[local-dev] License 文件:"
  if [[ -f "${LICENSE_PATH}" && -f "${LICENSE_SIG_PATH}" ]]; then
    echo "  [OK]   ${LICENSE_PATH}"
    echo "  [OK]   ${LICENSE_SIG_PATH}"
  else
    echo "  [MISS] 需要 license.json + license.sig（安装包根目录或 --package-dir 指定）"
    failed=1
  fi
  if [[ -f "${PUBKEY_IN_CONTAINER}" ]]; then
    echo "  [OK]   ${PUBKEY_IN_CONTAINER}"
  else
    echo "  [MISS] ${PUBKEY_IN_CONTAINER} → 执行 sudo bash ${SCRIPT_DIR}/local-dev.sh license-install"
    failed=1
  fi
  echo

  echo "[local-dev] 源码依赖:"
  local repo missing=0
  for repo in polyv-cuplayer-node cuplayer-admin kingsway-front global-vod-encoder; do
    if [[ -d "${LOCAL_DEV_SOURCE_ROOT}/${repo}/node_modules" ]]; then
      echo "  [OK]   ${repo}/node_modules"
    else
      echo "  [MISS] ${repo}/node_modules"
      missing=1
    fi
  done
  if [[ "${missing}" -eq 1 ]]; then
    cat <<EOF
  安装依赖（只装要调试的仓库即可）:
    cd polyv-cuplayer-node && npm ci
    cd cuplayer-admin && pnpm i
    cd kingsway-front && pnpm i
    cd global-vod-encoder && npm ci
EOF
  fi

  if command -v ffprobe >/dev/null 2>&1 && command -v ffmpeg >/dev/null 2>&1; then
    echo "  [OK]   ffmpeg / ffprobe"
  else
    echo "  [MISS] ffmpeg / ffprobe（调试上传探测或 encoder 时需要）"
  fi
  echo

  echo "[local-dev] 项目本地 env:"
  local env_file
  for env_file in \
    "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node/.env.local-dev" \
    "${LOCAL_DEV_SOURCE_ROOT}/cuplayer-admin/env/.env.local" \
    "${LOCAL_DEV_SOURCE_ROOT}/kingsway-front/.env.local" \
    "${LOCAL_DEV_SOURCE_ROOT}/global-vod-encoder/.env.local-dev"
  do
    if [[ -f "${env_file}" ]]; then
      echo "  [OK]   ${env_file}"
    else
      echo "  [MISS] ${env_file}"
    fi
  done
  echo "  首次 npm run dev 会自动 prepare；也可手动执行: ./private-deploy/scripts/local-dev.sh prepare --package-dir ${LOCAL_PACKAGE_DIR}"
  echo

  if command -v docker >/dev/null 2>&1; then
    echo "[local-dev] Compose 容器:"
    (cd "${LOCAL_PACKAGE_DIR}/docker-compose" && docker compose ps 2>/dev/null | sed 's/^/  /') || true
    echo
  fi

  cat <<EOF
[local-dev] 本地服务端口:
  API      http://127.0.0.1:${API_LOCAL_PORT}
  Admin    http://127.0.0.1:${ADMIN_LOCAL_PORT}
  Watch    ${FRONT_END_URL}
  HLS      ${VOD_HLS_DOMAIN}
  RustFS   ${RUSTFS_PUBLIC_ENDPOINT}
  Player   ${PLAYER_SCRIPT_URL}

[local-dev] 启动源码（每个服务一个终端）:
  ./private-deploy/scripts/local-dev.sh run api     --package-dir ${LOCAL_PACKAGE_DIR}
  ./private-deploy/scripts/local-dev.sh run admin   --package-dir ${LOCAL_PACKAGE_DIR}
  ./private-deploy/scripts/local-dev.sh run front   --package-dir ${LOCAL_PACKAGE_DIR}
  ./private-deploy/scripts/local-dev.sh run worker  --package-dir ${LOCAL_PACKAGE_DIR}
  ./private-deploy/scripts/local-dev.sh run encoder --package-dir ${LOCAL_PACKAGE_DIR}
EOF

  if [[ "${failed}" -ne 0 ]]; then
    echo
    warn "检查未全部通过，先处理上面标记 [MISS] 的项。"
    warn "中间件没起来时，先在安装包目录执行 ./install.sh；已安装过可执行：cd ${LOCAL_PACKAGE_DIR}/docker-compose && docker compose up -d mysql redis rustfs nginx-vod"
    return 1
  fi
  return 0
}

run_service() {
  local service="$1" package_dir="$2" force_env="$3"
  prepare_project_envs "${package_dir}" "${force_env}"

  case "${service}" in
    api)
      ensure_pubkey_for_run || exit 1
      cd "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node"
      [[ -d node_modules ]] || die "缺少 node_modules，先执行: npm ci"
      export PORT="${API_LOCAL_PORT}"
      exec npm run dev
      ;;
    worker)
      ensure_pubkey_for_run || exit 1
      cd "${LOCAL_DEV_SOURCE_ROOT}/polyv-cuplayer-node"
      [[ -d node_modules ]] || die "缺少 node_modules，先执行: npm ci"
      exec npm run dev-worker
      ;;
    admin)
      write_admin_env "${force_env}"
      cd "${LOCAL_DEV_SOURCE_ROOT}/cuplayer-admin"
      [[ -d node_modules ]] || die "缺少 node_modules，先执行: pnpm i"
      exec pnpm dev
      ;;
    front)
      write_front_env "${force_env}"
      cd "${LOCAL_DEV_SOURCE_ROOT}/kingsway-front"
      [[ -d node_modules ]] || die "缺少 node_modules，先执行: pnpm i"
      if [[ ! -d "${LOCAL_DEV_SOURCE_ROOT}/kingsway-video-catalog/src" ]]; then
        warn "未找到 ../kingsway-video-catalog，kingsway-front 的 nuxt.config 依赖它；请先 clone 并构建该仓库"
      fi
      exec pnpm dev
      ;;
    encoder)
      export QUEUE_CONSUMER=1
      export ENCODER_MODE=queue-worker
      export CALLBACK_BASE_URL="http://127.0.0.1:${API_LOCAL_PORT}"
      cd "${LOCAL_DEV_SOURCE_ROOT}/global-vod-encoder"
      [[ -d node_modules ]] || die "缺少 node_modules，先执行: npm ci"
      exec npm run dev
      ;;
    official)
      cd "${LOCAL_DEV_SOURCE_ROOT}/mexico-official"
      export PORT="${OFFICIAL_LOCAL_PORT}"
      exec npm run dev
      ;;
    player)
      cd "${LOCAL_DEV_SOURCE_ROOT}/kingsway-player"
      [[ -d node_modules ]] || die "缺少 node_modules，先执行: pnpm i"
      exec pnpm serve:player
      ;;
    *)
      die "未知服务: ${service}（见 --help）"
      ;;
  esac
}

main() {
  local command="${1:-check}"
  [[ $# -gt 0 ]] && shift

  local package_arg="" out_file="" force_env=0
  RUN_SERVICE=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --package-dir) package_arg="$2"; shift 2 ;;
      --out) out_file="$2"; shift 2 ;;
      --force) force_env=1; shift ;;
      -h|--help) usage; exit 0 ;;
      *)
        # run 的服务名已经作为 command 取走；其余位置参数视为服务名
        if [[ "${command}" == "run" && -z "${RUN_SERVICE:-}" ]]; then
          RUN_SERVICE="$1"; shift
        else
          die "未知参数: $1（见 --help）"
        fi
        ;;
    esac
  done

  case "${command}" in
    check|doctor)
      check_all "$(resolve_package_dir "${package_arg}")"
      ;;
    prepare)
      prepare_project_envs "$(resolve_package_dir "${package_arg}")" "${force_env}"
      ;;
    bootstrap)
      bootstrap_loaders
      ;;
    env)
      local package_dir
      package_dir="$(resolve_package_dir "${package_arg}")"
      load_local_env "${package_dir}"
      export_local_env
      if [[ -n "${out_file}" ]]; then
        write_env_file "${out_file}"
      else
        write_env_file "${LOCAL_DEV_SOURCE_ROOT}/.local-dev.env"
      fi
      print_local_env
      ;;
    run)
      [[ -n "${RUN_SERVICE:-}" ]] || die "run 需要服务名：api|worker|admin|front|encoder|official|player"
      run_service "${RUN_SERVICE}" "$(resolve_package_dir "${package_arg}")" "${force_env}"
      ;;
    license-install)
      PUBKEY_SRC="${LOCAL_DEV_SOURCE_ROOT}/private-deploy/keys/license-public.pem"
      [[ -f "${PUBKEY_SRC}" ]] || PUBKEY_SRC="${ROOT_DIR}/keys/license-public.pem"
      license_install
      ;;
    -h|--help)
      usage
      ;;
    *)
      die "未知命令: ${command}（见 --help）"
      ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
