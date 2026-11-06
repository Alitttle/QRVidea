#!/usr/bin/env bash
# vod-private 私有化一键安装入口
# 流程：探测目标 → 验签 License → 生成凭证 → 部署中间件/应用 → 初始化 DB → 打印访问地址
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${SCRIPT_DIR}"
SCRIPTS="${ROOT_DIR}/scripts"
NS="${VOD_NAMESPACE:-vod-private}"
PUBKEY="${VOD_LICENSE_PUBKEY:-${ROOT_DIR}/keys/license-public.pem}"

log() { echo "[install] $*" >&2; }
warn() { echo "[install] WARN: $*" >&2; }
die() { echo "[install] ERROR: $*" >&2; exit 1; }

# ---------- 工具 ----------
gen_secret() {
  # 强随机：优先 openssl，其次 /dev/urandom
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 32 | tr -d '/+=' | head -c 32
    return
  fi
  LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 32
}

ensure_cred() {
  local var="$1"
  if [[ -z "${!var:-}" ]]; then
    local val
    val="$(gen_secret)"
    export "${var}=${val}"
    log "已自动生成 ${var}"
  else
    log "使用预设 ${var}"
  fi
}

# 读取 .env 中某 key 的最后一次赋值（兼容历史重复追加）
env_file_get() {
  local file="$1" key="$2"
  [[ -f "${file}" ]] || return 0
  grep -E "^${key}=" "${file}" 2>/dev/null | tail -1 | cut -d= -f2- || true
}

# 从 compose .env 复用凭证（仅当当前环境变量为空）
load_compose_env_creds() {
  local file="$1"
  [[ -f "${file}" ]] || return 0
  local key val
  for key in MYSQL_ROOT_PASSWORD MYSQL_PASSWORD REDIS_PASSWORD RUSTFS_SECRET_KEY RUSTFS_ACCESS_KEY MYSQL_HOST_PORT REDIS_HOST_PORT; do
    if [[ -z "${!key:-}" ]]; then
      val="$(env_file_get "${file}" "${key}")"
      if [[ -n "${val}" ]]; then
        export "${key}=${val}"
        log "复用 ${file} 中的 ${key}"
      fi
    fi
  done
}

# 清单模板里的 CHANGE_ME_* 不能当真实密码复用（旧版 apply 会覆盖 Secret）
is_placeholder_cred() {
  case "${1:-}" in
    CHANGE_ME*|change_me*) return 0 ;;
    *) return 1 ;;
  esac
}

# 从已有 K8s Secret 复用凭证，避免重装时 regenerate 密码与 PVC 内 MySQL 不一致
load_k8s_secret_creds() {
  command -v kubectl >/dev/null 2>&1 || return 0
  kubectl -n "${NS}" get ns "${NS}" >/dev/null 2>&1 || return 0

  local val
  if [[ -z "${MYSQL_ROOT_PASSWORD:-}" ]] \
    && kubectl -n "${NS}" get secret mysql-credentials >/dev/null 2>&1; then
    val="$(kubectl -n "${NS}" get secret mysql-credentials \
      -o jsonpath='{.data.MYSQL_ROOT_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
    if [[ -n "${val}" ]] && ! is_placeholder_cred "${val}"; then
      export MYSQL_ROOT_PASSWORD="${val}"
      log "复用 Secret mysql-credentials 中的 MYSQL_ROOT_PASSWORD"
    elif [[ -n "${val}" ]]; then
      warn "忽略 Secret 中的占位 MYSQL_ROOT_PASSWORD（CHANGE_ME_*）；将重新生成。若 PVC 已用该占位初始化，请删除 mysql-data 后重装"
    fi
    if [[ -z "${MYSQL_PASSWORD:-}" ]]; then
      val="$(kubectl -n "${NS}" get secret mysql-credentials \
        -o jsonpath='{.data.MYSQL_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      if [[ -n "${val}" ]] && ! is_placeholder_cred "${val}"; then
        export MYSQL_PASSWORD="${val}"
        log "复用 Secret mysql-credentials 中的 MYSQL_PASSWORD"
      fi
    fi
  fi

  if [[ -z "${REDIS_PASSWORD:-}" ]] \
    && kubectl -n "${NS}" get secret redis-credentials >/dev/null 2>&1; then
    val="$(kubectl -n "${NS}" get secret redis-credentials \
      -o jsonpath='{.data.REDIS_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
    if [[ -n "${val}" ]] && ! is_placeholder_cred "${val}"; then
      export REDIS_PASSWORD="${val}"
      log "复用 Secret redis-credentials 中的 REDIS_PASSWORD"
    elif [[ -n "${val}" ]]; then
      warn "忽略 Secret 中的占位 REDIS_PASSWORD（CHANGE_ME_*）；将重新生成"
    fi
  fi

  if kubectl -n "${NS}" get secret rustfs-credentials >/dev/null 2>&1; then
    if [[ -z "${RUSTFS_SECRET_KEY:-}" ]]; then
      val="$(kubectl -n "${NS}" get secret rustfs-credentials \
        -o jsonpath='{.data.RUSTFS_SECRET_KEY}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      if [[ -n "${val}" ]] && ! is_placeholder_cred "${val}"; then
        export RUSTFS_SECRET_KEY="${val}"
        log "复用 Secret rustfs-credentials 中的 RUSTFS_SECRET_KEY"
      elif [[ -n "${val}" ]]; then
        warn "忽略 Secret 中的占位 RUSTFS_SECRET_KEY（CHANGE_ME_*）；将重新生成"
      fi
    fi
    if [[ -z "${RUSTFS_ACCESS_KEY:-}" ]]; then
      val="$(kubectl -n "${NS}" get secret rustfs-credentials \
        -o jsonpath='{.data.RUSTFS_ACCESS_KEY}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      if [[ -n "${val}" ]]; then
        export RUSTFS_ACCESS_KEY="${val}"
        log "复用 Secret rustfs-credentials 中的 RUSTFS_ACCESS_KEY"
      fi
    fi
  fi
}

