#!/usr/bin/env bash
# MySQL 主从：创建复制用户并在 replica 上 CHANGE REPLICATION SOURCE / START REPLICA
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
PRIMARY_SVC="${MYSQL_PRIMARY_SVC:-mysql-primary.${NS}.svc}"
REPLICA_LABEL="${MYSQL_REPLICA_LABEL:-app=mysql,role=replica}"

log() { echo "[configure-mysql-replication] $*" >&2; }
warn() { echo "[configure-mysql-replication] WARN: $*" >&2; }
die() { echo "[configure-mysql-replication] ERROR: $*" >&2; exit 1; }

command -v kubectl >/dev/null 2>&1 || die "kubectl required"

MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-}"
if [[ -z "${MYSQL_ROOT_PASSWORD}" ]]; then
  MYSQL_ROOT_PASSWORD="$(kubectl -n "${NS}" get secret mysql-credentials \
    -o jsonpath='{.data.MYSQL_ROOT_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
fi
[[ -n "${MYSQL_ROOT_PASSWORD}" ]] || die "set MYSQL_ROOT_PASSWORD or create secret mysql-credentials"

REPL_PASS="${MYSQL_REPLICATION_PASSWORD:-}"
if [[ -z "${REPL_PASS}" ]]; then
  REPL_PASS="$(kubectl -n "${NS}" get secret mysql-credentials \
    -o jsonpath='{.data.MYSQL_REPLICATION_PASSWORD}' 2>/dev/null | base64 -d 2>/dev/null || true)"
fi
[[ -n "${REPL_PASS}" ]] || REPL_PASS="$(openssl rand -base64 24 | tr -d '/+=' | head -c 24)"

PRIMARY_POD="$(kubectl -n "${NS}" get pods -l app=mysql,role=primary -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)"
[[ -n "${PRIMARY_POD}" ]] || die "找不到 primary Pod（label app=mysql,role=primary）"

log "在 primary ${PRIMARY_POD} 创建复制用户 repl"
kubectl -n "${NS}" exec "${PRIMARY_POD}" -- \
  mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "
    CREATE USER IF NOT EXISTS 'repl'@'%' IDENTIFIED BY '${REPL_PASS}';
    GRANT REPLICATION SLAVE ON *.* TO 'repl'@'%';
    FLUSH PRIVILEGES;
  " || die "创建 repl 用户失败"

# 回写 Secret（幂等）
kubectl -n "${NS}" patch secret mysql-credentials --type merge -p \
  "{\"stringData\":{\"MYSQL_REPLICATION_PASSWORD\":\"${REPL_PASS}\"}}" 2>/dev/null \
  || kubectl -n "${NS}" create secret generic mysql-credentials \
    --from-literal=MYSQL_REPLICATION_PASSWORD="${REPL_PASS}" \
    --dry-run=client -o yaml | kubectl apply -f - || true

REPLICA_PODS="$(kubectl -n "${NS}" get pods -l "${REPLICA_LABEL}" -o jsonpath='{.items[*].metadata.name}' 2>/dev/null || true)"
[[ -n "${REPLICA_PODS}" ]] || die "找不到 replica Pod"

for pod in ${REPLICA_PODS}; do
  log "配置 replica ${pod} → ${PRIMARY_SVC}"
  kubectl -n "${NS}" exec "${pod}" -- \
    mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "
      STOP REPLICA;
      CHANGE REPLICATION SOURCE TO
        SOURCE_HOST='${PRIMARY_SVC}',
        SOURCE_PORT=3306,
        SOURCE_USER='repl',
        SOURCE_PASSWORD='${REPL_PASS}',
        SOURCE_AUTO_POSITION=1;
      START REPLICA;
      SHOW REPLICA STATUS\G
    " || warn "replica ${pod} 配置失败（可稍后重跑本脚本）"
done

log "完成。检查: kubectl -n ${NS} exec <replica> -- mysql -uroot -p... -e 'SHOW REPLICA STATUS\\G'"
