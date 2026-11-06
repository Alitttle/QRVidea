# QR Videa

QR Videa A 独立站、B 用户后台、B 超级管理员后台及相关服务统一维护在这个仓库中。

## 当前状态与本次导入

- 这是 2026-11-06 的源码快照，包含本地尚未提交的部署适配进度；旧仓库历史保留在原目录，此仓库从经过凭据清理的快照开始。
- **部署仍暂停，尚未完成公网 HTTPS 或手机扫码验收。** Watch 的最后修正尚待重建，单域名下的权限、用户 HTML 隔离、上传和完整播放链路仍需验证。
- 上一次 API 全量单元测试存在既有失败，不能据此宣称测试全部通过。详见 [单域名评估](docs/DEPLOYMENT_SINGLE_DOMAIN.md) 和 [腾讯云部署说明](docs/DEPLOYMENT_TENCENT.md)。
- 本次只在上传副本中移除硬编码凭据：网宿 CDN 改读服务器环境变量 `WANGSU_CDN_ACCESS_KEY` / `WANGSU_CDN_SECRET_KEY`；不用该服务时保持 `CDN_ENABLED=false`。如需开启，必须将变量注入 API 进程或容器，仅填写根目录示例文件不会自动注入容器。
- 凭据读取的 3 项无依赖专项检查通过；对应 Jest 用例已补充，但本次导入环境未安装测试依赖，完整 Jest 测试未运行。
- 遗留可选脚本 `apps/b-admin/test/scripts/upload-oss-assets-to-ali.js` 含嵌入式云凭据，本次未纳入；原文件及运行数据仍在本地保留。旧开发账号示例已改为占位符。
- 数据库、媒体、许可证、真实环境变量、私钥与 Docker 镜像不在此仓库中；恢复运行还需要独立备份和有效配置。移除源码中的旧凭据不等于吊销凭据；其所有者仍应确认失效或轮换。

## 项目结构

```text
apps/
  a-site/          A 独立站
  b-admin/         B 用户后台与 /platform-admin 超管后台
  b-watch/         B 观看页
services/
  api/             B API
  worker/          B 后台任务
  encoder-worker/  视频转码 Worker
  player/          视频播放器
deploy/
  docker/          Docker Compose、Nginx 和部署模板
tools/             本地启动与维护脚本
docs/              架构、开发和 GitHub 协作说明
```

B 普通后台和超级管理员后台共用 `apps/b-admin`，不是两个独立前端工程。

## 不纳入 Git 的内容

- 数据库、WAL 文件和 SQL 导出
- 用户上传视频、媒体文件和 RustFS 对象
- Docker 镜像、虚拟磁盘和压缩包
- `node_modules`、`dist` 和其他构建产物
- 真实 `.env`、License、证书、密码和密钥
- 内置 FFmpeg 与 Python `vendor` 依赖

完整运行数据仍使用独立的完整备份保存。GitHub 只负责源码和部署配置的版本管理。

## 首次安装

需要准备：

- Git
- Node.js 20.17 或更高版本
- pnpm 9.15.5
- Python 3.12
- Docker Desktop

各目录的具体启动方式见 [docs/local-development.md](docs/local-development.md)。

## 主要入口

- A 独立站：`http://127.0.0.1:8765/`
- B 用户后台：`http://127.0.0.1:8090/#/`
- B 超级管理员后台：`http://127.0.0.1:8090/#/platform-admin/login`

## 团队协作

- 每次开始工作前先拉取 `main`。
- 开发功能时使用独立功能分支。
- 通过 Pull Request 合并，不直接覆盖队员正在修改的代码。
- 提交前检查 `git status`，禁止提交真实密钥和运行数据。

详细流程见 [docs/github-workflow.md](docs/github-workflow.md)。
