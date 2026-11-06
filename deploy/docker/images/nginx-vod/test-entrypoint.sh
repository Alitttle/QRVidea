#!/usr/bin/env bash
# Smoke-test entrypoint placeholder substitution (no nginx binary required).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

export RUSTFS_ACCESS_KEY='AKIA_TEST'
# 带 `/` 与 `|`（sed 分隔符雷区），验证走的是 bash 替换而非 sed。
# 不用 `&`：bash >= 5.2 的 `${var//pat/repl}` 会把 repl 里的 `&` 展开成匹配到的 pattern。
export RUSTFS_SECRET_KEY='sec/ret|with-pipes'
export RUSTFS_ENDPOINT_HOST='rustfs.vod-private.svc:9000'
export RUSTFS_REGION='us-east-1'
export NGINX_CONF_TEMPLATE="${ROOT}/nginx.conf.template"
export NGINX_CONF_RUNTIME="${TMP}/nginx.conf"
export NGINX_CONF_MOUNTED="${TMP}/missing.conf"

# Dry-run the same bash substitution as entrypoint.sh (without exec nginx)
ACCESS_KEY="${RUSTFS_ACCESS_KEY}"
SECRET_KEY="${RUSTFS_SECRET_KEY}"
ENDPOINT_HOST="${RUSTFS_ENDPOINT_HOST}"
REGION="${RUSTFS_REGION}"
{
  while IFS= read -r line || [[ -n "${line}" ]]; do
    line="${line//__RUSTFS_ACCESS_KEY__/${ACCESS_KEY}}"
    line="${line//__RUSTFS_SECRET_KEY__/${SECRET_KEY}}"
    line="${line//__RUSTFS_ENDPOINT_HOST__/${ENDPOINT_HOST}}"
    line="${line//__RUSTFS_REGION__/${REGION}}"
    printf '%s\n' "${line}"
  done < "${NGINX_CONF_TEMPLATE}"
} > "${NGINX_CONF_RUNTIME}"

grep -q 'access_key AKIA_TEST;' "${TMP}/nginx.conf"
grep -q 'secret_key sec/ret|with-pipes;' "${TMP}/nginx.conf"
grep -q 'proxy_pass http://rustfs.vod-private.svc:9000/;' "${TMP}/nginx.conf"
grep -q 'region us-east-1;' "${TMP}/nginx.conf"
grep -q 'location /rustfs_proxy/ {' "${TMP}/nginx.conf"
! grep -q '__RUSTFS_' "${TMP}/nginx.conf"
echo "entrypoint substitution OK"
