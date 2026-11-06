#!/usr/bin/env bash
# 版本升级：默认先备份 → 加载镜像 → apply/compose up → upgrade-db → rollout restart
# 禁止用新 schema dump 覆盖客户库
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"

log() { echo "[upgrade] $*" >&2; }
warn() { echo "[upgrade] WARN: $*" >&2; }
die() { echo "[upgrade] ERROR: $*" >&2; exit 1; }

SKIP_DB=0
SKIP_BACKUP=0
# Q27：默认先备份；仅 --skip-backup 可跳过
DO_BACKUP=1

usage() {
  cat <<'EOF'
用法:
  ./scripts/upgrade.sh [--skip-db] [--skip-backup]

流程（Q27）:
  1. 默认执行 ./scripts/backup.sh（可用 --skip-backup 跳过，不推荐）
  2. 加载新镜像：./scripts/load-images.sh
  3. 应用 manifests / docker compose up -d
  4. 增量库升级：./scripts/upgrade-db.sh
  5. 滚动重启业务组件

注意:
  - 维护期过期不影响已安装系统继续运行；获取新版本安装包需在维护期内
  - License 续费：./scripts/update-license.sh
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-db) SKIP_DB=1; shift ;;
    --skip-backup) SKIP_BACKUP=1; DO_BACKUP=0; shift ;;
    --backup) DO_BACKUP=1; shift ;; # 兼容旧参数（现已是默认）
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

log "开始升级 root=${ROOT_DIR}"

upsert_env_file() {
  local file="$1" key="$2" val="$3"
  local tmp
  touch "${file}"
  tmp="$(mktemp)"
  grep -v -E "^${key}=" "${file}" > "${tmp}" || true
  printf '%s=%s\n' "${key}" "${val}" >> "${tmp}"
  mv "${tmp}" "${file}"
}

# 升级优先用本包 release-manifest.version（勿沿用旧 .env 的 IMAGE_TAG）
resolve_upgrade_image_tag() {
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
    local ver
    ver="$(python3 -c "import json; print(json.load(open('${manifest}')).get('version','') or '')" 2>/dev/null || true)"
    if [[ -n "${ver}" ]]; then
      echo "${ver}"
      return
    fi
  fi
  if [[ -n "${IMAGE_TAG:-}" ]]; then
    echo "${IMAGE_TAG}"
    return
  fi
  echo "0.1.0"
}

is_k8s=0
is_compose=0
if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
  is_k8s=1
elif [[ -f "${ROOT_DIR}/docker-compose/docker-compose.yml" ]]; then
  is_compose=1
fi

compose_dir="${ROOT_DIR}/docker-compose"
if [[ "${is_compose}" -eq 1 ]]; then
  if [[ ! -f "${compose_dir}/.env" ]]; then
    die "缺少 ${compose_dir}/.env。请从旧版本安装目录复制 docker-compose/.env（含数据库/RustFS 密码），再重跑 upgrade.sh"
  fi
  set -a
  # shellcheck disable=SC1091
  source "${compose_dir}/.env" || true
  set +a
fi

image_tag="$(resolve_upgrade_image_tag)"
export IMAGE_TAG="${image_tag}"
log "业务镜像 IMAGE_TAG=${image_tag}"

if [[ "${is_compose}" -eq 1 ]]; then
  upsert_env_file "${compose_dir}/.env" IMAGE_TAG "${image_tag}"
  # compose 宿主机映射端口 → mysqldump/upgrade-db 连接端口
  if [[ -z "${MYSQL_PORT:-}" && -n "${MYSQL_HOST_PORT:-}" ]]; then
    export MYSQL_PORT="${MYSQL_HOST_PORT}"
  fi
fi

if [[ "${DO_BACKUP}" -eq 1 && "${SKIP_BACKUP}" -eq 0 ]]; then
  log "升级前备份（默认开启；跳过请用 --skip-backup）..."
  "${SCRIPT_DIR}/backup.sh" || warn "备份未完全成功，继续升级"
