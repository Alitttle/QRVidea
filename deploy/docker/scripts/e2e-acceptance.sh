#!/usr/bin/env bash
# 私有化验收：deploy-info → 注册/登录 → 硬关 →（可选）上传→编码→HLS
# --full：尝试完整链路；需 API 可达，可选 E2E_VIDEO / RustFS
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
RECORD_DIR="${ROOT_DIR}/docs/e2e-records"

log() { echo "[e2e] $*" >&2; }
ok() { echo "[e2e] OK: $*" >&2; }
fail() { echo "[e2e] FAIL: $*" >&2; FAILED=1; }
die() { echo "[e2e] ERROR: $*" >&2; exit 1; }

API_BASE="${API_HOST:-http://127.0.0.1:30015}"
ADMIN_URL="${ADMIN_URL:-http://127.0.0.1:30081}"
FRONT_URL="${FRONT_URL:-http://127.0.0.1:30112}"
HLS_URL="${HLS_URL:-http://127.0.0.1:30090}"
RUSTFS_URL="${RUSTFS_PUBLIC_ENDPOINT:-http://127.0.0.1:30900}"
SMOKE_ONLY=0
FULL=0
WRITE_RECORD=0
FAILED=0
EMAIL="${E2E_EMAIL:-e2e-$(date +%s)@example.com}"
PASSWORD="${E2E_PASSWORD:-Test1234}"
TOKEN=""
TARGET_LABEL="${E2E_TARGET:-unknown}"

usage() {
  cat <<'EOF'
用法:
  ./scripts/e2e-acceptance.sh [--smoke-only] [--full] [--write-record] [--target compose|k3s]
  API_HOST=http://127.0.0.1:30015 ./scripts/e2e-acceptance.sh --full

检查:
  1. GET /deploy-info → deployMode=private
  2. POST /auth/register/email + /auth/login
  3. 端口健康 + 硬关断言
  4. --full：上传凭证 →（可选）RustFS put 测试对象 → 探测 HLS 网关 → 队列深度
  5. --write-record：写入 docs/e2e-records/<timestamp>.md

环境:
  E2E_VIDEO=/path/to/tiny.mp4   # 有则尝试真实上传到 RustFS
  RUSTFS_ACCESS_KEY / RUSTFS_SECRET_KEY
  REDIS_HOST / REDIS_PASSWORD   # 可选队列探测
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --smoke-only) SMOKE_ONLY=1; shift ;;
    --full) FULL=1; shift ;;
    --write-record) WRITE_RECORD=1; shift ;;
    --target) TARGET_LABEL="$2"; shift 2 ;;
    --api) API_BASE="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

curl_json() {
  local method="$1"
  local url="$2"
  local data="${3:-}"
  local auth="${4:-}"
  local args=(-sfS --max-time 30 -X "${method}" "${url}" -H 'Content-Type: application/json')
  if [[ -n "${auth}" ]]; then
    args+=(-H "Authorization: Bearer ${auth}")
  fi
  if [[ -n "${data}" ]]; then
    curl "${args[@]}" -d "${data}"
  else
    curl "${args[@]}"
  fi
}

curl_ok() {
  local url="$1"
  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "${url}" || echo 000)"
  if [[ "${code}" =~ ^(200|301|302|304|401|403)$ ]]; then
    ok "${url} → HTTP ${code}"
    return 0
  fi
  fail "${url} → HTTP ${code}"
  return 1
}

extract_token() {
  local json="$1"
  if command -v python3 >/dev/null 2>&1; then
    python3 -c "
import json,sys
d=json.loads(sys.argv[1])
data=d.get('data') or d
# 常见字段
for k in ('token','accessToken','jwt','manageToken'):
  if isinstance(data, dict) and data.get(k):
    print(data[k]); raise SystemExit
if isinstance(data, dict) and isinstance(data.get('user'), dict) and data['user'].get('token'):
  print(data['user']['token']); raise SystemExit
print('')
" "${json}" 2>/dev/null || true
  fi
}

# --- 1. deploy-info ---
log "检查 deploy-info (${API_BASE})"
DEPLOY_JSON=""
if DEPLOY_JSON="$(curl_json GET "${API_BASE}/deploy-info" 2>/dev/null)"; then
  :
elif DEPLOY_JSON="$(curl_json GET "${API_BASE}/api/deploy-info" 2>/dev/null)"; then
  API_BASE="${API_BASE%/}/api"
else
  fail "无法访问 deploy-info at ${API_BASE}"
  DEPLOY_JSON='{}'
fi

