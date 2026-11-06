# 本地开发

## 1. 环境变量

复制根目录模板：

```powershell
Copy-Item .env.example .env
```

真实 `.env` 已被 `.gitignore` 排除。

## 2. A 独立站

安装 Python 依赖：

```powershell
cd apps/a-site/app
python -m pip install -r requirements.txt
```

如需视频处理，将 FFmpeg 放入 `apps/a-site/app/tools/ffmpeg/`，或让系统 `ffmpeg` 命令可从 `PATH` 访问。

启动：

```powershell
cd D:\QRVeo-GitHub
powershell -ExecutionPolicy Bypass -File tools/start-a.ps1
```

访问 `http://127.0.0.1:8765/`。

## 3. B 管理端

使用 Node.js 20.17 以上版本和 pnpm 9.15.5：

```powershell
cd apps/b-admin
pnpm install
pnpm run build:private
```

启动本地静态服务：

```powershell
cd D:\QRVeo-GitHub
powershell -ExecutionPolicy Bypass -File tools/start-b-admin.ps1
```

访问：

- 用户后台：`http://127.0.0.1:8090/#/`
- 超管后台：`http://127.0.0.1:8090/#/platform-admin/login`

## 4. B 服务

```powershell
cd services/api
pnpm install
```

按各服务 README 配置本地依赖。API、MySQL、Redis 和 RustFS 默认仍使用本地 Docker 环境。

## 5. Docker 部署

```powershell
cd deploy/docker/docker-compose
Copy-Item .env.production.example .env
```

填写所有 `CHANGE_ME` 和域名，然后：

```powershell
docker compose --env-file .env up -d
```

真实 `.env`、License 和数据卷不得提交。