# 写入/覆盖中间件凭证 Secret（须在 apply 清单之后再跑一次，防止模板 CHANGE_ME 覆盖）
apply_k8s_middleware_secrets() {
  kubectl -n "${NS}" create secret generic mysql-credentials \
    --from-literal=MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD}" \
    --from-literal=MYSQL_USER="${MYSQL_USER:-vod}" \
    --from-literal=MYSQL_PASSWORD="${MYSQL_PASSWORD}" \
    --from-literal=MYSQL_DATABASE=cuplayer \
    --dry-run=client -o yaml | kubectl apply -f -

  kubectl -n "${NS}" create secret generic redis-credentials \
    --from-literal=REDIS_PASSWORD="${REDIS_PASSWORD}" \
    --dry-run=client -o yaml | kubectl apply -f -

  # nginx-vod / apps / chart 共用；Helm chart 以 existingSecret 引用它
  kubectl -n "${NS}" create secret generic rustfs-credentials \
    --from-literal=RUSTFS_ACCESS_KEY="${RUSTFS_ACCESS_KEY}" \
    --from-literal=RUSTFS_SECRET_KEY="${RUSTFS_SECRET_KEY}" \
    --dry-run=client -o yaml | kubectl apply -f -
}

# 写入或更新 .env 中的 key（保证每个 key 只出现一次）
upsert_env_file() {
  local file="$1" key="$2" val="$3"
  local tmp
  touch "${file}"
  tmp="$(mktemp)"
  grep -v -E "^${key}=" "${file}" > "${tmp}" || true
  printf '%s=%s\n' "${key}" "${val}" >> "${tmp}"
  mv "${tmp}" "${file}"
}

compose_mysql_volume_exists() {
  command -v docker >/dev/null 2>&1 || return 1
  docker volume inspect vod-private_mysql-data >/dev/null 2>&1
}

# 业务镜像 tag：IMAGE_TAG / RELEASE_VERSION / release-manifest.json.version
resolve_image_tag() {
  if [[ -n "${IMAGE_TAG:-}" ]]; then
    echo "${IMAGE_TAG}"
    return
  fi
  if [[ -n "${RELEASE_VERSION:-}" ]]; then
    echo "${RELEASE_VERSION}"
    return
  fi
  local manifest=""
  for cand in \
    "${ROOT_DIR}/release-manifest.json" \
    "${ROOT_DIR}/../release-manifest.json"
  do
    if [[ -f "${cand}" ]]; then
      manifest="${cand}"
      break
    fi
  done
  if [[ -n "${manifest}" ]] && command -v python3 >/dev/null 2>&1; then
    python3 -c "import json; print(json.load(open('${manifest}')).get('version','0.1.0'))" 2>/dev/null \
      && return
  fi
  echo "0.1.0"
}

# 宿主机 TCP 端口是否已有进程在听（含本机 MySQL 等）
port_listening() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"${port}" -sTCP:LISTEN >/dev/null 2>&1 && return 0
  fi
  if command -v nc >/dev/null 2>&1; then
    nc -z 127.0.0.1 "${port}" >/dev/null 2>&1 && return 0
  fi
  # 兜底：bash /dev/tcp
  (echo >/dev/tcp/127.0.0.1/"${port}") >/dev/null 2>&1 && return 0
  return 1
}

# 本机非 Docker 进程占用该端口（如 brew mysqld 绑 127.0.0.1:3306）
# 此时即使 Docker 也映射了同端口，宿主机客户端连 127.0.0.1 仍会打到本机进程
host_native_owns_port() {
  local port="$1"
  command -v lsof >/dev/null 2>&1 || return 1
  lsof -nP -iTCP:"${port}" -sTCP:LISTEN 2>/dev/null \
    | awk 'NR>1 && $1 !~ /^(com\.docke|docker|vpnkit)/ { found=1 } END { exit !found }'
}

# 该宿主机端口是否已由本安装的 compose 容器占用（可复用，不必换端口）
compose_owns_host_port() {
  local port="$1"
  command -v docker >/dev/null 2>&1 || return 1
  docker ps --format '{{.Names}} {{.Ports}}' 2>/dev/null \
    | grep -E '^vod-private-' \
    | grep -E "0\\.0\\.0\\.0:${port}->|:::${port}->|\\*:${port}->|\\[::\\]:${port}->" >/dev/null 2>&1
}

