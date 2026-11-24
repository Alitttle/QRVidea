#!/bin/bash
# Substitute RustFS AK/SK into nginx.conf (placeholders avoid clashing with nginx $vars).
set -euo pipefail

TEMPLATE="${NGINX_CONF_TEMPLATE:-/etc/nginx/nginx.conf.template}"
RUNTIME="${NGINX_CONF_RUNTIME:-/tmp/nginx.conf}"
MOUNTED_CONF="${NGINX_CONF_MOUNTED:-/etc/nginx/nginx.conf}"

# Prefer mounted conf (K8s ConfigMap / compose bind) when present and non-empty
SRC="${TEMPLATE}"
if [[ -f "${MOUNTED_CONF}" ]] && [[ -s "${MOUNTED_CONF}" ]]; then
  if grep -q '__RUSTFS_ACCESS_KEY__\|__RUSTFS_SECRET_KEY__\|aws_auth\|vod_mode' "${MOUNTED_CONF}" 2>/dev/null; then
    SRC="${MOUNTED_CONF}"
  fi
fi

ACCESS_KEY="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
SECRET_KEY="${RUSTFS_SECRET_KEY:-rustfsadmin}"
ENDPOINT_HOST="${RUSTFS_ENDPOINT_HOST:-rustfs:9000}"
REGION="${RUSTFS_REGION:-us-east-1}"
MEDIA_TOKEN="${MEDIA_INTERNAL_TOKEN:-}"
if [[ ! "${MEDIA_TOKEN}" =~ ^[a-zA-Z0-9_-]{32,128}$ ]] || [[ "${MEDIA_TOKEN}" == CHANGE_ME* ]]; then
  echo 'MEDIA_INTERNAL_TOKEN must be a configured random token (32-128 characters)' >&2
  exit 1
fi

# Bash replace avoids sed delimiter clashes with secrets containing | & /
{
  while IFS= read -r line || [[ -n "${line}" ]]; do
    line="${line//__RUSTFS_ACCESS_KEY__/${ACCESS_KEY}}"
    line="${line//__RUSTFS_SECRET_KEY__/${SECRET_KEY}}"
    line="${line//__RUSTFS_ENDPOINT_HOST__/${ENDPOINT_HOST}}"
    line="${line//__RUSTFS_REGION__/${REGION}}"
    line="${line//__MEDIA_INTERNAL_TOKEN__/${MEDIA_TOKEN}}"
    printf '%s\n' "${line}"
  done < "${SRC}"
} > "${RUNTIME}"

# If CMD is nginx, inject -c runtime conf
if [[ "${1:-}" == "nginx" ]]; then
  shift
  exec nginx -c "${RUNTIME}" "$@"
fi

exec "$@"
