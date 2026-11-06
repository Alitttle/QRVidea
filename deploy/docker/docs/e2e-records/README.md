# E2E 跑通记录目录

在目标环境执行：

```bash
# Compose
API_HOST=http://127.0.0.1:30015 ./scripts/e2e-acceptance.sh --full --write-record --target compose

# K3s / NodePort
API_HOST=http://<node-ip>:30015 ./scripts/e2e-acceptance.sh --full --write-record --target k3s
```

可选：

```bash
E2E_VIDEO=./fixtures/tiny.mp4 \
RUSTFS_ACCESS_KEY=... RUSTFS_SECRET_KEY=... \
E2E_M3U8_PATH=vod/vod-mp4/<path>/index.m3u8 \
./scripts/e2e-acceptance.sh --full --write-record --target compose
```

成功后本目录会生成 `<timestamp>-<target>.md`。请将关键记录提交或附在发版说明中。

## 模板（手工补记）

| 环境 | 日期 | 操作人 | 上传 | 编码 | HLS | 备注 |
|------|------|--------|------|------|-----|------|
| compose | | | ☐ | ☐ | ☐ | |
| k3s | | | ☐ | ☐ | ☐ | |