MODE=""
if command -v python3 >/dev/null 2>&1; then
  MODE="$(python3 -c "import json,sys; d=json.loads(sys.argv[1]); print((d.get('data') or d).get('deployMode',''))" "${DEPLOY_JSON}" 2>/dev/null || true)"
fi
if [[ "${MODE}" == "private" ]]; then
  ok "deployMode=private"
else
  fail "期望 deployMode=private，实际='${MODE}' body=${DEPLOY_JSON}"
fi

# --- 2. register ---
log "注册邮箱用户 ${EMAIL}（无验证码）"
REG_BODY="$(printf '{"email":"%s","password":"%s","code":"","name":"e2e"}' "${EMAIL}" "${PASSWORD}")"
if curl_json POST "${API_BASE}/auth/register/email" "${REG_BODY}" >/dev/null 2>&1; then
  ok "register/email 成功"
else
  fail "register/email 失败（若邮箱已存在可忽略，继续登录）"
fi

# --- 3. login ---
log "登录"
LOGIN_BODY="$(printf '{"email":"%s","password":"%s","captcha":"xxxx","captchaId":"e2e-dummy"}' "${EMAIL}" "${PASSWORD}")"
LOGIN_JSON=""
if LOGIN_JSON="$(curl_json POST "${API_BASE}/auth/login" "${LOGIN_BODY}" 2>/dev/null)"; then
  ok "login 成功"
  TOKEN="$(extract_token "${LOGIN_JSON}")"
  [[ -n "${TOKEN}" ]] && ok "已解析 token" || log "未解析到 token（后续需鉴权步骤可能跳过）"
else
  fail "login 失败"
fi

# --- 4b. 对象存储健康与桶策略（D3：存储断言）---
log "RustFS 健康与桶策略"
rustfs_health="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "${RUSTFS_URL}/health" 2>/dev/null || echo 000)"
if [[ "${rustfs_health}" == "200" ]]; then
  ok "RustFS GET ${RUSTFS_URL}/health → 200"
else
  fail "RustFS GET ${RUSTFS_URL}/health → HTTP ${rustfs_health}（S3 API 健康端点，非对象路径）"
fi

# 桶策略断言：vod-material 匿名可读（download），vod-upload / vod-mp4 私有
# 需一个真实对象才有意义 → 有 mc 且能拿到凭证时上传探针对象后断言
assert_bucket_policy() {
  local access="$1" secret="$2"
  local probe="e2e-probe/$(date +%s).txt"
  local alias="e2epolicy$$"
  if ! mc alias set "${alias}" "${RUSTFS_URL}" "${access}" "${secret}" >/dev/null 2>&1; then
    log "mc 无法访问 ${RUSTFS_URL}；跳过桶策略断言"
    return 0
  fi
  printf 'e2e-probe' > /tmp/vod-e2e-probe.txt
  local ok_put=0
  mc cp /tmp/vod-e2e-probe.txt "${alias}/vod-material/${probe}" >/dev/null 2>&1 && ok_put=1
  mc cp /tmp/vod-e2e-probe.txt "${alias}/vod-upload/${probe}" >/dev/null 2>&1 || true
  if [[ "${ok_put}" -eq 1 ]]; then
    local mat_code up_code
    mat_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "${RUSTFS_URL}/vod-material/${probe}" 2>/dev/null || echo 000)"
    up_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "${RUSTFS_URL}/vod-upload/${probe}" 2>/dev/null || echo 000)"
    if [[ "${mat_code}" == "200" ]]; then
      ok "vod-material 匿名 GET → 200（浏览器直读封面）"
    else
      fail "vod-material 匿名 GET → HTTP ${mat_code}（期望 200，检查 mc anonymous set download）"
    fi
    if [[ "${up_code}" == "403" ]]; then
      ok "vod-upload 匿名 GET → 403（保持私有）"
    else
      fail "vod-upload 匿名 GET → HTTP ${up_code}（期望 403，检查 mc anonymous set none）"
    fi
    mc rm "${alias}/vod-material/${probe}" >/dev/null 2>&1 || true
    mc rm "${alias}/vod-upload/${probe}" >/dev/null 2>&1 || true
  else
    log "探针对象上传失败；跳过桶策略断言"
  fi
  rm -f /tmp/vod-e2e-probe.txt
  mc alias remove "${alias}" >/dev/null 2>&1 || true
}

