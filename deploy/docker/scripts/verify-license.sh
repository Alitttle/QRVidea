#!/usr/bin/env bash
# 用公钥验签 license.json + license.sig
# 仅校验签名完整性；不检查 maintenanceExpiresAt（安装/更新均不因维护期过期而失败）
# 公钥默认：keys/license-public.pem（可用 VOD_LICENSE_PUBKEY 覆盖）
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
PUBKEY="${VOD_LICENSE_PUBKEY:-${ROOT_DIR}/keys/license-public.pem}"

log() { echo "[verify-license] $*" >&2; }
die() { echo "[verify-license] ERROR: $*" >&2; exit 1; }

LICENSE_FILE=""
LICENSE_SIG=""
SHOW_INFO=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/verify-license.sh --license ./license.json [--sig ./license.sig] [--info]

说明:
  - openssl dgst -sha256 -verify 公钥验签
  - 要求 JSON type === buyout（与 polyv-cuplayer-node 运行时一致）
  - 成功退出码 0；失败非 0
  - --info 打印 license 字段（仍不因维护期过期而失败）
  - 买断模型：无 maxNodes / 无功能锁；维护期仅作信息展示
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --license) LICENSE_FILE="$2"; shift 2 ;;
    --sig) LICENSE_SIG="$2"; shift 2 ;;
    --pubkey) PUBKEY="$2"; shift 2 ;;
    --info) SHOW_INFO=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

[[ -n "${LICENSE_FILE}" && -f "${LICENSE_FILE}" ]] || die "需要有效的 --license 文件"
LICENSE_SIG="${LICENSE_SIG:-${LICENSE_FILE%.json}.sig}"
[[ -f "${LICENSE_SIG}" ]] || die "签名文件不存在: ${LICENSE_SIG}"
[[ -f "${PUBKEY}" ]] || die "公钥不存在: ${PUBKEY}（发版包应含 keys/license-public.pem）"

if ! openssl dgst -sha256 -verify "${PUBKEY}" -signature "${LICENSE_SIG}" "${LICENSE_FILE}" >/dev/null 2>&1; then
  die "License 验签失败"
fi

LICENSE_TYPE="$(
  python3 - "${LICENSE_FILE}" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8") as f:
    doc = json.load(f)
print(doc.get("type") or "")
PY
)"
[[ "${LICENSE_TYPE}" == "buyout" ]] || die "License type 必须为 buyout，当前为: ${LICENSE_TYPE:-<empty>}"

log "License 验签通过（buyout；不检查维护期是否过期）"

if [[ "${SHOW_INFO}" -eq 1 ]]; then
  python3 - "${LICENSE_FILE}" <<'PY'
import json, sys
from datetime import datetime, timezone
path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    doc = json.load(f)
print("licenseId:", doc.get("licenseId"))
print("product:", doc.get("product"))
print("type:", doc.get("type"))
print("customer:", doc.get("customer"))
print("issuedAt:", doc.get("issuedAt"))
print("maintenanceExpiresAt:", doc.get("maintenanceExpiresAt"))
if "maxNodes" in doc:
    print("WARN: unexpected maxNodes present (ignored by install)")
if "features" in doc:
    print("WARN: unexpected features present (no runtime feature locks)")
exp = doc.get("maintenanceExpiresAt")
if exp:
    try:
        # tolerate trailing Z；兼容 Python < 3.7（无 datetime.fromisoformat）
        raw = exp.replace("Z", "+00:00")
        if hasattr(datetime, "fromisoformat"):
            dt = datetime.fromisoformat(raw)
        else:
            # 例: 2027-07-13T23:59:59+00:00
            core = raw.split("+", 1)[0].split(".", 1)[0]
            dt = datetime.strptime(core, "%Y-%m-%dT%H:%M:%S")
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        if dt < now:
            print("maintenanceStatus: EXPIRED (info only; install NOT blocked)")
        else:
            print("maintenanceStatus: ACTIVE")
    except Exception as e:
        print("maintenanceStatus: UNKNOWN", e)
PY
fi

exit 0
