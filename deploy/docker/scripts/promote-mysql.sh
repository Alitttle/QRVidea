#!/usr/bin/env bash
# MySQL 主从手动提升（v1：不做自动 failover）
# 用法见 docs/运维手册.md
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
NEW_PRIMARY_POD="${1:-}"
APP_MYSQL_HOST_VALUE="${2:-}"

log() { echo "[promote-mysql] $*" >&2; }
die() { echo "[promote-mysql] ERROR: $*" >&2; exit 1; }

usage() {
  cat <<'USAGE'
Usage:
  promote-mysql.sh <replica-pod-name> [new-mysql-service-or-host]

Steps performed:
  1. STOP SLAVE / SET GLOBAL read_only=0 on the chosen replica (via kubectl exec)
  2. Optionally patch deploy MYSQL_HOST (if second arg given) and roll restart
  3. Print reminder to verify connectivity

Examples:
  MYSQL_ROOT_PASSWORD=xxx ./scripts/promote-mysql.sh mysql-replica-0 mysql-primary.vod-private.svc

Env:
  VOD_NAMESPACE          default vod-private
  MYSQL_ROOT_PASSWORD    required for mysql client inside pod
USAGE
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" || -z "${NEW_PRIMARY_POD}" ]]; then
  usage
  exit 0
fi

command -v kubectl >/dev/null 2>&1 || die "kubectl not found"
MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-}"
[[ -n "${MYSQL_ROOT_PASSWORD}" ]] || die "set MYSQL_ROOT_PASSWORD"

log "Promoting pod ${NEW_PRIMARY_POD} in ns ${NS} ..."
kubectl -n "${NS}" exec "${NEW_PRIMARY_POD}" -- \
  mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "STOP SLAVE; SET GLOBAL read_only=0; SHOW MASTER STATUS\G" \
  || die "failed to promote ${NEW_PRIMARY_POD}"

if [[ -n "${APP_MYSQL_HOST_VALUE}" ]]; then
  log "Patching deployments to MYSQL_HOST=${APP_MYSQL_HOST_VALUE}"
  for dep in api worker; do
    if kubectl -n "${NS}" get deploy "${dep}" >/dev/null 2>&1; then
      kubectl -n "${NS}" set env "deploy/${dep}" "MYSQL_HOST=${APP_MYSQL_HOST_VALUE}"
    fi
  done
  log "Rolling restart api/worker ..."
  kubectl -n "${NS}" rollout restart deploy/api deploy/worker 2>/dev/null || true
fi

log "Done. Verify app connectivity and rebuild old primary as replica if needed."
log "See ${ROOT_DIR}/docs/运维手册.md section 4"
