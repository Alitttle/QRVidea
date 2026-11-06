#!/usr/bin/env bash
# 数据库初始化：导入三库 schema dump + seed
# 全新安装用；升级请用 upgrade-db.sh（仅增量 migrations）
# 禁止用新 dump 覆盖客户已有库
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DB_DIR="${ROOT_DIR}/db"

log() { echo "[init-db] $*" >&2; }
warn() { echo "[init-db] WARN: $*" >&2; }
die() { echo "[init-db] ERROR: $*" >&2; exit 1; }

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-}"
MYSQL_USER="${MYSQL_USER:-root}"

mysql_cmd() {
  # --connect-timeout / TCP：避免连错本机 mysqld 或 socket 时无限卡住
  local extra=(--connect-timeout=5 --protocol=TCP)
  if [[ -n "${MYSQL_ROOT_PASSWORD}" ]]; then
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" -p"${MYSQL_ROOT_PASSWORD}" "${extra[@]}" "$@"
  else
    mysql -h"${MYSQL_HOST}" -P"${MYSQL_PORT}" -u"${MYSQL_USER}" "${extra[@]}" "$@"
  fi
}

wait_mysql() {
  local i err=""
  local max="${MYSQL_WAIT_ATTEMPTS:-30}"
  log "等待 MySQL ${MYSQL_HOST}:${MYSQL_PORT}（最多 ${max} 次，每次间隔 2s）..."
  for i in $(seq 1 "${max}"); do
    err="$(mysql_cmd -e "SELECT 1" 2>&1 >/dev/null)" && {
      log "MySQL Ready"
      return 0
    }
    if echo "${err}" | grep -qi 'Access denied'; then
      warn "Access denied（第 ${i}/${max} 次）— 多半是数据卷密码与当前 MYSQL_ROOT_PASSWORD 不一致"
      warn "Compose 自测重装: cd docker-compose && docker compose down -v && cd .. && ./install.sh"
      warn "K8s 自测重装（会清空 MySQL 数据）:"
      warn "  kubectl -n ${VOD_NAMESPACE:-vod-private} delete sts mysql --cascade=foreground"
      warn "  kubectl -n ${VOD_NAMESPACE:-vod-private} delete pvc mysql-data"
      warn "  kubectl -n ${VOD_NAMESPACE:-vod-private} delete secret mysql-credentials"
      warn "  然后重新 ./install.sh"
      warn "保留数据：用首次安装的 MYSQL_ROOT_PASSWORD 再跑本脚本（或从 secret mysql-credentials 读取）"
      die "MySQL 认证失败，已中止（不再空等）"
    fi
    if [[ $((i % 5)) -eq 0 || "${i}" -eq 1 ]]; then
      log "尚未 Ready（${i}/${max}）: ${err:-connection failed}"
    fi
    sleep 2
  done
  die "等待 MySQL Ready 超时（${MYSQL_HOST}:${MYSQL_PORT}）"
}

import_if_exists() {
  local db="$1"
  local file="$2"
  if [[ ! -f "${file}" ]]; then
    log "跳过（文件不存在，发版时放入 dump）: ${file}"
    return 0
  fi
  log "导入 ${db} ← ${file}"
  mysql_cmd "${db}" < "${file}"
}