# 从候选列表选可用宿主机端口
# - 本机非 Docker 进程占用 → 跳过（避免 init-db 连错 brew MySQL）
# - 空闲，或仅由本 compose 占用 → 选用
# 用法: pick_host_port 3306 13306 13307 ...
pick_host_port() {
  local p
  [[ $# -ge 1 ]] || { echo "3306"; return 0; }
  for p in "$@"; do
    if host_native_owns_port "${p}"; then
      continue
    fi
    if ! port_listening "${p}" || compose_owns_host_port "${p}"; then
      echo "${p}"
      return 0
    fi
  done
  # 全部占用则返回最后一个候选（compose 会报错，便于发现）
  echo "${@: -1}"
}

# 解析最终宿主机端口：.env / 环境变量里已有值也要复核。
# 若 preferred 被本机非 Docker 进程占用（如 brew mysqld），强制改选，避免复用错误端口。
# 用法: resolve_host_port "${MYSQL_HOST_PORT:-}" 3306 13306 13307 ...
resolve_host_port() {
  local preferred="${1:-}"
  shift || true
  local -a fallbacks=("$@")
  if [[ -n "${preferred}" ]]; then
    if host_native_owns_port "${preferred}"; then
      log "宿主机端口 ${preferred} 被本机非 Docker 进程占用，忽略 .env 复用并改选"
      pick_host_port "${preferred}" "${fallbacks[@]}"
      return 0
    fi
    if ! port_listening "${preferred}" || compose_owns_host_port "${preferred}"; then
      echo "${preferred}"
      return 0
    fi
    log "宿主机端口 ${preferred} 不可用，改选"
    pick_host_port "${preferred}" "${fallbacks[@]}"
    return 0
  fi
  if [[ "${#fallbacks[@]}" -gt 0 ]]; then
    pick_host_port "${fallbacks[@]}"
  else
    echo "3306"
  fi
}

# 清除 Deployment 上由「kubectl set env」留下的字面量，避免与 YAML valueFrom 合并冲突
clear_deploy_valuefrom_env_conflicts() {
  local dep
  for dep in "$@"; do
    kubectl -n "${NS}" get deploy "${dep}" >/dev/null 2>&1 || continue
    kubectl -n "${NS}" set env "deploy/${dep}" \
      "RUSTFS_ACCESS_KEY-" \
      "RUSTFS_SECRET_KEY-" \
      "RUSTFS_PUBLIC_ENDPOINT-" \
      "VOD_HLS_DOMAIN-" \
      "VOD_HLS_INTERNAL_DOMAIN-" \
      "VOD_MAX_CONCURRENT_ENCODES-" \
      "VOD_ENCODER_CPU-" \
      "VOD_ENCODER_MEMORY-" \
      "MYSQL_USER-" \
      "MYSQL_PASSWORD-" \
      "REDIS_PASSWORD-" \
      >/dev/null 2>&1 || true
  done
}

# 将 manifests 中 vod-private/*:旧tag 替换为当前 IMAGE_TAG（写入临时目录）
prepare_k8s_manifests() {
  local tag="$1"
  local src_apps="${ROOT_DIR}/manifests/apps"
  local src_nginx="${ROOT_DIR}/manifests/nginx-vod"
  local tmp
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/vod-private-manifests.XXXXXX")"
  mkdir -p "${tmp}/apps" "${tmp}/nginx-vod"
  cp -a "${src_apps}/." "${tmp}/apps/"
  cp -a "${src_nginx}/." "${tmp}/nginx-vod/"
  local f
  while IFS= read -r -d '' f; do
    # macOS / GNU sed 均支持 -i.bak
    sed -i.bak -E \
      "s#(image:[[:space:]]*vod-private/[^:]+):[^[:space:]]+#\\1:${tag}#g; s#(value:[[:space:]]*vod-private/[^:]+):[^[:space:]]+#\\1:${tag}#g" \
      "${f}"
    rm -f "${f}.bak"
  done < <(find "${tmp}" -type f \( -name '*.yaml' -o -name '*.yml' \) -print0)
  echo "${tmp}"
}

verify_license_stub() {
  local lic="${LICENSE_FILE:-}"
  local sig="${LICENSE_SIG_FILE:-}"
  if [[ -z "${lic}" ]]; then
    for cand in "${ROOT_DIR}/license.json" "${ROOT_DIR}/docker-compose/license.json" "./license.json"; do
      if [[ -f "${cand}" ]]; then
        lic="${cand}"
        break
      fi
    done
  fi
  if [[ -z "${lic}" || ! -f "${lic}" ]]; then
    die "未找到 License：请将厂商签发的 license.json 放到安装目录，或设置 LICENSE_FILE=./license.json"
  fi
  sig="${sig:-${lic%.json}.sig}"
  [[ -f "${sig}" ]] || die "签名文件不存在: ${sig}（需与 license.json 配套的 license.sig）"
  [[ -f "${PUBKEY}" ]] || die "公钥不存在: ${PUBKEY}（安装包应含 keys/license-public.pem）"

  export LICENSE_FILE="${lic}"
  export LICENSE_SIG_FILE="${sig}"

  # 安装必须验签通过；不检查 maintenanceExpiresAt，无 maxNodes / 功能锁
  # 忽略环境变量 SKIP_LICENSE（已移除跳过能力）
  if [[ -n "${SKIP_LICENSE:-}" ]]; then
    warn "已忽略 SKIP_LICENSE=${SKIP_LICENSE}：安装必须提供有效 License"
  fi

  if [[ -f "${SCRIPTS}/verify-license.sh" ]]; then
    if "${SCRIPTS}/verify-license.sh" --license "${lic}" --sig "${sig}" --info; then
      log "License 验签通过（buyout；API/Worker 启动时仍会硬验签）"
      return 0
    fi
    die "License 验签失败"
  fi
  if openssl dgst -sha256 -verify "${PUBKEY}" -signature "${sig}" "${lic}" 2>/dev/null; then
    # 无 verify-license.sh 时仅 openssl；type=buyout 由运行时再校验
    log "License 签名通过（API/Worker 启动时仍会硬验签并检查 type=buyout）"
    return 0
  fi
  die "License 验签失败"
}

# K3s 的 kubectl 常是 k3s 包装器，可不依赖 KUBECONFIG；helm 不行，会落到 localhost:8080。
ensure_k3s_kubeconfig() {
  local kc="/etc/rancher/k3s/k3s.yaml"
  [[ -f "${kc}" ]] || return 0
  export KUBECONFIG="${KUBECONFIG:-${kc}}"
  # 普通用户可读（helm / 非 root kubectl）
  if [[ ! -r "${kc}" ]]; then
    sudo chmod 644 "${kc}" 2>/dev/null || true
  fi
}

install_k3s_if_needed() {
  if command -v kubectl >/dev/null 2>&1 && kubectl cluster-info >/dev/null 2>&1; then
    log "已有可用 K8s 集群"
    ensure_k3s_kubeconfig
    return 0
  fi
  if command -v k3s >/dev/null 2>&1 || [[ -x /usr/local/bin/k3s ]]; then
    log "k3s 已安装"
    ensure_k3s_kubeconfig
    export KUBECONFIG="${KUBECONFIG:-/etc/rancher/k3s/k3s.yaml}"
    return 0
  fi
  [[ "$(uname -s)" == "Linux" ]] || die "非 Linux 且无 K8s，请使用 Compose 或提供集群"
  log "安装 k3s（server）..."
  curl -sfL https://get.k3s.io | sh -
  export KUBECONFIG=/etc/rancher/k3s/k3s.yaml
  ensure_k3s_kubeconfig
  sleep 5
  kubectl get nodes || die "k3s 安装后无法访问集群"
}

apply_k8s_stack() {
  local infra="${VOD_INFRA_MODE}"
  local rustfs_mode="${RUSTFS_MODE:-standalone}"
  local rustfs_ver="${RUSTFS_VERSION:-1.0.1}"
  local image_tag
  image_tag="$(resolve_image_tag)"
  export IMAGE_TAG="${image_tag}"
  log "业务镜像 IMAGE_TAG=${image_tag}"

  log "应用 namespace / ConfigMap"
  kubectl apply -f "${ROOT_DIR}/manifests/common/namespace.yaml"

  # 离线镜像：优先全节点自动导入（HTTP DaemonSet / kubectl cp 回退）
  if [[ -f "${SCRIPTS}/load-images-k8s.sh" ]]; then
    log "加载本地镜像包到所有可调度节点（load-images-k8s）"
    if ! bash "${SCRIPTS}/load-images-k8s.sh"; then
      die "业务镜像未能导入集群节点。请检查特权/网络后重试，或设置 VOD_IMAGE_SERVE_IP=<节点可达IP>。紧急跳过（不推荐）: VOD_SKIP_NODE_IMAGE_IMPORT=1 ./install.sh"
    fi
  elif [[ -f "${SCRIPTS}/load-images.sh" ]]; then
    log "加载本地镜像包（本机 load-images）"
    bash "${SCRIPTS}/load-images.sh" || die "本机镜像导入失败"
  fi

  # 凭证：先复用已有 Secret（PVC 内 MySQL 密码不会随重装改变），再生成缺失项
  load_k8s_secret_creds
  ensure_cred MYSQL_ROOT_PASSWORD
  ensure_cred MYSQL_PASSWORD
  ensure_cred REDIS_PASSWORD
  ensure_cred RUSTFS_SECRET_KEY
  RUSTFS_ACCESS_KEY="${RUSTFS_ACCESS_KEY:-rustfsadmin}"

  # 先于工作负载写入真实密码；清单中的 *.yaml.example 不会被 kubectl apply
  apply_k8s_middleware_secrets

  if [[ -f "${LICENSE_FILE:-}" ]]; then
    kubectl -n "${NS}" create secret generic vod-license \
      --from-file=license.json="${LICENSE_FILE}" \
      ${LICENSE_SIG_FILE:+--from-file=license.sig="${LICENSE_SIG_FILE}"} \
      --dry-run=client -o yaml | kubectl apply -f - || true
  fi

  if [[ "${infra}" == "cluster" ]]; then
    log "部署 MySQL cluster + Redis Sentinel"
    kubectl apply -f "${ROOT_DIR}/manifests/mysql/cluster/"
    kubectl apply -f "${ROOT_DIR}/manifests/redis/cluster/"
  else
    log "部署 MySQL / Redis standalone"
    kubectl apply -f "${ROOT_DIR}/manifests/mysql/standalone/"
    kubectl apply -f "${ROOT_DIR}/manifests/redis/standalone/"
  fi
  # 再写一次：防止目录里误留的 secret.yaml 把 CHANGE_ME_* 盖回去
  apply_k8s_middleware_secrets

  # RustFS：standalone/distributed 均走 charts/rustfs（需要 helm）
  log "部署 RustFS mode=${rustfs_mode} version=${rustfs_ver}"
  local values_topo="${ROOT_DIR}/manifests/rustfs/${rustfs_mode}/values.yaml"
  local values_ver="${ROOT_DIR}/manifests/rustfs/versions/${rustfs_ver}.yaml"
  [[ -d "${ROOT_DIR}/charts/rustfs" ]] \
    || die "缺少 charts/rustfs，无法部署 RustFS（安装包不完整）"
  [[ -f "${values_topo}" ]] || die "缺少 topology values: ${values_topo}"
  [[ -f "${values_ver}" ]] || die "缺少版本 values: ${values_ver}（P2：仅支持已验证版本）"
  # helm 必须有 kubeconfig；K3s 场景下 kubectl 可用不代表 helm 可用
  ensure_k3s_kubeconfig
  # shellcheck disable=SC1091
  source "${SCRIPTS}/ensure-helm.sh"
  ensure_helm

  # P2：钉死版本，无回退链；升级需新增 versions/<ver>.yaml 并重新验证
  log "helm install RustFS ${rustfs_ver}..."
  if helm upgrade --install rustfs "${ROOT_DIR}/charts/rustfs" \
    -n "${NS}" \
    -f "${values_topo}" \
    -f "${values_ver}" \
    --set secret.rustfs.access_key="${RUSTFS_ACCESS_KEY}" \
    --set secret.rustfs.secret_key="${RUSTFS_SECRET_KEY}" \
    --set secret.existingSecret=rustfs-credentials \
    --set mcImage.repository=vod-private/s3mc \
    --set mcImage.tag="${image_tag}" \
    --wait --timeout 3m; then
    RUSTFS_VERSION="${rustfs_ver}"
  else
    die "RustFS helm 部署失败（version=${rustfs_ver}）。请检查 charts/rustfs、StorageClass 与节点资源后重试。"
  fi

  # 先写 ConfigMap（合并 patch，避免重装冲掉 domain 等键）
  # shellcheck disable=SC1091
  source "${SCRIPTS}/merge-configmap.sh"
  merge_configmap_literals "${NS}" vod-private-config \
    "deployMode=private" \
    "infraMode=${infra}" \
    "rustfs.version=${RUSTFS_VERSION}" \
    "rustfs.mode=${rustfs_mode}" \
    "apiHost=http://127.0.0.1:30015" \
    "frontEndUrl=http://127.0.0.1:30112" \
    "watchDomain=http://127.0.0.1:30112" \
    "adminDomain=http://127.0.0.1:30081" \
    "officialDomain=http://127.0.0.1:30082" \
    "playerScriptUrl=http://127.0.0.1:30088/vod-player.min.js" \
    "vodHlsDomain=http://127.0.0.1:30090" \
    "vodHlsInternalDomain=http://nginx-vod:8080" \
    "rustfsPublicEndpoint=http://127.0.0.1:30900" \
    "materialCdnBase=${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}/vod-material" \
    "rustfsInternalEndpoint=http://rustfs.vod-private.svc:9000" \
    "encoder.maxConcurrentJobs=${ENCODER_MAX_CONCURRENT_JOBS:-1}" \
    "encoder.cpuRequest=${ENCODER_CPU_REQUEST:-1000m}" \
    "encoder.memoryRequest=${ENCODER_MEMORY_REQUEST:-2048Mi}"

  log "部署 nginx-vod / apps / 对外暴露（IMAGE_TAG=${image_tag}，VOD_EXPOSE_MODE=${VOD_EXPOSE_MODE:-nodeport}）"
  # 禁止 cordon eklet（共享集群会影响其它业务）；弹性节点仅在副本计数/镜像导入时排除

  local manifest_tmp
  manifest_tmp="$(prepare_k8s_manifests "${image_tag}")"
  kubectl apply -f "${manifest_tmp}/nginx-vod/"
  # 上次安装若用 kubectl set env 写过字面量 value，再 apply valueFrom 会报：
  #   env[].valueFrom: may not be specified when `value` is not empty
  clear_deploy_valuefrom_env_conflicts api worker
  if ! kubectl apply -f "${manifest_tmp}/apps/"; then
    warn "apps apply 失败，清除冲突 env 后重试一次"
    clear_deploy_valuefrom_env_conflicts api worker
    kubectl apply -f "${manifest_tmp}/apps/"
  fi
  # shellcheck disable=SC1091
  source "${SCRIPTS}/apply-expose-services.sh"
  apply_expose_services_k8s || warn "对外暴露 Service 未完全就绪（可稍后重跑 scripts/apply-expose-services.sh）"
  rm -rf "${manifest_tmp}"

  # 无状态业务按可调度节点（已排除弹性）扩副本；worker 固定 1
  # shellcheck disable=SC1091
  source "${SCRIPTS}/scale-app-replicas.sh"
  scale_app_replicas_k8s || warn "业务副本 scale 未完全成功（可稍后重跑 scripts/scale-app-replicas.sh）"

  # 确保 RustFS bucket 私有 + nginx-vod 可读（幂等）
  if [[ -x "${SCRIPTS}/configure-nginx-vod-rustfs-auth.sh" ]]; then
    "${SCRIPTS}/configure-nginx-vod-rustfs-auth.sh" || warn "configure-nginx-vod-rustfs-auth 未完全成功（可稍后重跑）"
  fi

  # 按 INFRA_MODE 注入连接类环境变量。
  # MYSQL_USER/PASSWORD、REDIS_PASSWORD、RUSTFS_*、VOD_ENCODER_* 已在 YAML 用
  # secretKeyRef/configMapKeyRef；禁止在 apply 之后再 kubectl set env KEY-
  # （会把 valueFrom 整段删掉，导致 using password: NO / Redis NOAUTH）。
  # 字面量冲突只在 apply 前用 clear_deploy_valuefrom_env_conflicts 清理。
  local mysql_host="mysql.vod-private.svc"
  local redis_env_args=(
    "STORAGE_PROVIDER=rustfs"
    "ENCODER_K8S_NAMESPACE=${NS}"
    "VOD_ENCODER_IMAGE=${VOD_ENCODER_IMAGE:-vod-private/global-vod-encoder:${image_tag}}"
  )
  if [[ "${infra}" == "cluster" ]]; then
    mysql_host="mysql-primary.vod-private.svc"
    redis_env_args+=(
      "MYSQL_HOST=${mysql_host}"
      "MYSQL_REPLICA_HOST=mysql-replica.vod-private.svc"
      "REDIS_SENTINELS=redis-sentinel.vod-private.svc:26379"
      "REDIS_MASTER_NAME=mymaster"
    )
    # 清除可能残留的单点 REDIS_HOST，避免误用
    redis_env_args+=("REDIS_HOST-")
  else
    redis_env_args+=(
      "MYSQL_HOST=${mysql_host}"
      "REDIS_HOST=redis.vod-private.svc"
      "REDIS_PORT=6379"
      "REDIS_SENTINELS-"
      "MYSQL_REPLICA_HOST-"
    )
  fi
  for dep in api worker; do
    if kubectl -n "${NS}" get deploy "${dep}" >/dev/null 2>&1; then
      kubectl -n "${NS}" set env "deploy/${dep}" "${redis_env_args[@]}"
    fi
  done

  # 等待 MySQL Ready 后自动 init-db
  wait_and_init_db_k8s

  # cluster：主从复制 + Sentinel auth
  if [[ "${infra}" == "cluster" ]]; then
    log "配置 MySQL 主从复制..."
    if [[ -x "${SCRIPTS}/configure-mysql-replication.sh" ]]; then
      MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD}" \
        "${SCRIPTS}/configure-mysql-replication.sh" || warn "MySQL 复制配置未完全成功（可稍后重跑）"
    fi
    log "配置 Redis Sentinel auth..."
    if [[ -x "${SCRIPTS}/configure-redis-sentinel.sh" ]]; then
      REDIS_PASSWORD="${REDIS_PASSWORD}" \
        "${SCRIPTS}/configure-redis-sentinel.sh" || warn "Sentinel auth 未完全成功（可稍后重跑）"
    fi
  fi
}

wait_and_init_db_k8s() {
  local timeout="${MYSQL_READY_TIMEOUT:-300}"
  local elapsed=0
  local label="app=mysql"
  log "等待 MySQL Pod Ready（timeout=${timeout}s）..."
  while [[ "${elapsed}" -lt "${timeout}" ]]; do
    if kubectl -n "${NS}" get pods -l "${label}" -o jsonpath='{.items[0].status.containerStatuses[0].ready}' 2>/dev/null | grep -q true; then
      log "MySQL Pod Ready"
      break
    fi
    # cluster 模式可能用不同 label
    if kubectl -n "${NS}" wait --for=condition=ready pod -l app.kubernetes.io/name=mysql --timeout=5s 2>/dev/null; then
      log "MySQL Pod Ready (app.kubernetes.io/name=mysql)"
      break
    fi
    sleep 5
    elapsed=$((elapsed + 5))
  done
  if [[ "${elapsed}" -ge "${timeout}" ]]; then
    warn "等待 MySQL Ready 超时；请稍后手工执行 init-db"
    return 0
  fi

  if [[ "${SKIP_INIT_DB:-0}" == "1" ]]; then
    warn "SKIP_INIT_DB=1，跳过自动初始化"
    return 0
  fi

  log "通过 Job 在集群内执行 init-db（或本机 port-forward）"
  # 优先：本机有 mysql 客户端则 port-forward
  if command -v mysql >/dev/null 2>&1; then
    local pf_pid=""
    kubectl -n "${NS}" port-forward svc/mysql 13306:3306 >/dev/null 2>&1 &
    pf_pid=$!
    sleep 2
    # 连库账号必须是 root；应用账号另用 MYSQL_APP_USER（默认 vod）。
    # 禁止 MYSQL_APP_USER="${MYSQL_USER}"：此处 MYSQL_USER 已被设为 root，
    # 会误把 root@% 改成业务密码，随后 import 认证失败。
    export MYSQL_HOST=127.0.0.1 MYSQL_PORT=13306
    export MYSQL_USER=root
    export MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD}"
    export MYSQL_PASSWORD="${MYSQL_PASSWORD:-}"
    export MYSQL_APP_USER="${MYSQL_APP_USER:-vod}"
    if "${SCRIPTS}/init-db.sh"; then
      log "init-db 完成"
    else
      kill "${pf_pid}" 2>/dev/null || true
      wait "${pf_pid}" 2>/dev/null || true
      die "init-db 失败。请核对 Secret mysql-credentials 与 PVC mysql-data；自测可删 sts/pvc/secret 后重装。勿把「安装完成」当作 DB 已就绪。"
    fi
    kill "${pf_pid}" 2>/dev/null || true
    wait "${pf_pid}" 2>/dev/null || true
    return 0
  fi

  # 回退：临时 Pod + kubectl cp（schema 过大无法塞进 ConfigMap 1Mi）
  if [[ -d "${ROOT_DIR}/db" ]] && command -v kubectl >/dev/null 2>&1; then
    log "通过临时 Pod 导入 schema（kubectl cp）"
    local pod="vod-init-db-$$"
    kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
    local app_user="${MYSQL_APP_USER:-vod}"
    local app_pw="${MYSQL_PASSWORD:-}"
    # 密码仅进 Pod env，勿 echo；完整走 init-db.sh（含三库 GRANT）
    if kubectl -n "${NS}" run "${pod}" --image=mysql:8.0 --restart=Never \
      --overrides="$(printf '{"spec":{"containers":[{"name":"%s","image":"mysql:8.0","command":["sleep","3600"],"env":[{"name":"MYSQL_HOST","value":"mysql.vod-private.svc"},{"name":"MYSQL_PORT","value":"3306"},{"name":"MYSQL_USER","value":"root"},{"name":"MYSQL_ROOT_PASSWORD","value":"%s"},{"name":"MYSQL_PASSWORD","value":"%s"},{"name":"MYSQL_APP_USER","value":"%s"}]}]}}' "${pod}" "${MYSQL_ROOT_PASSWORD}" "${app_pw}" "${app_user}")" \
      >/dev/null 2>&1; then
      kubectl -n "${NS}" wait --for=condition=Ready "pod/${pod}" --timeout=120s >/dev/null 2>&1 || true
      kubectl -n "${NS}" cp "${ROOT_DIR}/db" "${pod}:/db" >/dev/null 2>&1 || true
      kubectl -n "${NS}" cp "${SCRIPTS}/init-db.sh" "${pod}:/init-db.sh" >/dev/null 2>&1 || true
      if kubectl -n "${NS}" exec "${pod}" -- bash /init-db.sh; then
        log "集群内 init-db（临时 Pod）完成"
        kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
        return 0
      fi
      warn "临时 Pod init-db 失败: kubectl -n ${NS} logs ${pod}"
      kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
    fi
  fi

  warn "自动 init-db 未成功；请在 MySQL Ready 后执行:"
  warn "  kubectl -n ${NS} port-forward svc/mysql 3306:3306 &"
  warn "  MYSQL_HOST=127.0.0.1 MYSQL_ROOT_PASSWORD=... ${SCRIPTS}/init-db.sh"
}