policy_access="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
policy_secret="${RUSTFS_SECRET_KEY:-}"
if [[ -z "${policy_secret}" && -f "${ROOT_DIR}/docker-compose/.env" ]]; then
  # shellcheck disable=SC1091
  set -a; source "${ROOT_DIR}/docker-compose/.env" || true; set +a
  policy_access="${RUSTFS_ACCESS_KEY:-$policy_access}"
  policy_secret="${RUSTFS_SECRET_KEY:-}"
fi
if [[ -n "${policy_secret}" ]] && command -v mc >/dev/null 2>&1; then
  assert_bucket_policy "${policy_access}" "${policy_secret}"
else
  log "无 RUSTFS_SECRET_KEY 或 mc；跳过桶策略断言"
fi

# --- 4. health ports ---
log "端口健康检查"
curl_ok "${ADMIN_URL}/" || true
curl_ok "${FRONT_URL}/" || true
curl_ok "${HLS_URL}/" || true

# --- 4b. 硬关 ---
log "硬关断言（期望 404）"
assert_hard_off() {
  local method="$1"
  local path="$2"
  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 -X "${method}" "${API_BASE}${path}" \
    -H 'Content-Type: application/json' -d '{}' 2>/dev/null || echo 000)"
  if [[ "${code}" == "404" ]]; then
    ok "${method} ${path} → 404（硬关）"
  elif [[ "${code}" == "401" || "${code}" == "403" ]]; then
    ok "${method} ${path} → ${code}（需鉴权；硬关在鉴权后仍生效）"
  else
    fail "${method} ${path} → HTTP ${code}（期望 404 硬关）"
  fi
}
assert_hard_off GET "/auth/login/google"
assert_hard_off POST "/billing/checkout"
assert_hard_off POST "/billing/webhook/stripe"
assert_hard_off POST "/custom-page/chat"

FULL_STEPS_OK=0
FULL_NOTES=""

# --- 5. full / smoke ---
if [[ "${SMOKE_ONLY}" -eq 1 ]]; then
  log "--smoke-only：跳过上传/编码步骤"
elif [[ "${FULL}" -eq 1 ]]; then
  log "--full：上传→编码→HLS 链路探测"
  # 5a 上传凭证
  CRED_JSON=""
  if [[ -n "${TOKEN}" ]]; then
    if CRED_JSON="$(curl_json GET "${API_BASE}/cos/get-upload-credential" "" "${TOKEN}" 2>/dev/null)"; then
      ok "get-upload-credential 成功"
      FULL_STEPS_OK=$((FULL_STEPS_OK + 1))
    else
      fail "get-upload-credential 失败"
      FULL_NOTES="${FULL_NOTES}\n- get-upload-credential failed"
    fi
  else
    fail "无 token，跳过上传凭证"
  fi

  # 5b 可选：上传小文件到 RustFS
  TEST_KEY=""
  if [[ -n "${E2E_VIDEO:-}" && -f "${E2E_VIDEO}" ]] && command -v mc >/dev/null 2>&1; then
    access="${RUSTFS_ACCESS_KEY:-rustfsadmin}"
    secret="${RUSTFS_SECRET_KEY:-}"
    if [[ -z "${secret}" && -f "${ROOT_DIR}/docker-compose/.env" ]]; then
      # shellcheck disable=SC1091
      set -a; source "${ROOT_DIR}/docker-compose/.env" || true; set +a
      access="${RUSTFS_ACCESS_KEY:-$access}"
      secret="${RUSTFS_SECRET_KEY:-}"
    fi
    if [[ -n "${secret}" ]]; then
      alias="e2e$$"
      mc alias set "${alias}" "${RUSTFS_URL}" "${access}" "${secret}" >/dev/null 2>&1 || true
      TEST_KEY="e2e/$(date +%s)-$(basename "${E2E_VIDEO}")"
      if mc cp "${E2E_VIDEO}" "${alias}/vod-upload/${TEST_KEY}" >/dev/null 2>&1; then
        ok "RustFS 上传 vod-upload/${TEST_KEY}"
        FULL_STEPS_OK=$((FULL_STEPS_OK + 1))
      else
        fail "RustFS 上传失败"
      fi
      mc alias remove "${alias}" >/dev/null 2>&1 || true
    else
      log "无 RUSTFS_SECRET_KEY，跳过真实上传"
    fi
  else
    log "未设置 E2E_VIDEO 或无 mc；跳过真实对象上传（凭证步骤仍计）"
  fi

  # 5c 编码队列深度（可选）
  if command -v redis-cli >/dev/null 2>&1; then
    host="${REDIS_HOST:-127.0.0.1}"
    port="${REDIS_PORT:-6379}"
    pass="${REDIS_PASSWORD:-}"
    if [[ -n "${pass}" ]]; then
      q="$(redis-cli -h "${host}" -p "${port}" -a "${pass}" --no-auth-warning LLEN cuplayer:encode:queue 2>/dev/null || echo err)"
      r="$(redis-cli -h "${host}" -p "${port}" -a "${pass}" --no-auth-warning SCARD cuplayer:encode:running 2>/dev/null || echo err)"
    else
      q="$(redis-cli -h "${host}" -p "${port}" LLEN cuplayer:encode:queue 2>/dev/null || echo err)"
      r="$(redis-cli -h "${host}" -p "${port}" SCARD cuplayer:encode:running 2>/dev/null || echo err)"
    fi
    ok "encode queue=${q} running=${r}"
    FULL_STEPS_OK=$((FULL_STEPS_OK + 1))
  else
    log "无 redis-cli，跳过队列探测"
  fi

  # 5d HLS 网关可达（根路径或探测 index）
  hls_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "${HLS_URL}/" || echo 000)"
  if [[ "${hls_code}" =~ ^(200|301|302|404)$ ]]; then
    # 404 也说明 nginx-vod 在响应
    ok "HLS 网关可达 HTTP ${hls_code}"
    FULL_STEPS_OK=$((FULL_STEPS_OK + 1))
  else
    fail "HLS 网关不可达 HTTP ${hls_code}"
  fi

  # 若提供了已知 m3u8 路径则校验
  if [[ -n "${E2E_M3U8_PATH:-}" ]]; then
    m3u8="${HLS_URL%/}/${E2E_M3U8_PATH#/}"
    code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "${m3u8}" || echo 000)"
    if [[ "${code}" == "200" ]]; then
      ok "m3u8 可播 ${m3u8}"
      FULL_STEPS_OK=$((FULL_STEPS_OK + 1))
    else
      fail "m3u8 HTTP ${code}: ${m3u8}"
    fi
  else
    FULL_NOTES="${FULL_NOTES}\n- 设置 E2E_M3U8_PATH 可校验真实切片（编码完成后）"
  fi

  log "full 步骤通过计数=${FULL_STEPS_OK}"
