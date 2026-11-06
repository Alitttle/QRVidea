# RustFS Helm chart (vod-private)

本仓自有的精简 chart，被 `install.sh` 使用：

```bash
helm upgrade --install rustfs charts/rustfs \
  -n vod-private \
  -f manifests/rustfs/standalone/values.yaml \
  -f manifests/rustfs/versions/1.0.1.yaml \
  --set secret.rustfs.access_key=... --set secret.rustfs.secret_key=... \
  --set secret.existingSecret=rustfs-credentials
```

values 模型对齐官方 [`rustfs/helm`](https://github.com/rustfs/helm)（`mode.*`、`image.rustfs.*`、
`config.rustfs.*`、`secret.*`、`storageclass.*`、liveness `/health` / readiness `/health/ready`、`pdb`），
额外保留本仓自有的**桶初始化**（`buckets` + `bucketInit` + `mcImage`），官方 chart 没有这一步。

## Modes

| `mode` | Workload | Notes |
|--------|----------|-------|
| `standalone`（默认 / v1） | Deployment + PVC | 单卷 `/data`（SNSD）；Service `rustfs` 9000 + console 9001 |
| `distributed` | StatefulSet + headless | `replicas >= 4`，每 Pod 一个独立 PV；各 Pod 的 PV 必须落在**不同物理盘** |

> 多卷必须跨物理盘：RustFS 对同一物理盘上的多个卷直接 FATAL
> （`local erasure endpoints must use distinct physical disks`）。
> `RUSTFS_UNSAFE_BYPASS_DISK_CHECK=true` 只允许出现在本地测试脚本，不进交付默认值。

## Values of interest

- `secret.rustfs.access_key` / `secret.rustfs.secret_key` — 写入 Secret `rustfs-credentials`（`RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY`）
- `image.rustfs.repository` / `image.rustfs.tag` — 由 `manifests/rustfs/versions/*.yaml` 覆盖（P2：钉死 `rustfs/rustfs:1.0.1`）
- `config.rustfs.cors_allowed_origins` — S3 端点 CORS；必须显式配置 A、B、观看页的逗号分隔白名单，生产环境禁止使用 `*`
- `persistence.size` — standalone PVC 大小；distributed 用 `storageclass.dataStorageSize`
- `buckets[].policy` — `none`（私有，nginx-vod 用 AK/SK SigV4 拉流）或 `download`（匿名可读）

## Secret

默认由 chart 创建 Secret `<fullname>-credentials`。

`install.sh` 先创建 Secret `rustfs-credentials` 并传 `--set secret.existingSecret=rustfs-credentials`，
使 chart 不接管 Secret 所有权（避免 Helm/kubectl 冲突）。keys：

- `RUSTFS_ACCESS_KEY`
- `RUSTFS_SECRET_KEY`

应用侧 Deployment / nginx-vod 也引用同一个 Secret。
