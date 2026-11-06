# nginx-vod image (vod-private)

Builds nginx with:

- [kaltura/nginx-vod-module](https://github.com/kaltura/nginx-vod-module) — remote MP4 → HLS
- [kaltura/nginx-aws-auth-module](https://github.com/kaltura/nginx-aws-auth-module) — AWS SigV4 for private RustFS

## Build

```bash
cd private-deploy/images/nginx-vod
docker build -t vod-private/nginx-vod:0.1.0 .
```

## Runtime env

| Variable | Default | Purpose |
|----------|---------|---------|
| `RUSTFS_ACCESS_KEY` | `rustfsadmin` | S3 access key |
| `RUSTFS_SECRET_KEY` | `rustfsadmin` | S3 secret key |
| `RUSTFS_ENDPOINT_HOST` | `rustfs:9000` | Host:port for path-style RustFS (no scheme) |
| `RUSTFS_REGION` | `us-east-1` | SigV4 region |

Entrypoint substitutes `__RUSTFS_*__` placeholders into the conf (mounted ConfigMap or image template) and starts `nginx -c /tmp/nginx.conf`.

## Verify

```bash
docker run --rm -p 8080:8080 \
  -e RUSTFS_ACCESS_KEY=rustfsadmin \
  -e RUSTFS_SECRET_KEY=changeme \
  -e RUSTFS_ENDPOINT_HOST=rustfs:9000 \
  vod-private/nginx-vod:0.1.0
curl -sf http://127.0.0.1:8080/healthz
```

## Fallback

If compile fails (network / ffmpeg), you can temporarily base on a prebuilt vod image and lose SigV4 until rebuilt; do **not** open RustFS buckets anonymously in production.
