#!/usr/bin/env bash
# 确保 Dockerfile 把 mime.types 拷进运行时镜像（避免 nginx emerg 缺文件）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
DF="${ROOT}/Dockerfile"

grep -q 'COPY --from=build /etc/nginx/mime.types /usr/local/nginx/conf/mime.types' "${DF}"
grep -q 'mkdir -p /etc/nginx /usr/local/nginx/conf' "${DF}"
echo "Dockerfile mime.types copy OK"
