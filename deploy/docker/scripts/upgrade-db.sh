#!/usr/bin/env bash
# 增量数据库升级：仅执行尚未应用的 migrations
# 禁止用新 dump 覆盖客户库
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DB_DIR="${ROOT_DIR}/db"
MIG_DIR="${DB_DIR}/migrations"
META_DB="${UPGRADE_META_DB:-cuplayer}"
META_TABLE="vod_schema_migrations"

log() { echo "[upgrade-db] $*" >&2; }
die() { echo "[upgrade-db] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'EOF'
用法:
  MYSQL_HOST=... MYSQL_ROOT_PASSWORD=... ./scripts/upgrade-db.sh

说明:
  - 按文件名排序执行 db/migrations/*.sql
  - 已执行记录写入 cuplayer.vod_schema_migrations
  - 目标库由各 SQL 文件内 USE / 全限定名决定；发版 SQL 应标明 polyv/cuplayer/analytics
  - 全新安装请用 init-db.sh，不要对本脚本使用 schema dump
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
# 有 root 密码时固定用 root（勿用 compose .env 里的业务用户 vod + ROOT 密码）
if [[ -n "${MYSQL_ROOT_PASSWORD:-}" ]]; then
  MYSQL_USER=root
else
  MYSQL_USER="${MYSQL_USER:-root}"
fi

mysql_cmd() {
  if [[ -n "${MYSQL_ROOT_PASSWORD:-}" ]]; then
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" -p"${MYSQL_ROOT_PASSWORD}" "$@"
  elif [[ -n "${MYSQL_PASSWORD:-}" ]]; then
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" -p"${MYSQL_PASSWORD}" "$@"
  else
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" "$@"
  fi
}

[[ -d "${MIG_DIR}" ]] || die "迁移目录不存在: ${MIG_DIR}（发版包应收录 polyv-cuplayer-node/db 增量 SQL）"

log "确保迁移元表 ${META_DB}.${META_TABLE}"
mysql_cmd -e "
  CREATE DATABASE IF NOT EXISTS \`${META_DB}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE TABLE IF NOT EXISTS \`${META_DB}\`.\`${META_TABLE}\` (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_filename (filename)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
"

shopt -s nullglob
files=("${MIG_DIR}"/*.sql)
if [[ ${#files[@]} -eq 0 ]]; then
  log "无迁移文件，退出"
  exit 0
fi

# 按文件名排序
IFS=$'\n' sorted=($(printf '%s\n' "${files[@]}" | sort)); unset IFS

for f in "${sorted[@]}"; do
  base="$(basename "${f}")"
  already="$(mysql_cmd -N -e "SELECT COUNT(*) FROM \`${META_DB}\`.\`${META_TABLE}\` WHERE filename='${base}'" 2>/dev/null || echo 0)"
  if [[ "${already}" != "0" ]]; then
    log "跳过已应用: ${base}"
    continue
  fi
  log "应用: ${base}"
  mysql_cmd < "${f}"
  mysql_cmd -e "INSERT INTO \`${META_DB}\`.\`${META_TABLE}\` (filename) VALUES ('${base}')"
done

log "完成。勿用 schema dump 覆盖客户库。"
