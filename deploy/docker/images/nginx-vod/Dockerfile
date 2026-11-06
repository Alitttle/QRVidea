# vod-private/nginx-vod:0.1.0
# Multi-stage: nginx + kaltura/nginx-vod-module + kaltura/nginx-aws-auth-module
# AWS SigV4 headers for private RustFS GET (path-style).

ARG ALPINE_VERSION=3.19
FROM alpine:${ALPINE_VERSION} AS build

RUN apk add --no-cache \
    curl \
    build-base \
    openssl-dev \
    zlib-dev \
    linux-headers \
    pcre-dev \
    ffmpeg-dev

ARG NGINX_VERSION=1.24.0
ARG VOD_MODULE_VERSION=1.33
# Pin aws-auth to release tag 1.1 (confirmed via GitHub API)
ARG AWS_AUTH_MODULE_VERSION=1.1

WORKDIR /build
RUN mkdir -p nginx nginx-vod-module nginx-aws-auth-module \
 && curl -fsSL "https://nginx.org/download/nginx-${NGINX_VERSION}.tar.gz" \
    | tar -C nginx --strip-components=1 -xz \
 && curl -fsSL "https://github.com/kaltura/nginx-vod-module/archive/refs/tags/${VOD_MODULE_VERSION}.tar.gz" \
    | tar -C nginx-vod-module --strip-components=1 -xz \
 && curl -fsSL "https://github.com/kaltura/nginx-aws-auth-module/archive/refs/tags/${AWS_AUTH_MODULE_VERSION}.tar.gz" \
    | tar -C nginx-aws-auth-module --strip-components=1 -xz

WORKDIR /build/nginx
RUN ./configure \
      --prefix=/usr/local/nginx \
      --conf-path=/etc/nginx/nginx.conf \
      --error-log-path=/var/log/nginx/error.log \
      --http-log-path=/var/log/nginx/access.log \
      --pid-path=/var/run/nginx.pid \
      --lock-path=/var/run/nginx.lock \
      --with-http_ssl_module \
      --with-http_stub_status_module \
      --with-file-aio \
      --with-threads \
      --with-cc-opt="-O3" \
      --add-module=/build/nginx-vod-module \
      --add-module=/build/nginx-aws-auth-module \
 && make -j"$(nproc)" \
 && make install \
 && rm -rf /usr/local/nginx/html /usr/local/nginx/conf/*.default

FROM alpine:${ALPINE_VERSION}

RUN apk add --no-cache \
    ca-certificates \
    openssl \
    pcre \
    zlib \
    ffmpeg \
    libstdc++ \
    bash

COPY --from=build /usr/local/nginx /usr/local/nginx
# --conf-path=/etc/nginx/nginx.conf 时 mime.types 装在 /etc/nginx/，不在 prefix/conf；
# 运行时必须显式拷贝，否则 include /usr/local/nginx/conf/mime.types 会 emerg 退出。
RUN mkdir -p /etc/nginx /usr/local/nginx/conf /var/log/nginx /var/run \
 && ln -sf /usr/local/nginx/sbin/nginx /usr/sbin/nginx
COPY --from=build /etc/nginx/mime.types /usr/local/nginx/conf/mime.types
COPY --from=build /etc/nginx/mime.types /etc/nginx/mime.types

COPY nginx.conf.template /etc/nginx/nginx.conf.template
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENV RUSTFS_ACCESS_KEY=rustfsadmin \
    RUSTFS_SECRET_KEY=rustfsadmin \
    RUSTFS_ENDPOINT_HOST=rustfs:9000 \
    RUSTFS_REGION=us-east-1 \
    NGINX_CONF_TEMPLATE=/etc/nginx/nginx.conf.template \
    NGINX_CONF_RUNTIME=/tmp/nginx.conf

EXPOSE 8080

ENTRYPOINT ["/entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
