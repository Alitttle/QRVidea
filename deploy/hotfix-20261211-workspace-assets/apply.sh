#!/usr/bin/env bash
set -euo pipefail
umask 077

release=hotfix-20261211-workspace-assets
entry=/app/assets/js/index.30e8df846ab5b124.js
site=https://videa.qrveo.com
index=/usr/share/nginx/html/index.html
source_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
state_dir="$(cd -- "$source_dir/../.." && pwd -P)/releases/$release"
assets=(
  'href|qrveo-a-theme.css|text/css'
  'href|qrveo-home-layout.css|text/css'
  'href|qrveo-solution-heroes.css|text/css'
  'src|qrveo-entry-bootstrap.js|javascript'
  'src|trial-integration.js|javascript'
  'href|images/qrvidea.svg|image/svg+xml'
)

fail() { printf '%s\n' "$*" >&2; exit 1; }
checksum() { local got; got=$(sha256sum < "$1"); printf '%s\n' "${got%% *}"; }

has_entry() {
  grep -Fq "src=\"$entry\"" "$1" && grep -Fq 'window.__VOD_PRIVATE__' "$1"
}

has_assets() {
  local row attr file mime
  for row in "${assets[@]}"; do
    IFS='|' read -r attr file mime <<< "$row"
    grep -Eq "${attr}=\"/app/${file//./\\.}([?#\"]|$)" "$1" || return 1
    if grep -Eq "${attr}=\"/${file//./\\.}([?#\"]|$)" "$1"; then return 1; fi
  done
}

check_public_assets() {
  local row attr file mime actual
  for row in "${assets[@]}"; do
    IFS='|' read -r attr file mime <<< "$row"
    actual=$(curl -fsS --max-time 10 -o /dev/null -w '%{content_type}' "$site/app/$file") || return 1
    [[ "$actual" == *"$mime"* ]] || { printf 'Unexpected asset type for %s: %s\n' "$file" "$actual" >&2; return 1; }
  done
}

# Compare the container's current file before writing. The rename is atomic and keeps its permissions.
replace_index() {
  docker exec -i -u 0 "$admin" sh -ec '
    current=$(sha256sum "$1")
    [ "${current%% *}" = "$2" ] || { echo "Admin index changed during the update" >&2; exit 1; }
    tmp=$(mktemp "$1.XXXXXXXX")
    trap '\''rm -f -- "$tmp"'\'' EXIT
    cp -p "$1" "$tmp"
    cat > "$tmp"
    mv -f -- "$tmp" "$1"
  ' sh "$index" "$1" < "$2"
}

verify_live_html() {
  local i
  for i in {1..4}; do
    if curl -fsS --max-time 8 -H 'Cache-Control: no-cache' \
      "$site/app/?workspace-assets=$(date +%s)-$i" -o "$work/served.html" && \
      has_entry "$work/served.html" && has_assets "$work/served.html"; then return 0; fi
    sleep 1
  done
  return 1
}

[[ "$(id -u)" == 0 ]] || fail 'Run with sudo'
[[ "$#" == 1 ]] || fail 'Usage: sudo bash apply.sh apply|rollback'
admin=$(docker ps -q --filter 'label=com.docker.compose.project=qrvidea_monorepo' \
  --filter 'label=com.docker.compose.service=admin')
[[ -n "$admin" && "$admin" != *$'\n'* ]] || fail 'Expected one running QRVidea admin container'
mkdir -p -- "$state_dir"
exec 9>"$state_dir/lock"
flock -n 9 || fail 'This update is already running'
work=$(mktemp -d "$state_dir/check.XXXXXXXX")
trap 'rm -f -- "$work/original.html" "$work/fixed.html" "$work/served.html"; rmdir -- "$work"' EXIT
docker exec -u 0 "$admin" cat "$index" > "$work/original.html"
has_entry "$work/original.html" || fail 'Admin version does not match the guest upload package; nothing changed'

case "$1" in
  apply)
    check_public_assets || fail 'Some admin assets are unavailable under /app/; nothing changed'
    if has_assets "$work/original.html"; then
      verify_live_html || fail 'Container entry is corrected, but the public page still differs'
      printf 'UI_RESTORED_OK\n'
      exit 0
    fi
    sed -E 's#(src|href)="/(qrveo-(a-theme\.css|home-layout\.css|solution-heroes\.css|entry-bootstrap\.js)|trial-integration\.js|images/qrvidea\.svg)([?"\#])#\1="/app/\2\4#g' \
      "$work/original.html" > "$work/fixed.html"
    has_entry "$work/fixed.html" && has_assets "$work/fixed.html" || fail 'Unexpected asset paths; nothing changed'
    backup=$(mktemp -d "$state_dir/backup.XXXXXXXX")
    cp -- "$work/original.html" "$backup/index.html"
    checksum "$work/fixed.html" > "$backup/patched.sha256"
    printf '%s\n' "$backup" > "$state_dir/latest-backup"
    replace_index "$(checksum "$work/original.html")" "$work/fixed.html" || fail 'Could not replace the admin index'
    if ! verify_live_html; then
      replace_index "$(<"$backup/patched.sha256")" "$backup/index.html" || fail "Automatic restore failed; backup: $backup"
      fail 'The public page did not serve the corrected entry. The previous entry was restored.'
    fi
    printf 'UI_RESTORED_OK\n'
    ;;
  rollback)
    [[ -f "$state_dir/latest-backup" ]] || fail 'No workspace-assets backup found'
    backup=$(<"$state_dir/latest-backup")
    [[ "$backup" == "$state_dir"/backup.* && -f "$backup/index.html" && -s "$backup/patched.sha256" ]] || fail 'Invalid backup'
    replace_index "$(<"$backup/patched.sha256")" "$backup/index.html" || fail 'Rollback did not modify the current entry'
    printf 'UI_ENTRY_ROLLED_BACK\n'
    ;;
  *) fail 'Usage: sudo bash apply.sh apply|rollback' ;;
esac
