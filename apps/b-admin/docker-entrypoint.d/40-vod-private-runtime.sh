#!/bin/sh
# 由官方 nginx 镜像 /docker-entrypoint.sh 在启动前调用
# 把公网 URL 写入 index.html（构建期使用占位符，勿写死客户 IP）
# 注意：须兼容 Alpine busybox sed 与 macOS BSD sed（单测会在本机跑）
set -eu

HTML_ROOT="${VOD_HTML_ROOT:-/usr/share/nginx/html}"
INDEX="${HTML_ROOT}/index.html"

API_HOST="${VOD_API_HOST:-http://127.0.0.1:30015}"
PLAYER_SCRIPT_URL="${VOD_PLAYER_SCRIPT_URL:-http://127.0.0.1:30088/vod-player.min.js}"
WATCH_DOMAIN="${VOD_WATCH_DOMAIN:-http://127.0.0.1:30112}"
ADMIN_DOMAIN="${VOD_ADMIN_DOMAIN:-}"
HLS_DOMAIN="${VOD_HLS_DOMAIN:-}"
RUSTFS_PUBLIC="${VOD_RUSTFS_PUBLIC_ENDPOINT:-}"
AUTH_COOKIE_DOMAIN="${VOD_AUTH_COOKIE_DOMAIN:-}"
AUTH_COOKIE_SAME_SITE="${VOD_AUTH_COOKIE_SAME_SITE:-Lax}"
OFFICIAL_SITE_URL="${VOD_OFFICIAL_SITE_URL:-}"

trim_slash() {
  printf '%s' "$1" | sed 's#/*$##'
}

js_escape() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'
}

sed_inplace() {
  sed "$@" "${INDEX}" > "${INDEX}.tmp" && mv "${INDEX}.tmp" "${INDEX}"
}

API_HOST="$(trim_slash "${API_HOST}")"
PLAYER_SCRIPT_URL="$(trim_slash "${PLAYER_SCRIPT_URL}")"
WATCH_DOMAIN="$(trim_slash "${WATCH_DOMAIN}")"
ADMIN_DOMAIN="$(trim_slash "${ADMIN_DOMAIN}")"
HLS_DOMAIN="$(trim_slash "${HLS_DOMAIN}")"
RUSTFS_PUBLIC="$(trim_slash "${RUSTFS_PUBLIC}")"
OFFICIAL_SITE_URL="$(trim_slash "${OFFICIAL_SITE_URL}")"

if [ ! -f "${INDEX}" ]; then
  echo "[admin-entrypoint] WARN: missing ${INDEX}" >&2
  exit 0
fi

if grep -q '__VOD_PLAYER_SCRIPT_URL__' "${INDEX}" 2>/dev/null; then
  sed_inplace "s#__VOD_PLAYER_SCRIPT_URL__#${PLAYER_SCRIPT_URL}#g"
else
  sed_inplace \
    -e "s#http://127\\.0\\.0\\.1:30088/vod-player\\.min\\.js#${PLAYER_SCRIPT_URL}#g" \
    -e "s#https://player\\.polyv\\.net/script/polyvplayer\\.min\\.js#${PLAYER_SCRIPT_URL}#g"
fi

RUNTIME_JSON=$(printf \
  '{"apiHost":"%s","playerScriptUrl":"%s","watchDomain":"%s","adminDomain":"%s","vodHlsDomain":"%s","rustfsPublicEndpoint":"%s","authCookieDomain":"%s","authCookieSameSite":"%s","officialSiteUrl":"%s"}' \
  "$(js_escape "${API_HOST}")" \
  "$(js_escape "${PLAYER_SCRIPT_URL}")" \
  "$(js_escape "${WATCH_DOMAIN}")" \
  "$(js_escape "${ADMIN_DOMAIN}")" \
  "$(js_escape "${HLS_DOMAIN}")" \
  "$(js_escape "${RUSTFS_PUBLIC}")" \
  "$(js_escape "${AUTH_COOKIE_DOMAIN}")" \
  "$(js_escape "${AUTH_COOKIE_SAME_SITE}")" \
  "$(js_escape "${OFFICIAL_SITE_URL}")")

INJECT_FILE="${HTML_ROOT}/.vod-private-inject.snippet"
printf '<script>window.__VOD_PRIVATE__=%s;</script>' "${RUNTIME_JSON}" > "${INJECT_FILE}"

# 去掉旧注入（minify 可能与其它内容同行）
if grep -q 'window.__VOD_PRIVATE__' "${INDEX}" 2>/dev/null; then
  awk '
    BEGIN { skip=0 }
    /window\.__VOD_PRIVATE__/ {
      gsub(/<script[^>]*>[^<]*window\.__VOD_PRIVATE__[^<]*<\/script>/, "")
      if ($0 ~ /window\.__VOD_PRIVATE__/ && $0 !~ /<\/script>/) { skip=1; next }
      if ($0 ~ /^[[:space:]]*$/) next
    }
    skip {
      if (/<\/script>/) { skip=0 }
      next
    }
    { print }
  ' "${INDEX}" > "${INDEX}.tmp" && mv "${INDEX}.tmp" "${INDEX}"
fi

# 插在 <head> 之后（须早于同步的 player <script src>，否则外链卡住时 runtime 不执行）
if grep -qi '<head' "${INDEX}"; then
  awk -v injfile="${INJECT_FILE}" '
    BEGIN {
      inj = ""
      while ((getline line < injfile) > 0) { inj = inj line }
      close(injfile)
      IGNORECASE = 1
      done = 0
    }
    !done && /<head[^>]*>/ {
      sub(/<head[^>]*>/, "&" inj)
      done = 1
    }
    { print }
  ' "${INDEX}" > "${INDEX}.tmp" && mv "${INDEX}.tmp" "${INDEX}"
else
  cat "${INJECT_FILE}" "${INDEX}" > "${INDEX}.tmp" && mv "${INDEX}.tmp" "${INDEX}"
fi

rm -f "${INJECT_FILE}"
echo "[admin-entrypoint] injected apiHost=${API_HOST} officialSiteUrl=${OFFICIAL_SITE_URL} playerScriptUrl=${PLAYER_SCRIPT_URL}" >&2
