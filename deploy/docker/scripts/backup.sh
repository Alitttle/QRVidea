#!/usr/bin/env bash
# 备份：MySQL mysqldump + RustFS mc mirror
# 自动探测 Compose vs K8s
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
OUT_DIR="${BACKUP_OUT_DIR:-${ROOT_DIR}/backups/$(date -u +%Y%m%dT%H%M%SZ)}"
SKIP_RUSTFS=0

log() { echo "[backup] $*" >&2; }
warn() { echo "[backup] WARN: $*" >&2; }
die() { echo "[backup] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  ./scripts/backup.sh [--out-dir ./backups/manual] [--skip-rustfs]

说明:
  - 导出 polyv / cuplayer / polyv_analytics（mysqldump → *.sql.gz）
  - RustFS：mc mirror 桶到 backup/rustfs/<bucket>/
  - 记录 release-manifest.json 版本与部署目标
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    --skip-rustfs) SKIP_RUSTFS=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

mkdir -p "${OUT_DIR}/rustfs"
log "备份目录: ${OUT_DIR}"

detect_target() {
  if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
    echo "k8s"
    return
  fi
  if [[ -f "${ROOT_DIR}/docker-compose/docker-compose.yml" ]]; then
    echo "compose"
    return
  fi
  echo "unknown"
}

TARGET="$(detect_target)"
log "部署目标: ${TARGET}"

# 加载 compose .env 凭证（若有）
if [[ -f "${ROOT_DIR}/docker-compose/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/docker-compose/.env" || true
  set +a
fi

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_USER="${MYSQL_USER:-root}"
PF_PID=""

cleanup() {
  if [[ -n "${PF_PID}" ]]; then
    kill "${PF_PID}" 2>/dev/null || true
    wait "${PF_PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT

if [[ "${TARGET}" == "k8s" ]]; then
  # 尝试从 Secret 取密码
  if [[ -z "${MYSQL_ROOT_PASSWORD:-}" ]]; then
    MYSQL_ROOT_PASSWORD="$(kubectl -n "${NS}" get secret mysql-credentials \
      -o jsonpath='{.data.MYSQL_ROOT_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
  fi
  kubectl -n "${NS}" port-forward svc/mysql 13306:3306 >/dev/null 2>&1 &
  PF_PID=$!
  sleep 2
  MYSQL_HOST=127.0.0.1
  MYSQL_PORT=13306
fi

if [[ -f "${ROOT_DIR}/release-manifest.json" ]]; then
  cp -f "${ROOT_DIR}/release-manifest.json" "${OUT_DIR}/"
fi

dump_db() {
  local db="$1"
  local file="${OUT_DIR}/${db}.sql.gz"
  if ! command -v mysqldump >/dev/null 2>&1; then
    warn "跳过 ${db}：未安装 mysqldump"
    return 0
  fi
  log "mysqldump ${db} → ${file}"
  local pass="${MYSQL_ROOT_PASSWORD:-${MYSQL_PASSWORD:-}}"
  if [[ -n "${pass}" ]]; then
    mysqldump -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" \
      -p"${pass}" \
      --single-transaction --routines --triggers --databases "${db}" | gzip -c > "${file}"
  else
    mysqldump -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" \
      --single-transaction --routines --triggers --databases "${db}" | gzip -c > "${file}"
  fi
}

dump_db polyv || warn "polyv dump 失败"
dump_db cuplayer || warn "cuplayer dump 失败"
dump_db polyv_analytics || warn "polyv_analytics dump 失败"

backup_rustfs() {
  [[ "${SKIP_RUSTFS}" -eq 1 ]] && { log "跳过 RustFS（--skip-rustfs）"; return 0; }
  if ! command -v mc >/dev/null 2>&1; then
    warn "未安装 mc（桶备份/恢复客户端），跳过对象备份。可使用安装包内镜像 vod-private/s3mc"
    return 0
  fi

  local endpoint="${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}"
  local access="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
  local secret="${RUSTFS_SECRET_KEY:-}"
  if [[ -z "${secret}" && "${TARGET}" == "k8s" ]]; then
    # install.sh 写入 rustfs-credentials
    if kubectl -n "${NS}" get secret rustfs-credentials >/dev/null 2>&1; then
      secret="$(kubectl -n "${NS}" get secret rustfs-credentials -o jsonpath='{.data.RUSTFS_SECRET_KEY}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      local ak
      ak="$(kubectl -n "${NS}" get secret rustfs-credentials -o jsonpath='{.data.RUSTFS_ACCESS_KEY}' 2>/dev/null | base64 -d 2>/dev/null || true)"
      [[ -n "${ak}" ]] && access="${ak}"
    fi
  fi
  if [[ -z "${secret}" ]]; then
    warn "无 RUSTFS_SECRET_KEY，跳过 RustFS 备份"
    return 0
  fi

  local alias="vodbak$$"
  mc alias set "${alias}" "${endpoint}" "${access}" "${secret}" >/dev/null
  local buckets=("vod-upload" "vod-mp4" "vod-material")
  local b
  for b in "${buckets[@]}"; do
    log "mc mirror ${b} → ${OUT_DIR}/rustfs/${b}"
    mkdir -p "${OUT_DIR}/rustfs/${b}"
    mc mirror --overwrite "${alias}/${b}" "${OUT_DIR}/rustfs/${b}" || warn "mirror ${b} 失败（桶可能不存在）"
  done
  mc alias remove "${alias}" >/dev/null 2>&1 || true
}

backup_rustfs

cat > "${OUT_DIR}/MANIFEST.txt" <<EOF
backupAt=$(date -u +%Y-%m-%dT%H:%M:%SZ)
namespace=${NS}
deployTarget=${TARGET}
mysqlHost=${MYSQL_HOST}
mysqlPort=${MYSQL_PORT}
rustfsSkipped=${SKIP_RUSTFS}
EOF

log "完成。恢复: ./scripts/restore.sh --from ${OUT_DIR} --yes"
echo "${OUT_DIR}"
