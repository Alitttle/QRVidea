# Multi-stage build for private-deploy admin static site
# Build: docker build -t vod-private/cuplayer-admin:0.1.0 \
#   --build-arg VITE_DEPLOY_MODE=private \
#   --build-arg VITE_API_HOST=http://127.0.0.1:30015 \
#   .

ARG NODE_IMAGE=node:24-bookworm-slim
ARG NGINX_IMAGE=nginx:1.25-alpine

FROM ${NODE_IMAGE} AS builder
WORKDIR /app
# polyv build（@polyv/web-cli）启动编译服务会检查 git
RUN apt-get -o Acquire::Retries=5 update \
  && apt-get -o Acquire::Retries=5 install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-lock.yaml .npmrc ./
# Prefer frozen lockfile; fall back if workspace scripts need install
# 必须先带上 .npmrc，否则会打到 registry.npmjs.org，@polyv/* 私有包 404
RUN pnpm install --frozen-lockfile || pnpm install

COPY . .

# submodule 场景下 .git 是指针文件（gitdir: ../.git/modules/...），
# 镜像内没有父仓 .git，web-cli 的 git rev-parse 会失败；换成独立仓库即可
RUN rm -rf .git \
  && git init \
  && git config user.email "docker@vod-private.local" \
  && git config user.name "docker-build" \
  && git add -A \
  && git commit -m "docker-build" --quiet

ARG VITE_ADMIN_BASE_PATH=/
ENV VITE_ADMIN_BASE_PATH=${VITE_ADMIN_BASE_PATH}
ARG VITE_DEPLOY_MODE=private
ARG VITE_API_HOST=http://127.0.0.1:30015
ARG VITE_ENABLE_GOOGLE_LOGIN=false
ENV VITE_DEPLOY_MODE=${VITE_DEPLOY_MODE}
ENV VITE_API_HOST=${VITE_API_HOST}
ENV VITE_ENABLE_GOOGLE_LOGIN=${VITE_ENABLE_GOOGLE_LOGIN}
ENV ASSETS_ENV=private
ENV BUILD_ENV=private

# 私有化：相对 publicPath + env/.env.private（勿用 build:prod，否则资源打到 v.cuplayer.com CDN）
# 禁止残留 env/.env.local（本机 3015）覆盖 private 的 30015
# 播放器脚本用占位符，由容器启动时 docker-entrypoint.d 替换为公网 URL
RUN rm -f env/.env.local \
  && if [ ! -f env/.env.private ]; then cp env/.env.private.example env/.env.private; fi \
  && sed -i 's#https://player.polyv.net/script/polyvplayer.min.js#__VOD_PLAYER_SCRIPT_URL__#' index.html \
  && pnpm run build:private \
  && node scripts/apply-private-base.mjs

FROM ${NGINX_IMAGE}
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.d/40-vod-private-runtime.sh /docker-entrypoint.d/40-vod-private-runtime.sh
RUN chmod +x /docker-entrypoint.d/40-vod-private-runtime.sh
COPY --from=builder /app/dist/ /usr/share/nginx/html/
# 默认值（安装脚本会用 ConfigMap 覆盖）
ENV VOD_API_HOST=http://127.0.0.1:30015 \
    VOD_PLAYER_SCRIPT_URL=http://127.0.0.1:30088/vod-player.min.js \
    VOD_WATCH_DOMAIN=http://127.0.0.1:30112
EXPOSE 80
