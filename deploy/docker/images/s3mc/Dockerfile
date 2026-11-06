# 桶初始化客户端。官方 quay.io/minio/mc 已不能匿名拉取。
# 使用 PGSTY 发布的 mcli（命令与 mc 兼容），装进与 API 相同的 Node 基础镜像，并链接为 mc。
#   docker build -t vod-private/s3mc:0.1.0 private-deploy/images/s3mc

ARG NODE_IMAGE=node:24-bookworm-slim
FROM ${NODE_IMAGE}

ARG TARGETARCH
ARG MCLI_RELEASE=RELEASE.2026-10-18T00-00-00Z
ARG MCLI_VERSION=20261018000000.0.0

ADD https://github.com/pgsty/mc/releases/download/${MCLI_RELEASE}/mcli_${MCLI_VERSION}_linux_${TARGETARCH}.tar.gz /tmp/mcli.tgz

RUN tar -xzf /tmp/mcli.tgz -C /usr/local/bin mcli \
  && ln -sf /usr/local/bin/mcli /usr/local/bin/mc \
  && rm -f /tmp/mcli.tgz \
  && mc --version

ENTRYPOINT ["mc"]
