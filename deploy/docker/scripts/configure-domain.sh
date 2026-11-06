#!/usr/bin/env bash
# 事后配置域名：更新 Ingress + vod-private-config，滚动重启依赖 URL 的服务
# 默认安装使用 NodePort HTTP；本脚本不阻塞首次安装
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
INGRESS_TEMPLATE="${ROOT_DIR}/manifests/ingress/ingress-domain.yaml"
INGRESS_CLASS="${INGRESS_CLASS:-traefik}"
TLS_SECRET_NAME="${TLS_SECRET_NAME:-vod-tls}"

log() { echo "[configure-domain] $*" >&2; }
die() { echo "[configure-domain] ERROR: $*" >&2; exit 1; }

DOMAIN=""
TLS_CERT=""
TLS_KEY=""
TLS_SELF_SIGNED=0

usage() {
  cat <<'EOF'
用法:
  ./scripts/configure-domain.sh --domain vod.customer.local
  ./scripts/configure-domain.sh --domain vod.customer.local --tls-self-signed
  ./scripts/configure-domain.sh --domain vod.example.com --tls-cert ./cert.pem --tls-key ./key.pem

效果:
  - 渲染并 apply manifests/ingress/ingress-domain.yaml（api/admin/front/hls/s3）
  - 回写 ConfigMap vod-private-config 中的 URL
  - 滚动重启 api / front / admin
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN="$2"; shift 2 ;;
    --tls-cert) TLS_CERT="$2"; shift 2 ;;
    --tls-key) TLS_KEY="$2"; shift 2 ;;
    --tls-self-signed) TLS_SELF_SIGNED=1; shift ;;
    --ingress-class) INGRESS_CLASS="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1" ;;
  esac
done

if [[ -z "${DOMAIN}" ]]; then
  read -r -p "请输入基础域名（如 vod.customer.local）: " DOMAIN
fi
[[ -n "${DOMAIN}" ]] || die "域名不能为空"
[[ -f "${INGRESS_TEMPLATE}" ]] || die "缺少 Ingress 模板: ${INGRESS_TEMPLATE}"

SCHEME="http"
if [[ -n "${TLS_CERT}" || "${TLS_SELF_SIGNED}" -eq 1 ]]; then
  SCHEME="https"
fi

API_HOST="${SCHEME}://api.${DOMAIN}"
FRONT_URL="${SCHEME}://watch.${DOMAIN}"
ADMIN_URL="${SCHEME}://admin.${DOMAIN}"
HLS_DOMAIN="${SCHEME}://hls.${DOMAIN}"
RUSTFS_PUBLIC="${SCHEME}://s3.${DOMAIN}"
# player 与 admin 同域 Ingress 时用独立子域；无 player host 时用 admin 同源路径需另行配置
PLAYER_SCRIPT_URL="${SCHEME}://player.${DOMAIN}/vod-player.min.js"

log "将配置:"
log "  apiHost=${API_HOST}"
log "  frontEndUrl=${FRONT_URL}"
log "  adminDomain=${ADMIN_URL}"
log "  playerScriptUrl=${PLAYER_SCRIPT_URL}"
log "  vodHlsDomain=${HLS_DOMAIN}"
log "  rustfsPublicEndpoint=${RUSTFS_PUBLIC}"

if ! command -v kubectl >/dev/null 2>&1; then
  die "需要 kubectl（Compose 环境请直接改 .env 中的 URL 后 docker compose up -d）"
fi

# 合并更新 ConfigMap（保留 encoder.* / rustfs.* 等其它 key）
# shellcheck disable=SC1091
source "${SCRIPT_DIR}/merge-configmap.sh"
merge_configmap_literals "${NS}" vod-private-config \
  "apiHost=${API_HOST}" \
  "frontEndUrl=${FRONT_URL}" \
  "watchDomain=${FRONT_URL}" \
  "adminDomain=${ADMIN_URL}" \
  "playerScriptUrl=${PLAYER_SCRIPT_URL}" \
  "vodHlsDomain=${HLS_DOMAIN}" \
  "rustfsPublicEndpoint=${RUSTFS_PUBLIC}" \
  "materialCdnBase=${RUSTFS_PUBLIC}/vod-material"

# 渲染 Ingress 模板
TMP_INGRESS="$(mktemp)"
sed \
  -e "s/__NAMESPACE__/${NS}/g" \
  -e "s/__DOMAIN__/${DOMAIN}/g" \
  -e "s/__TLS_SECRET__/${TLS_SECRET_NAME}/g" \
  -e "s/__INGRESS_CLASS__/${INGRESS_CLASS}/g" \
  "${INGRESS_TEMPLATE}" > "${TMP_INGRESS}"

if [[ -n "${TLS_CERT}" && -n "${TLS_KEY}" ]]; then
  kubectl -n "${NS}" create secret tls "${TLS_SECRET_NAME}" \
    --cert="${TLS_CERT}" --key="${TLS_KEY}" \
    --dry-run=client -o yaml | kubectl apply -f -
  log "已创建/更新 Secret ${TLS_SECRET_NAME}"
  # 追加 tls 段
  cat >> "${TMP_INGRESS}" <<EOF
  tls:
    - hosts:
        - api.${DOMAIN}
        - admin.${DOMAIN}
        - watch.${DOMAIN}
        - hls.${DOMAIN}
        - player.${DOMAIN}
        - s3.${DOMAIN}
      secretName: ${TLS_SECRET_NAME}
EOF
  # 修正：tls 应在 spec 下；上面追加在文件末尾可能不在 spec 内。
  # 改用完整带 TLS 的 apply：
  cat <<EOF | kubectl apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: vod-private
  namespace: ${NS}
  labels:
    app.kubernetes.io/name: vod-private
    app.kubernetes.io/component: ingress
  annotations:
    traefik.ingress.kubernetes.io/router.entrypoints: websecure,web
spec:
  ingressClassName: ${INGRESS_CLASS}
  tls:
    - hosts:
        - api.${DOMAIN}
        - admin.${DOMAIN}
        - watch.${DOMAIN}
        - hls.${DOMAIN}
        - player.${DOMAIN}
        - s3.${DOMAIN}
      secretName: ${TLS_SECRET_NAME}
  rules:
    - host: api.${DOMAIN}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 80
    - host: admin.${DOMAIN}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: admin
                port:
                  number: 80
    - host: watch.${DOMAIN}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: front
                port:
                  number: 80
    - host: hls.${DOMAIN}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: nginx-vod
                port:
                  number: 80
    - host: player.${DOMAIN}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: player
                port:
                  number: 80
    - host: s3.${DOMAIN}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: rustfs
                port:
                  number: 9000
EOF
else
  kubectl apply -f "${TMP_INGRESS}"
fi
rm -f "${TMP_INGRESS}"

if [[ "${TLS_SELF_SIGNED}" -eq 1 ]]; then
  log "TLS self-signed：请后续接入 cert-manager 或手工 Secret ${TLS_SECRET_NAME}"
fi

kubectl -n "${NS}" rollout restart deployment/api deployment/front deployment/admin 2>/dev/null || true
log "完成。请将 DNS 指向集群节点 IP（api/admin/watch/hls/player/s3.${DOMAIN}）。"