apply_compose_stack() {
  local compose_dir="${ROOT_DIR}/docker-compose"
  local image_tag
  image_tag="$(resolve_image_tag)"
  export IMAGE_TAG="${image_tag}"
  log "业务镜像 IMAGE_TAG=${image_tag}"

  if [[ ! -f "${compose_dir}/.env" ]]; then
    cp "${compose_dir}/.env.template" "${compose_dir}/.env"
  fi
  # 先复用已有 .env，避免重复安装生成新密码却连旧数据卷
  load_compose_env_creds "${compose_dir}/.env"

  local had_root_pw=0
  [[ -n "${MYSQL_ROOT_PASSWORD:-}" ]] && had_root_pw=1

  # 有 MySQL 卷但没有任何可用 root 密码：默认重置卷（自测/重装）；生产可 VOD_KEEP_VOLUMES=1
  if [[ "${had_root_pw}" -eq 0 ]] && compose_mysql_volume_exists; then
    if [[ "${VOD_KEEP_VOLUMES:-0}" == "1" ]]; then
      die "检测到数据卷 vod-private_mysql-data，但无 MYSQL_ROOT_PASSWORD。请导出首次安装密码，或去掉 VOD_KEEP_VOLUMES 后重装以重置数据卷。"
    fi
    warn "检测到已有 MySQL 数据卷且无可用密码 → 执行 docker compose down -v 后重装（可用 VOD_KEEP_VOLUMES=1 禁止）"
    (cd "${compose_dir}" && docker compose down -v) || true
  fi

  ensure_cred MYSQL_ROOT_PASSWORD
  ensure_cred MYSQL_PASSWORD
  ensure_cred REDIS_PASSWORD
  ensure_cred RUSTFS_SECRET_KEY
  RUSTFS_ACCESS_KEY="${RUSTFS_ACCESS_KEY:-rustfsadmin}"

  # 宿主机端口：即使 .env 复用了旧值，若被 brew MySQL 等占用仍强制改选
  MYSQL_HOST_PORT="$(resolve_host_port "${MYSQL_HOST_PORT:-}" 3306 13306 13307 13308 23306)"
  REDIS_HOST_PORT="$(resolve_host_port "${REDIS_HOST_PORT:-}" 6379 16379 16380 16381)"
  if [[ "${MYSQL_HOST_PORT}" != "3306" ]]; then
    log "宿主机 MySQL 端口 ${MYSQL_HOST_PORT}（3306 已被占用或不可用）"
  else
    log "宿主机 MySQL 端口 ${MYSQL_HOST_PORT}"
  fi
  if [[ "${REDIS_HOST_PORT}" != "6379" ]]; then
    log "宿主机 Redis 端口 ${REDIS_HOST_PORT}（6379 已被占用或不可用）"
  fi
  export MYSQL_HOST_PORT REDIS_HOST_PORT

  # 离线镜像
  if [[ -x "${SCRIPTS}/load-images.sh" || -f "${SCRIPTS}/load-images.sh" ]]; then
    log "加载本地镜像包（若存在）"
    bash "${SCRIPTS}/load-images.sh" || warn "load-images 未完全成功，继续安装"
  fi

  # 幂等写入 .env（每 key 仅一行），避免重复追加导致密码漂移
  upsert_env_file "${compose_dir}/.env" MYSQL_ROOT_PASSWORD "${MYSQL_ROOT_PASSWORD}"
  upsert_env_file "${compose_dir}/.env" MYSQL_PASSWORD "${MYSQL_PASSWORD}"
  upsert_env_file "${compose_dir}/.env" REDIS_PASSWORD "${REDIS_PASSWORD}"
  upsert_env_file "${compose_dir}/.env" RUSTFS_ACCESS_KEY "${RUSTFS_ACCESS_KEY}"
  upsert_env_file "${compose_dir}/.env" RUSTFS_SECRET_KEY "${RUSTFS_SECRET_KEY}"
  upsert_env_file "${compose_dir}/.env" VOD_DEPLOY_TARGET compose
  upsert_env_file "${compose_dir}/.env" DEPLOY_MODE private
  upsert_env_file "${compose_dir}/.env" IMAGE_TAG "${image_tag}"
  upsert_env_file "${compose_dir}/.env" MYSQL_HOST_PORT "${MYSQL_HOST_PORT}"
  upsert_env_file "${compose_dir}/.env" REDIS_HOST_PORT "${REDIS_HOST_PORT}"
  upsert_env_file "${compose_dir}/.env" VOD_MAX_CONCURRENT_ENCODES "${ENCODER_MAX_CONCURRENT_JOBS:-1}"
  upsert_env_file "${compose_dir}/.env" VOD_ENCODER_CPU "${ENCODER_CPU_REQUEST:-1000m}"
  upsert_env_file "${compose_dir}/.env" VOD_ENCODER_MEMORY "${ENCODER_MEMORY_REQUEST:-2048Mi}"
  upsert_env_file "${compose_dir}/.env" ENCODER_MAX_CONCURRENT_JOBS "${ENCODER_MAX_CONCURRENT_JOBS:-1}"
  upsert_env_file "${compose_dir}/.env" STORAGE_PROVIDER rustfs
  {
    echo "MYSQL_ROOT_PASSWORD=${MYSQL_ROOT_PASSWORD}"
    echo "MYSQL_PASSWORD=${MYSQL_PASSWORD}"
    echo "REDIS_PASSWORD=${REDIS_PASSWORD}"
    echo "RUSTFS_ACCESS_KEY=${RUSTFS_ACCESS_KEY}"
    echo "RUSTFS_SECRET_KEY=${RUSTFS_SECRET_KEY}"
    echo "IMAGE_TAG=${image_tag}"
    echo "MYSQL_HOST_PORT=${MYSQL_HOST_PORT}"
    echo "REDIS_HOST_PORT=${REDIS_HOST_PORT}"
  } > "${compose_dir}/.env.generated"

  log "docker compose up -d"
  (cd "${compose_dir}" && IMAGE_TAG="${image_tag}" MYSQL_HOST_PORT="${MYSQL_HOST_PORT}" REDIS_HOST_PORT="${REDIS_HOST_PORT}" \
    MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD}" MYSQL_PASSWORD="${MYSQL_PASSWORD}" \
    REDIS_PASSWORD="${REDIS_PASSWORD}" RUSTFS_ACCESS_KEY="${RUSTFS_ACCESS_KEY}" RUSTFS_SECRET_KEY="${RUSTFS_SECRET_KEY}" \
    docker compose up -d)

  if [[ -x "${SCRIPTS}/configure-nginx-vod-rustfs-auth.sh" ]]; then
    RUSTFS_PUBLIC_ENDPOINT="${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}" \
      "${SCRIPTS}/configure-nginx-vod-rustfs-auth.sh" || warn "configure-nginx-vod-rustfs-auth 未完全成功"
  fi

  log "初始化数据库（宿主机端口 ${MYSQL_HOST_PORT}）"
  export MYSQL_HOST=127.0.0.1 MYSQL_PORT="${MYSQL_HOST_PORT}" MYSQL_USER=root
  "${SCRIPTS}/init-db.sh" || warn "init-db 未完全成功（可能缺 schema dump），可稍后重跑"
}

