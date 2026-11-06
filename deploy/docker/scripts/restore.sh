#!/usr/bin/env bash
# 从 backup.sh 产物恢复 MySQL + RustFS
# 警告：会覆盖目标库与对象；生产请先演练
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"

log() { echo "[restore] $*" >&2; }
warn() { echo "[restore] WARN: $*" >&2; }
die() { echo "[restore] ERROR: $*" >&2; exit 1; }

BACKUP_DIR=""
YES=0
SKIP_RUSTFS=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/restore.sh --from ./backups/20260710T120000Z --yes
  ./scripts/restore.sh --from ./backups/... --yes --skip-rustfs

说明:
  - 从 *.sql.gz 恢复 polyv / cuplayer / polyv_analytics
  - 从 rustfs/<bucket>/ mc mirror 回对象存储
  - 禁止用「新版本 schema dump」覆盖客户库来「升级」——升级请用 upgrade-db.sh
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) BACKUP_DIR="$2"; shift 2 ;;
    --yes|-y) YES=1; shift ;;
    --skip-rustfs) SKIP_RUSTFS=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

[[ -n "${BACKUP_DIR}" && -d "${BACKUP_DIR}" ]] || die "需要 --from <backup-dir>"
[[ "${YES}" -eq 1 ]] || die "恢复会覆盖数据，请加 --yes 确认"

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

if command -v kubectl >/dev/null 2>&1 && kubectl get ns "${NS}" >/dev/null 2>&1; then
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

mysql_cmd() {
  local pass="${MYSQL_ROOT_PASSWORD:-${MYSQL_PASSWORD:-}}"
  if [[ -n "${pass}" ]]; then
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" -p"${pass}" "$@"
  else
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" "$@"
  fi
}

restore_db() {
  local db="$1"
  local file="${BACKUP_DIR}/${db}.sql.gz"
  if [[ ! -f "${file}" ]]; then
    log "跳过 ${db}：无 ${file}"
    return 0
  fi
  log "恢复 ${db} ← ${file}"
  mysql_cmd -e "CREATE DATABASE IF NOT EXISTS \`${db}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
  gunzip -c "${file}" | mysql_cmd
}

restore_db polyv
restore_db cuplayer
restore_db polyv_analytics

restore_rustfs() {
  [[ "${SKIP_RUSTFS}" -eq 1 ]] && { log "跳过 RustFS（--skip-rustfs）"; return 0; }
  [[ -d "${BACKUP_DIR}/rustfs" ]] || { log "无 rustfs/ 目录，跳过对象恢复"; return 0; }
  command -v mc >/dev/null 2>&1 || { warn "未安装 mc（桶备份/恢复客户端），跳过 RustFS 恢复；可使用安装包内镜像 vod-private/s3mc"; return 0; }

  local endpoint="${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}"
  local access="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
  local secret="${RUSTFS_SECRET_KEY:-}"
  if [[ -z "${secret}" ]]; then
    warn "无 RUSTFS_SECRET_KEY，跳过 RustFS 恢复"
    return 0
  fi

  local alias="vodrestore$$"
  mc alias set "${alias}" "${endpoint}" "${access}" "${secret}" >/dev/null
  local b
  for b in vod-upload vod-mp4 vod-material; do
    local src="${BACKUP_DIR}/rustfs/${b}"
    [[ -d "${src}" ]] || continue
    log "mc mirror ${src} → ${alias}/${b}"
    mc mb -p "${alias}/${b}" >/dev/null 2>&1 || true
    mc mirror --overwrite "${src}" "${alias}/${b}" || warn "mirror ${b} 失败"
  done
  mc alias remove "${alias}" >/dev/null 2>&1 || true
}

restore_rustfs

log "完成。请核对应用版本与 License，必要时滚动重启 api/worker"
