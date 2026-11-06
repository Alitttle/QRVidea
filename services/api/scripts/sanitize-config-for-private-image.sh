#!/usr/bin/env bash
# 私有化 Docker 镜像构建前：剔除云端环境配置与密钥，避免打进客户镜像。
# 在 polyv-cuplayer-node 仓库根目录执行（Dockerfile.private 内也会调用）。
#
# 用法:
#   ./scripts/sanitize-config-for-private-image.sh
#   PRIVATE_SANITIZE_DRY_RUN=1 ./scripts/sanitize-config-for-private-image.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CFG="${ROOT}/src/config"
STUBS="${CFG}/stubs"
DRY="${PRIVATE_SANITIZE_DRY_RUN:-0}"

log() { echo "[sanitize-private-config] $*" >&2; }
die() { echo "[sanitize-private-config] ERROR: $*" >&2; exit 1; }

[[ -d "${STUBS}" ]] || die "missing ${STUBS}"

apply_file() {
  local src="$1"
  local dest="$2"
  [[ -f "${src}" ]] || die "missing stub ${src}"
  if [[ "${DRY}" == "1" ]]; then
    log "DRY: would copy ${src} → ${dest}"
    return 0
  fi
  cp -f "${src}" "${dest}"
  log "replaced ${dest}"
}

# 云端 env 文件 → 无密钥 stub（保留 export default 结构供 index 引用）
for name in local development production preRelease; do
  apply_file "${STUBS}/env.private-stub.ts" "${CFG}/${name}.ts"
done

apply_file "${STUBS}/integration.private-stub.ts" "${CFG}/integration.ts"

# 擦除 index.ts 内硬编码云密钥（保留结构，值置空）
INDEX="${CFG}/index.ts"
[[ -f "${INDEX}" ]] || die "missing ${INDEX}"

if [[ "${DRY}" == "1" ]]; then
  log "DRY: would scrub secrets in index.ts"
  exit 0
fi

python3 - "${INDEX}" <<'PY'
from pathlib import Path
import re
import sys

path = Path(sys.argv[1])
text = path.read_text(encoding="utf-8")

# 常见密钥字段：单/双引号字符串字面量置空（尽量保守，只改已知字段）
fields = (
    "accessKeyId",
    "accessKeySecret",
    "pass",
    "apiSecretKey",
    "apiKey",
    "accessKey",
    "secretKey",
    "secretId",
    "privateKey",
    "endpointSecret",
    "publicKey",
    "secret",  # jwtConfig.secret
)
for field in fields:
    text = re.sub(
        rf"({field}:\s*)(['\"])(?:\\.|(?!\2).)*\2",
        rf"\1''",
        text,
    )

path.write_text(text, encoding="utf-8")
print("[sanitize-private-config] scrubbed index.ts string secrets", file=sys.stderr)
PY

log "done. Do NOT commit these changes to the cloud branch; use only in private image build context."