print_access() {
  # shellcheck disable=SC1091
  source "${SCRIPTS}/print-access.sh"
  print_vod_access "vod-private 安装完成"
  cat <<EOF
  请打开管理后台注册页创建账号（无需 SMTP 验证码）。
  配置域名（可选）: ./scripts/configure-domain.sh --domain <你的域名>
  更新 License:     ./scripts/update-license.sh --license ./license.json --sig ./license.sig
  多机加入:         ./scripts/join-node.sh --server https://<master>:6443 --token <token>
EOF
}

# ---------- main ----------
main() {
  log "vod-private installer  root=${ROOT_DIR}"

  # shellcheck disable=SC1091
  source "${SCRIPTS}/detect-deploy-target.sh"
  log() { echo "[install] $*" >&2; }
  warn() { echo "[install] WARN: $*" >&2; }
  log "部署目标: ${VOD_DEPLOY_TARGET}"

  verify_license_stub

  # shellcheck disable=SC1091
  source "${SCRIPTS}/detect-infra-mode.sh"
  log() { echo "[install] $*" >&2; }
  warn() { echo "[install] WARN: $*" >&2; }
  log "中间件模式: ${VOD_INFRA_MODE} (RustFS topology=${RUSTFS_MODE})"

  # shellcheck disable=SC1091
  source "${SCRIPTS}/detect-rustfs-version.sh"
  log() { echo "[install] $*" >&2; }
  warn() { echo "[install] WARN: $*" >&2; }
  log "RustFS 版本: ${RUSTFS_VERSION:-1.0.1}（P2：钉死，无回退链）"

  # shellcheck disable=SC1091
  source "${SCRIPTS}/detect-encoder-resources.sh"
  log() { echo "[install] $*" >&2; }
  warn() { echo "[install] WARN: $*" >&2; }
  log "编码并发: ${ENCODER_MAX_CONCURRENT_JOBS}"

  if [[ "${VOD_DEPLOY_TARGET}" == "compose" ]]; then
    command -v docker >/dev/null 2>&1 || die "需要 Docker"
    apply_compose_stack
  else
    install_k3s_if_needed
    apply_k8s_stack
  fi

  print_access
}

main "$@"
