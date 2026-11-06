#!/usr/bin/env bash
# K8s 全节点离线镜像导入：HTTP 分发 tar + 特权 DaemonSet（nsenter + ctr/docker load）
# 由 install.sh / upgrade.sh 在 apply 业务负载前调用。
#
# 环境变量：
#   VOD_IMAGE_SERVE_IP     安装机对集群节点可达的 IP（可自动探测）
#   VOD_IMAGE_SERVE_PORT   HTTP 端口（默认 18765）
#   VOD_IMPORT_HELPER_IMAGE  助手镜像（默认 alpine:3.19，需集群能拉取）
#   VOD_IMAGE_IMPORT_TIMEOUT 等待秒数（默认 1800）
#   VOD_SKIP_NODE_IMAGE_IMPORT=1  跳过全节点导入（不推荐）
#   CONTAINERD_ADDRESS     传入节点上的 ctr --address（可选）
#   VOD_IMAGE_PLATFORM     ctr import 平台；未设则读 release-manifest.json.imagePlatform，再默认 linux/amd64
#   IMAGE_TAG / VOD_KEEP_IMAGE_TAG  导入成功后保留的业务镜像 tag；其它 vod-private/* 旧 tag 默认清理
#   VOD_PRUNE_OLD_IMAGES=0  关闭上述旧镜像清理
#
# 注意：节点上的缓存目录是 /var/lib/vod-private/image-import，不是跳板机上的
# /home/app/vod-private（那是安装包装载目录，禁止在导入时整目录删除）。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
NS="${VOD_NAMESPACE:-vod-private}"
SERVE_PORT="${VOD_IMAGE_SERVE_PORT:-18765}"
HELPER_IMAGE="${VOD_IMPORT_HELPER_IMAGE:-alpine:3.19}"
TIMEOUT="${VOD_IMAGE_IMPORT_TIMEOUT:-1800}"

resolve_image_platform() {
  if [[ -n "${VOD_IMAGE_PLATFORM:-}" ]]; then
    printf '%s\n' "${VOD_IMAGE_PLATFORM}"
    return 0
  fi
  local mf p
  for mf in \
    "${ROOT_DIR}/release-manifest.json" \
    "${ROOT_DIR}/../release-manifest.json"
  do
    if [[ -f "${mf}" ]] && command -v python3 >/dev/null 2>&1; then
      p="$(python3 -c "import json; print(json.load(open('${mf}')).get('imagePlatform') or '')" 2>/dev/null || true)"
      if [[ -n "${p}" ]]; then
        printf '%s\n' "${p}"
        return 0
      fi
    fi
  done
  printf '%s\n' "linux/amd64"
}

IMAGE_PLATFORM="$(resolve_image_platform)"
DS_NAME="vod-private-image-import"
HOST_DIR="/var/lib/vod-private/image-import"
KEEP_IMAGE_TAG="${VOD_KEEP_IMAGE_TAG:-${IMAGE_TAG:-}}"
PRUNE_OLD_IMAGES="${VOD_PRUNE_OLD_IMAGES:-1}"

log() { echo "[load-images-k8s] $*" >&2; }
warn() { echo "[load-images-k8s] WARN: $*" >&2; }
die() { echo "[load-images-k8s] ERROR: $*" >&2; exit 1; }

