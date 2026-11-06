# Private-deploy image for kingsway-player (static vod-player.min.js via nginx)
#
# Build (from kingsway-player repo root):
#   docker build -t vod-private/kingsway-player:0.1.0 .
#
# HLS 使用官方 hls.js（不再依赖内网 git 仓 polyv-hls）。
# Serve URL example: http://127.0.0.1:30088/vod-player.min.js

# ---- build ----
ARG NODE_IMAGE=node:24-bookworm-slim
FROM ${NODE_IMAGE} AS builder
WORKDIR /app

# 构建工具链；.npmrc 指向公司 npm 源（@polyv/sdk-cli 等）
RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages ./packages

RUN pnpm install --frozen-lockfile
RUN pnpm --filter @kingsway/player build:prod \
  && pnpm --filter @kingsway/vod-player build:prod

# ---- serve ----
FROM nginx:1.25-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
# IIFE bundle + any sibling assets from packages/vod/dist
COPY --from=builder /app/packages/vod/dist/ /usr/share/nginx/html/
EXPOSE 80
