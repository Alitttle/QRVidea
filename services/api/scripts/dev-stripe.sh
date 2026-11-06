#!/usr/bin/env bash
# Start Nest dev server + stripe listen (webhook forward) in one terminal.
# Usage: npm run dev-stripe
#        npm run dev-stripe-local
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-3015}"
FORWARD_TO="localhost:${PORT}/billing/webhook/stripe"
DEV_SCRIPT="${1:-dev}"

if [[ "$DEV_SCRIPT" != "dev" && "$DEV_SCRIPT" != "dev-local" ]]; then
  echo "[dev-stripe] Unknown mode: $DEV_SCRIPT (use dev or dev-local)"
  exit 1
fi

if ! command -v stripe >/dev/null 2>&1; then
  echo "[dev-stripe] stripe CLI not found."
  echo "  Install: brew install stripe/stripe-cli/stripe"
  echo "  Then: stripe login"
  exit 1
fi

echo "[dev-stripe] API: npm run ${DEV_SCRIPT}"
echo "[dev-stripe] Webhooks → http://${FORWARD_TO}"
echo "[dev-stripe] If whsec_ changes, update STRIPE_WEBHOOK_SECRET in .env and restart."

# Stripe CLI 走与 Nest local 相同的代理（macOS 直连 api.stripe.com 常会失败）
if [[ -z "${HTTPS_PROXY:-}" ]]; then
  export HTTPS_PROXY="${STRIPE_HTTPS_PROXY:-http://127.0.0.1:1087}"
fi
export HTTP_PROXY="${HTTP_PROXY:-$HTTPS_PROXY}"
echo "[dev-stripe] Proxy: ${HTTPS_PROXY} (override with HTTPS_PROXY / STRIPE_HTTPS_PROXY)"

cleanup() {
  local pids
  pids=$(jobs -p 2>/dev/null || true)
  if [[ -n "$pids" ]]; then
    kill $pids 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

HTTPS_PROXY="$HTTPS_PROXY" HTTP_PROXY="$HTTP_PROXY" \
  stripe listen --forward-to "$FORWARD_TO" &
STRIPE_PID=$!
npm run "$DEV_SCRIPT" &
API_PID=$!

# macOS 自带 bash 3.2 不支持 `wait -n`，用轮询等待任一子进程结束
EXIT_CODE=0
while kill -0 "$STRIPE_PID" 2>/dev/null && kill -0 "$API_PID" 2>/dev/null; do
  sleep 0.3
done
if ! kill -0 "$STRIPE_PID" 2>/dev/null; then
  wait "$STRIPE_PID" 2>/dev/null || EXIT_CODE=$?
fi
if ! kill -0 "$API_PID" 2>/dev/null; then
  wait "$API_PID" 2>/dev/null || EXIT_CODE=$?
fi
exit "$EXIT_CODE"