main() {
  wait_mysql

  log "确保三库存在"
  mysql_cmd -e "
    CREATE DATABASE IF NOT EXISTS polyv DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    CREATE DATABASE IF NOT EXISTS cuplayer DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    CREATE DATABASE IF NOT EXISTS polyv_analytics DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  "

  # 官方镜像默认只给应用用户授权 MYSQL_DATABASE（cuplayer）；API/Worker 还要 polyv / analytics。
  # 应用用户用 MYSQL_APP_USER（默认 vod），切勿用连库用的 MYSQL_USER=root，否则会改掉 root 密码。
  APP_DB_USER="${MYSQL_APP_USER:-vod}"
  if [[ "${APP_DB_USER}" == "root" ]]; then
    warn "MYSQL_APP_USER=root 不安全且会破坏 root 认证，已回退为 vod"
    APP_DB_USER=vod
  fi
  APP_DB_PASSWORD="${MYSQL_APP_PASSWORD:-${MYSQL_PASSWORD:-}}"
  log "确保应用用户 ${APP_DB_USER}@% 对三库有权限"
  if [[ -n "${APP_DB_PASSWORD}" ]]; then
    local app_pw_sql
    app_pw_sql="$(printf "%s" "${APP_DB_PASSWORD}" | sed "s/'/''/g")"
    mysql_cmd -e "
      CREATE USER IF NOT EXISTS '${APP_DB_USER}'@'%' IDENTIFIED BY '${app_pw_sql}';
      ALTER USER '${APP_DB_USER}'@'%' IDENTIFIED BY '${app_pw_sql}';
      GRANT ALL PRIVILEGES ON polyv.* TO '${APP_DB_USER}'@'%';
      GRANT ALL PRIVILEGES ON cuplayer.* TO '${APP_DB_USER}'@'%';
      GRANT ALL PRIVILEGES ON polyv_analytics.* TO '${APP_DB_USER}'@'%';
      FLUSH PRIVILEGES;
    " || die "为 ${APP_DB_USER} 授权失败（三库）"
  else
    mysql_cmd -e "
      GRANT ALL PRIVILEGES ON polyv.* TO '${APP_DB_USER}'@'%';
      GRANT ALL PRIVILEGES ON cuplayer.* TO '${APP_DB_USER}'@'%';
      GRANT ALL PRIVILEGES ON polyv_analytics.* TO '${APP_DB_USER}'@'%';
      FLUSH PRIVILEGES;
    " || die "GRANT 失败：用户 ${APP_DB_USER}@% 可能不存在。请设置 MYSQL_PASSWORD 后重跑 init-db.sh"
  fi

  import_if_exists polyv "${DB_DIR}/polyv-schema.sql"
  import_if_exists cuplayer "${DB_DIR}/cuplayer-schema.sql"
  import_if_exists polyv_analytics "${DB_DIR}/analytics-schema.sql"

  # 种子数据
  if [[ -f "${DB_DIR}/seed/default-package.sql" ]]; then
    log "执行 seed/default-package.sql"
    mysql_cmd < "${DB_DIR}/seed/default-package.sql" || true
  fi
  if [[ -f "${DB_DIR}/seed/super-admin.sql" ]]; then
    log "执行 seed/super-admin.sql"
    mysql_cmd < "${DB_DIR}/seed/super-admin.sql" || true
  fi

  # 执行增量 migrations。
  # schema dump 可能落后于源码（尤其从源码包重装时），不能只“标记已执行”；
  # 必须真正跑一遍，缺表/缺列才会补上。schema dump 已有的 DDL 会产生
  # duplicate table/column/key 之类错误，用 --force 继续，其余错误直接中止安装。
  log "写入 cuplayer.vod_schema_migrations 并执行增量迁移"
  mysql_cmd -e "
    CREATE TABLE IF NOT EXISTS cuplayer.vod_schema_migrations (
      id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      filename VARCHAR(255) NOT NULL,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_filename (filename)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  "
  local mig_dir="${DB_DIR}/migrations"
  if [[ -d "${mig_dir}" ]]; then
    local f base err bad rc
    shopt -s nullglob
    for f in "${mig_dir}"/*.sql; do
      base="$(basename "${f}")"
      [[ "${base}" != "__schema_dump_baseline__" ]] || continue
      log "应用迁移: ${base}"
      set +e
      err="$(mysql_cmd --force cuplayer < "${f}" 2>&1 >/dev/null)"
      rc=$?
      set -e
      [[ ${rc} -eq 0 ]] || die "迁移 ${base} 执行失败（mysql exit=${rc}）: ${err}"
      # dump 已包含的 DDL 会报这些“已存在”错误，可安全忽略；其它错误必须暴露。
      bad="$(printf '%s\n' "${err}" | grep -E '^ERROR [0-9]+' \
        | grep -vE '^ERROR (1050|1060|1061|1062|1091|1826)' || true)"
      if [[ -n "${bad}" ]]; then
        die "迁移 ${base} 失败: ${bad}"
      fi
      mysql_cmd -e "INSERT IGNORE INTO cuplayer.vod_schema_migrations (filename) VALUES ('${base}')" \
        || die "写迁移记录失败: ${base}"
    done
    shopt -u nullglob
  else
    warn "无 ${mig_dir}；只使用 schema dump 基线（源码包应收录 db/migrations）"
  fi

  log "完成。升级请使用增量 migrations，勿用 dump 覆盖。"
}

main "$@"
