# cuplayer-admin

## 运行

1. 执行 `pnpm i` 安装项目依赖。
2. 运行 `pnpm dev` 启动本地服务。
3. 浏览器打开 `http://localhost:8080`（端口占用会自动顺延，以控制台为准）。

### 本机联调（对接本地 `polyv-cuplayer-node`）

管理端**没有**单独的 `dev-local` 命令，但 `@polyv/web-cli` 会在 `pnpm dev` **以及 `polyv build`** 时自动合并：

- `env/.env.<mode>`（如 `.env.pre`）
- `env/.env.local`（若存在，**覆盖**上述变量）

因此本机有 `.env.local` 时，直接 `build:pre` / `build:pre:pages` 会把 `API_HOST` 打成 `127.0.0.1:3015`。  
预发 Pages 请用：

```bash
pnpm run build:pre:pages
```

该命令会在构建期间临时移开 `.env.local`，构建结束后再还原。

步骤：

```bash
# 1. 启动本地后端（在 polyv-cuplayer-node 目录）
npm run dev-local

# 2. 配置管理端指向本机 API
cp env/.env.local.example env/.env.local

# 3. 启动管理端
pnpm dev
```

`.env.local` 已加入 `.gitignore`，可按本机端口修改 `API_HOST`、`WEB_DOMAIN` 等。

### 连远程测试环境

不创建 `.env.local` 时，`pnpm dev` 使用 `env/.env.dev`（`test-mexico.kingswayvideo.com` 等），需能访问对应 API。