find_image_tar() {
  local d f
  for d in \
    "${IMAGES_DIR:-}" \
    "${ROOT_DIR}/images" \
    "${ROOT_DIR}/../images"
  do
    [[ -n "${d}" && -d "${d}" ]] || continue
    # 优先业务多镜像包
    for f in "${d}"/vod-private-images-*.tar; do
      [[ -f "${f}" ]] || continue
      echo "${f}"
      return 0
    done
  done
  for d in "${ROOT_DIR}/images" "${ROOT_DIR}/../images"; do
    [[ -d "${d}" ]] || continue
    for f in "${d}"/*.tar; do
      [[ -f "${f}" ]] || continue
      echo "${f}"
      return 0
    done
  done
  return 1
}

detect_serve_ip() {
  if [[ -n "${VOD_IMAGE_SERVE_IP:-}" ]]; then
    echo "${VOD_IMAGE_SERVE_IP}"
    return 0
  fi

  local ip="" hn
  hn="$(hostname -s 2>/dev/null || hostname 2>/dev/null || true)"
  if [[ -n "${hn}" ]] && command -v kubectl >/dev/null 2>&1; then
    ip="$(kubectl get nodes -o jsonpath="{.items[?(@.metadata.name==\"${hn}\")].status.addresses[?(@.type==\"InternalIP\")].address}" 2>/dev/null || true)"
    if [[ -z "${ip}" ]]; then
      # 模糊匹配
      ip="$(kubectl get nodes -o wide --no-headers 2>/dev/null \
        | awk -v h="${hn}" 'index($1,h)>0 {print $6; exit}')"
    fi
  fi

  if [[ -z "${ip}" ]] && command -v ip >/dev/null 2>&1; then
    ip="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src"){print $(i+1); exit}}')"
  fi
  if [[ -z "${ip}" ]]; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
  fi
  [[ -n "${ip}" ]] || return 1
  echo "${ip}"
}

schedulable_nodes() {
  # 排除 TKE eklet 等无法 import 的弹性节点
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/node-filter.sh"
  list_schedulable_nodes
}

start_http_server() {
  local dir="$1"
  local port="$2"
  # 已占用则复用
  if curl -fsS "http://127.0.0.1:${port}/" >/dev/null 2>&1; then
    log "复用本机已有 HTTP :${port}"
    echo ""
    return 0
  fi
  if ! command -v python3 >/dev/null 2>&1; then
    die "需要 python3 在本机提供镜像 tar 下载（python3 -m http.server）"
  fi
  (
    cd "${dir}"
    exec python3 -m http.server "${port}" --bind 0.0.0.0
  ) >/tmp/vod-private-image-http.log 2>&1 &
  local pid=$!
  echo "${pid}" > /tmp/vod-private-image-http.pid
  sleep 1
  if ! kill -0 "${pid}" 2>/dev/null; then
    die "启动 HTTP 服务失败，见 /tmp/vod-private-image-http.log"
  fi
  log "本机 HTTP 分发已启动 pid=${pid} port=${port} dir=${dir}"
  echo "${pid}"
}

stop_http_server() {
  local pid_file=/tmp/vod-private-image-http.pid
  if [[ -f "${pid_file}" ]]; then
    local pid
    pid="$(cat "${pid_file}" 2>/dev/null || true)"
    if [[ -n "${pid}" ]]; then
      kill "${pid}" 2>/dev/null || true
      wait "${pid}" 2>/dev/null || true
    fi
    rm -f "${pid_file}"
  fi
}

cleanup_ds() {
  kubectl -n "${NS}" delete daemonset "${DS_NAME}" --ignore-not-found >/dev/null 2>&1 || true
  kubectl -n "${NS}" delete configmap "${DS_NAME}-script" --ignore-not-found >/dev/null 2>&1 || true
}

apply_import_daemonset() {
  local url="$1"
  local sock_hint="${CONTAINERD_ADDRESS:-}"
  local script_file
  script_file="$(mktemp "${TMPDIR:-/tmp}/vod-import-XXXXXX.sh")"

  cat > "${script_file}" <<'EOS'
#!/bin/sh
set -eu
URL="${VOD_IMAGE_URL:?}"
HOST_DIR="${VOD_HOST_DIR:-/var/lib/vod-private/image-import}"
SOCK_HINT="${VOD_CONTAINERD_ADDRESS:-}"
KEEP_TAG="${VOD_KEEP_IMAGE_TAG:-}"
PRUNE_OLD="${VOD_PRUNE_OLD_IMAGES:-1}"
MARKER="${HOST_DIR}/import.ok"
TAR="${HOST_DIR}/bundle.tar"

# 节点缓存目录（非跳板机 /home/app/vod-private）：导入前清空内容。
# 不可 rm -rf HOST_DIR 本身：该路径是 hostPath 挂载点，会 Resource busy 并 CrashLoop。
mkdir -p "${HOST_DIR}"
find "${HOST_DIR}" -mindepth 1 -maxdepth 1 -exec rm -rf {} + 2>/dev/null || true
rm -f "${MARKER}" "${HOST_DIR}/import.fail" "${TAR}" 2>/dev/null || true

echo "[node-import] downloading ${URL}"
if command -v wget >/dev/null 2>&1; then
  wget -O "${TAR}" "${URL}"
elif command -v curl >/dev/null 2>&1; then
  curl -fL --retry 3 -o "${TAR}" "${URL}"
else
  apk add --no-cache curl >/dev/null 2>&1 || true
  curl -fL --retry 3 -o "${TAR}" "${URL}"
fi

if ! command -v nsenter >/dev/null 2>&1; then
  apk add --no-cache util-linux >/dev/null 2>&1 || true
fi

PLATFORM="${VOD_IMAGE_PLATFORM:-linux/amd64}"
CTR_ADDR=""

import_one() {
  addr="$1"
  echo "[node-import] try ctr address=${addr} platform=${PLATFORM}"
  # Docker Desktop / 多平台 index 的 save 包常缺其它 arch 的 blob；必须指定 --platform
  if nsenter -t 1 -m -u -i -n -- ctr --address "${addr}" -n k8s.io images import --platform "${PLATFORM}" "${TAR}"; then
    CTR_ADDR="${addr}"
    return 0
  fi
  echo "[node-import] retry without --platform"
  nsenter -t 1 -m -u -i -n -- ctr --address "${addr}" -n k8s.io images import "${TAR}"
  CTR_ADDR="${addr}"
}

# 清理同仓库旧 tag，保留当前 KEEP_TAG（多版本自测防 containerd 占满磁盘）
prune_old_vod_images() {
  [ "${PRUNE_OLD}" = "1" ] || return 0
  [ -n "${KEEP_TAG}" ] || return 0
  [ -n "${CTR_ADDR}" ] || return 0
  echo "[node-import] prune old vod-private/* images except tag=${KEEP_TAG}"
  nsenter -t 1 -m -u -i -n -- ctr --address "${CTR_ADDR}" -n k8s.io images ls -q 2>/dev/null \
    | grep -E '(^|/)vod-private/' \
    | while read -r ref; do
        case "${ref}" in
          *":${KEEP_TAG}"|*":${KEEP_TAG}@"*) continue ;;
        esac
        echo "[node-import] remove ${ref}"
        nsenter -t 1 -m -u -i -n -- ctr --address "${CTR_ADDR}" -n k8s.io images rm "${ref}" 2>/dev/null || true
      done
  # 回收无引用层（忽略失败）
  nsenter -t 1 -m -u -i -n -- ctr --address "${CTR_ADDR}" -n k8s.io content prune references 2>/dev/null || true
}

OK=0
if [ -n "${SOCK_HINT}" ]; then
  import_one "${SOCK_HINT}" && OK=1 || true
fi
if [ "${OK}" -eq 0 ]; then
  for addr in \
    /run/containerd/containerd.sock \
    /var/run/containerd/containerd.sock \
    /run/k3s/containerd/containerd.sock \
    /var/run/k3s/containerd/containerd.sock
  do
    if nsenter -t 1 -m -u -i -n -- test -S "${addr}" 2>/dev/null; then
      if import_one "${addr}"; then
        OK=1
        break
      fi
    fi
  done
fi

if [ "${OK}" -eq 0 ]; then
  echo "[node-import] try docker load via nsenter"
  if nsenter -t 1 -m -u -i -n -- docker load -i "${TAR}"; then
    OK=1
  fi
fi

if [ "${OK}" -eq 1 ]; then
  prune_old_vod_images || true
  rm -f "${TAR}"
  echo IMPORT_OK | tee "${MARKER}"
  sleep infinity
  exit 0
fi

echo IMPORT_FAIL | tee "${HOST_DIR}/import.fail"
sleep infinity
exit 1
EOS

  kubectl -n "${NS}" create configmap "${DS_NAME}-script" \
    --from-file=import.sh="${script_file}" \
    --dry-run=client -o yaml | kubectl apply -f -
  rm -f "${script_file}"

  cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: ${DS_NAME}
  namespace: ${NS}
  labels:
    app: ${DS_NAME}
spec:
  selector:
    matchLabels:
      app: ${DS_NAME}
  updateStrategy:
    type: RollingUpdate
  template:
    metadata:
      labels:
        app: ${DS_NAME}
    spec:
      hostPID: true
      hostNetwork: true
      dnsPolicy: ClusterFirstWithHostNet
      # 与业务编码一致：不往 eklet / virtual-kubelet 上跑（那些节点无法 ctr import）
      affinity:
        nodeAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            nodeSelectorTerms:
              - matchExpressions:
                  - key: node.kubernetes.io/instance-type
                    operator: NotIn
                    values: ["eklet"]
                  - key: eks.tke.cloud.tencent.com/eklet
                    operator: NotIn
                    values: ["true", "1"]
                  - key: type
                    operator: NotIn
                    values: ["virtual-kubelet"]
      # 仅容忍常见污点；不要 Exists 全忍，否则会落到不可 import 的弹性节点上把进度卡死
      tolerations:
        - key: node.kubernetes.io/not-ready
          operator: Exists
          effect: NoExecute
        - key: node.kubernetes.io/unreachable
          operator: Exists
          effect: NoExecute
        - key: node.kubernetes.io/disk-pressure
          operator: Exists
          effect: NoSchedule
        - key: node.kubernetes.io/memory-pressure
          operator: Exists
          effect: NoSchedule
        - key: node.kubernetes.io/pid-pressure
          operator: Exists
          effect: NoSchedule
      containers:
        - name: import
          image: ${HELPER_IMAGE}
          imagePullPolicy: IfNotPresent
          securityContext:
            privileged: true
          env:
            - name: VOD_IMAGE_URL
              value: "${url}"
            - name: VOD_HOST_DIR
              value: "${HOST_DIR}"
            - name: VOD_CONTAINERD_ADDRESS
              value: "${sock_hint}"
            - name: VOD_IMAGE_PLATFORM
              value: "${IMAGE_PLATFORM}"
            - name: VOD_KEEP_IMAGE_TAG
              value: "${KEEP_IMAGE_TAG}"
            - name: VOD_PRUNE_OLD_IMAGES
              value: "${PRUNE_OLD_IMAGES}"
          command: ["/bin/sh", "-c"]
          args:
            - |
              set -e
              cp /scripts/import.sh /tmp/import.sh
              chmod +x /tmp/import.sh
              # alpine 可能没有 wget；先装 curl/util-linux
              if ! command -v nsenter >/dev/null 2>&1 || ! command -v wget >/dev/null 2>&1; then
                apk add --no-cache curl util-linux >/dev/null 2>&1 || true
              fi
              exec /tmp/import.sh
          volumeMounts:
            - name: host-vod
              mountPath: ${HOST_DIR}
            - name: script
              mountPath: /scripts
              readOnly: true
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
      volumes:
        - name: host-vod
          hostPath:
            path: ${HOST_DIR}
            type: DirectoryOrCreate
        - name: script
          configMap:
            name: ${DS_NAME}-script
            defaultMode: 0755
EOF
}

wait_import_ok() {
  local deadline=$((SECONDS + TIMEOUT))
  local desired=0 ready_ok=0
  log "等待各节点 IMPORT_OK（timeout=${TIMEOUT}s）..."
  while [[ "${SECONDS}" -lt "${deadline}" ]]; do
    desired="$(kubectl -n "${NS}" get ds "${DS_NAME}" -o jsonpath='{.status.desiredNumberScheduled}' 2>/dev/null || echo 0)"
    [[ -n "${desired}" ]] || desired=0
    if [[ "${desired}" -eq 0 ]]; then
      sleep 3
      continue
    fi
    ready_ok=0
    local pod
    while IFS= read -r pod; do
      [[ -n "${pod}" ]] || continue
      if kubectl -n "${NS}" logs "${pod}" --tail=50 2>/dev/null | grep -q 'IMPORT_OK'; then
        ready_ok=$((ready_ok + 1))
      fi
    done < <(kubectl -n "${NS}" get pods -l "app=${DS_NAME}" -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' 2>/dev/null)

    log "进度: IMPORT_OK=${ready_ok}/${desired}"
    if [[ "${ready_ok}" -ge "${desired}" && "${desired}" -gt 0 ]]; then
      return 0
    fi

    # 若有明确 FAIL 且超过半数失败则早退
    local fails=0
    while IFS= read -r pod; do
      [[ -n "${pod}" ]] || continue
      if kubectl -n "${NS}" logs "${pod}" --tail=80 2>/dev/null | grep -q 'IMPORT_FAIL'; then
        fails=$((fails + 1))
      fi
    done < <(kubectl -n "${NS}" get pods -l "app=${DS_NAME}" -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' 2>/dev/null)
    if [[ "${fails}" -gt 0 && "${fails}" -ge "${desired}" ]]; then
      warn "全部节点 IMPORT_FAIL"
      return 1
    fi
    sleep 5
  done
  return 1
}

print_pod_diagnostics() {
  warn "节点导入诊断："
  kubectl -n "${NS}" get pods -l "app=${DS_NAME}" -o wide 2>/dev/null || true
  local pod
  while IFS= read -r pod; do
    [[ -n "${pod}" ]] || continue
    warn "----- logs ${pod} -----"
    kubectl -n "${NS}" logs "${pod}" --tail=40 2>/dev/null || true
  done < <(kubectl -n "${NS}" get pods -l "app=${DS_NAME}" -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}' 2>/dev/null)
}

fallback_kubectl_cp_import() {
  local tar="$1"
  local base
  base="$(basename "${tar}")"
  log "回退：逐节点 kubectl cp + nsenter import"

  local node ok=0 fail=0
  while IFS= read -r node; do
    [[ -n "${node}" ]] || continue
    local pod="vod-img-cp-${node//./-}"
    pod="$(echo "${pod}" | tr '[:upper:]' '[:lower:]' | cut -c1-63)"
    log "节点 ${node} → pod ${pod}"
    kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
    if ! kubectl -n "${NS}" run "${pod}" \
      --image="${HELPER_IMAGE}" \
      --restart=Never \
      --overrides="$(cat <<JSON
{
  "spec": {
    "nodeName": "${node}",
    "hostPID": true,
    "hostNetwork": true,
    "tolerations": [{"operator": "Exists"}],
    "containers": [{
      "name": "import",
      "image": "${HELPER_IMAGE}",
      "imagePullPolicy": "IfNotPresent",
      "securityContext": {"privileged": true},
      "command": ["sleep", "3600"],
      "volumeMounts": [{"name": "host-vod", "mountPath": "${HOST_DIR}"}]
    }],
    "volumes": [{
      "name": "host-vod",
      "hostPath": {"path": "${HOST_DIR}", "type": "DirectoryOrCreate"}
    }]
  }
}
JSON
)" >/dev/null 2>&1; then
      warn "无法在节点 ${node} 创建导入 Pod（可能禁止 privileged）"
      fail=$((fail + 1))
      continue
    fi
    if ! kubectl -n "${NS}" wait --for=condition=Ready "pod/${pod}" --timeout=180s >/dev/null 2>&1; then
      warn "节点 ${node} 导入 Pod 未 Ready"
      kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
      fail=$((fail + 1))
      continue
    fi
    kubectl -n "${NS}" exec "${pod}" -- mkdir -p "${HOST_DIR}" >/dev/null
    if ! kubectl -n "${NS}" cp "${tar}" "${NS}/${pod}:${HOST_DIR}/${base}"; then
      warn "kubectl cp 到 ${node} 失败"
      kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
      fail=$((fail + 1))
      continue
    fi
    if kubectl -n "${NS}" exec "${pod}" -- sh -c "
      apk add --no-cache util-linux >/dev/null 2>&1 || true
      PLATFORM='${IMAGE_PLATFORM}'
      for addr in /run/containerd/containerd.sock /var/run/containerd/containerd.sock /run/k3s/containerd/containerd.sock; do
        if nsenter -t 1 -m -u -i -n -- test -S \"\$addr\" 2>/dev/null; then
          nsenter -t 1 -m -u -i -n -- ctr --address \"\$addr\" -n k8s.io images import --platform \"\$PLATFORM\" '${HOST_DIR}/${base}' && exit 0
          nsenter -t 1 -m -u -i -n -- ctr --address \"\$addr\" -n k8s.io images import '${HOST_DIR}/${base}' && exit 0
        fi
      done
      nsenter -t 1 -m -u -i -n -- docker load -i '${HOST_DIR}/${base}' && exit 0
      exit 1
    "; then
      log "节点 ${node} 导入成功"
      ok=$((ok + 1))
    else
      warn "节点 ${node} 导入失败"
      fail=$((fail + 1))
    fi
    kubectl -n "${NS}" delete pod "${pod}" --ignore-not-found >/dev/null 2>&1 || true
  done < <(schedulable_nodes)

  [[ "${ok}" -gt 0 && "${fail}" -eq 0 ]]
}

main() {
  if [[ "${VOD_SKIP_NODE_IMAGE_IMPORT:-0}" == "1" ]]; then
    warn "VOD_SKIP_NODE_IMAGE_IMPORT=1，跳过全节点导入"
    exit 0
  fi

  command -v kubectl >/dev/null 2>&1 || die "需要 kubectl"
  kubectl get ns "${NS}" >/dev/null 2>&1 || kubectl apply -f "${ROOT_DIR}/manifests/common/namespace.yaml" >/dev/null

  local tar
  if ! tar="$(find_image_tar)"; then
    warn "未找到 images/*.tar，跳过全节点导入（若使用远程仓库可忽略）"
    exit 0
  fi
  log "镜像包: ${tar} ($(du -h "${tar}" | awk '{print $1}'))"
  log "ctr import platform=${IMAGE_PLATFORM}（可用 VOD_IMAGE_PLATFORM 覆盖）"
  if [[ -n "${KEEP_IMAGE_TAG}" ]]; then
    log "导入后保留镜像 tag=${KEEP_IMAGE_TAG}；节点将清理其它 vod-private/* 旧 tag（VOD_PRUNE_OLD_IMAGES=${PRUNE_OLD_IMAGES}）"
  else
    warn "未设置 IMAGE_TAG/VOD_KEEP_IMAGE_TAG：仅清理节点缓存目录，不自动删 containerd 旧镜像"
  fi

  # 先尽力本机 load（单节点/本机即节点时有益；失败不阻断）
  if [[ -f "${SCRIPT_DIR}/load-images.sh" ]]; then
    bash "${SCRIPT_DIR}/load-images.sh" --tar "${tar}" \
      && log "本机 load-images 成功" \
      || warn "本机 load-images 失败，继续尝试全节点导入"
  fi

  local nodes
  nodes="$(schedulable_nodes | wc -l | tr -d ' ')"
  [[ "${nodes}" -gt 0 ]] || die "没有可调度节点"

  local serve_ip http_pid="" url
  cleanup_ds
  trap 'cleanup_ds; stop_http_server' EXIT

  if serve_ip="$(detect_serve_ip)"; then
    log "镜像 HTTP 分发地址: ${serve_ip}:${SERVE_PORT}（可用 VOD_IMAGE_SERVE_IP 覆盖）"
    start_http_server "$(dirname "${tar}")" "${SERVE_PORT}" >/dev/null
    url="http://${serve_ip}:${SERVE_PORT}/$(basename "${tar}")"

    # 本机探测 URL
    if curl -fsSI "${url}" >/dev/null 2>&1 || curl -fsS -o /dev/null -r 0-0 "${url}" >/dev/null 2>&1; then
      log "应用 DaemonSet 从 ${url} 拉取并 import"
      apply_import_daemonset "${url}"
      if wait_import_ok; then
        log "全节点镜像导入成功（${nodes} 可调度节点）"
        cleanup_ds
        stop_http_server
        trap - EXIT
        exit 0
      fi
      warn "DaemonSet HTTP 导入未在超时内全部成功"
      print_pod_diagnostics
      cleanup_ds
    else
      warn "本机无法访问 ${url}，跳过 HTTP DaemonSet 路径"
    fi
    stop_http_server
  else
    warn "无法探测 VOD_IMAGE_SERVE_IP，跳过 HTTP 分发"
  fi

  if fallback_kubectl_cp_import "${tar}"; then
    log "全节点镜像导入成功（kubectl cp 回退）"
    trap - EXIT
    exit 0
  fi

  die "全节点镜像导入失败。可能原因：
  1) 集群禁止 privileged / hostPath / hostPID
  2) 节点无法访问安装机 ${serve_ip:-?}:${SERVE_PORT}（请设 VOD_IMAGE_SERVE_IP 为节点可达 IP，并放行端口）
  3) 节点上无可用 containerd.sock / docker
排障: kubectl -n ${NS} get pods -l app=${DS_NAME} -o wide
或改用私有镜像仓库（IMAGE_REGISTRY）后重装。"
}

main "$@"