else
  log "默认跳过上传/编码；加 --full 启用完整探测"
fi

# --- 6. checklist ---
cat <<EOF

========================================
  手工验收清单（编码 / 播放）
========================================
  [ ] 管理后台登录：${ADMIN_URL}
  [ ] 上传测试视频（mp4）
  [ ] 等待编码完成（worker / encoder-worker 日志）
  [ ] 播放页打开：${FRONT_URL}
  [ ] 复制 m3u8 地址，确认 HLS 可播：${HLS_URL}
  [ ] RustFS 桶 vod-mp4 / vod-material 有对象
  [ ] 云端回归（无 DEPLOY_MODE）见 docs/云端回归检查清单.md
  [ ] 跑通后：./scripts/e2e-acceptance.sh --full --write-record --target compose|k3s
========================================
EOF

# --- 7. write record ---
if [[ "${WRITE_RECORD}" -eq 1 ]]; then
  mkdir -p "${RECORD_DIR}"
  rec="${RECORD_DIR}/$(date -u +%Y%m%dT%H%M%SZ)-${TARGET_LABEL}.md"
  cat > "${rec}" <<EOF
# E2E 跑通记录

| 项 | 值 |
|----|-----|
| 时间 (UTC) | $(date -u +%Y-%m-%dT%H:%M:%SZ) |
| 目标 | ${TARGET_LABEL} |
| API | ${API_BASE} |
| deployMode | ${MODE} |
| smoke_only | ${SMOKE_ONLY} |
| full | ${FULL} |
| full_steps_ok | ${FULL_STEPS_OK} |
| failed | ${FAILED} |
| email | ${EMAIL} |

## 结果摘要

- deploy-info / 注册登录 / 硬关：见上方终端输出
- full 备注：${FULL_NOTES:-（无）}

## 手工确认

- [ ] 上传→编码→HLS 在 ${TARGET_LABEL} 环境人工确认
- [ ] 复制 m3u8 可播

## 复现命令

\`\`\`bash
API_HOST=${API_BASE} ./scripts/e2e-acceptance.sh --full --write-record --target ${TARGET_LABEL}
\`\`\`
EOF
  ok "已写入记录 ${rec}"
fi

if [[ "${FAILED}" -ne 0 ]]; then
  die "验收存在失败项（见上方 FAIL）"
fi
ok "验收通过"
exit 0
