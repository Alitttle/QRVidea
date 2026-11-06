# E2E 跑通记录（占位）

本机/CI 未常驻 Compose/K3s 时，无法在此提交真实「上传→编码→HLS」日志。
请在目标环境执行后把生成的 `*-compose.md` / `*-k3s.md` 放进本目录。

```bash
# Compose 示例
cd private-deploy
./install.sh   # 或 docker compose up -d
API_HOST=http://127.0.0.1:30015 ./scripts/e2e-acceptance.sh --full --write-record --target compose

# K3s 示例
API_HOST=http://<node-ip>:30015 ./scripts/e2e-acceptance.sh --full --write-record --target k3s
```

脚本会自动写入带时间戳的记录文件；也可在 [README.md](./README.md) 表格中手工勾选。