else
  warn "已跳过升级前备份（--skip-backup）"
fi

# 加载镜像
if [[ "${is_k8s}" -eq 1 && -f "${SCRIPT_DIR}/load-images-k8s.sh" ]]; then
  log "加载镜像包到所有可调度节点..."
  bash "${SCRIPT_DIR}/load-images-k8s.sh" || warn "load-images-k8s 未完全成功"
elif [[ -f "${SCRIPT_DIR}/load-images.sh" ]]; then
  log "加载镜像包..."
  bash "${SCRIPT_DIR}/load-images.sh" || warn "load-images 未完全成功"
fi

if [[ "${is_k8s}" -eq 1 ]]; then
  log "kubectl apply manifests..."
  kubectl apply -f "${ROOT_DIR}/manifests/common/" || true
  kubectl apply -f "${ROOT_DIR}/manifests/nginx-vod/" || true
  kubectl apply -f "${ROOT_DIR}/manifests/apps/"
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/apply-expose-services.sh"
  apply_expose_services_k8s || warn "对外暴露 Service 未完全就绪"
  # apply 会把 replicas 打回清单默认值 1，按节点重新扩
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/scale-app-replicas.sh"
  scale_app_replicas_k8s || warn "业务副本 scale 未完全成功"
elif [[ "${is_compose}" -eq 1 ]]; then
  log "docker compose up -d（IMAGE_TAG=${image_tag}）..."
  (cd "${compose_dir}" && IMAGE_TAG="${image_tag}" docker compose up -d)
else
  warn "未检测到运行环境；已尝试 load-images，请手工 apply"
fi

if [[ "${SKIP_DB}" -eq 1 ]]; then
  log "跳过 DB 升级（--skip-db）"
else
  [[ -f "${SCRIPT_DIR}/upgrade-db.sh" ]] || die "缺少 upgrade-db.sh"
  log "执行 upgrade-db.sh（增量 SQL）"
  if [[ "${is_k8s}" -eq 1 ]]; then
    PF_PID=""
    kubectl -n "${NS}" port-forward svc/mysql 13306:3306 >/dev/null 2>&1 &
    PF_PID=$!
    sleep 2
    export MYSQL_HOST=127.0.0.1 MYSQL_PORT=13306 MYSQL_USER=root
    if [[ -z "${MYSQL_ROOT_PASSWORD:-}" ]]; then
      MYSQL_ROOT_PASSWORD="$(kubectl -n "${NS}" get secret mysql-credentials \
        -o jsonpath='{.data.MYSQL_ROOT_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      export MYSQL_ROOT_PASSWORD
    fi
    "${SCRIPT_DIR}/upgrade-db.sh" || die "upgrade-db 失败"
    kill "${PF_PID}" 2>/dev/null || true
    wait "${PF_PID}" 2>/dev/null || true
  else
    export MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
    export MYSQL_PORT="${MYSQL_PORT:-${MYSQL_HOST_PORT:-3306}}"
    "${SCRIPT_DIR}/upgrade-db.sh" || die "upgrade-db 失败"
  fi
fi

if [[ "${is_k8s}" -eq 1 ]]; then
  log "滚动重启业务组件"
  kubectl -n "${NS}" rollout restart deployment/api deployment/worker deployment/admin deployment/front 2>/dev/null || true
  kubectl -n "${NS}" rollout status deployment/api --timeout=180s 2>/dev/null || warn "api rollout 超时"
elif [[ "${is_compose}" -eq 1 ]]; then
  log "重启 api/worker"
  (cd "${compose_dir}" && IMAGE_TAG="${image_tag}" docker compose up -d --force-recreate api worker) || true
fi

log "升级完成。请执行验收：./scripts/e2e-acceptance.sh --smoke-only"
log "详见 docs/私有化安装手册.md"

if [[ "${is_k8s}" -eq 1 ]]; then
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/print-access.sh"
  print_vod_access "vod-private 升级完成"
fi
