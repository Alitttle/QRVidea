# 架构说明

## A 独立站

`apps/a-site` 是独立运行的 Python 静态站点和后端服务。页面资源、业务脚本、模板和前端资源位于 `app/`。

不进入仓库的本地内容：

- `app/data/`：SQLite 和运行数据
- `app/vendor/`：可在本机重新安装的 Python 依赖
- `app/tools/ffmpeg/`：体积较大的 FFmpeg 发行版

## B 管理端

`apps/b-admin` 是一个 Vue 2.7 管理端工程，同时包含：

- 普通用户后台
- 视频、素材、团队协作等功能页面
- `/platform-admin` 超级管理员后台

开发完成后执行 `pnpm run build:private`，构建结果位于本地 `dist/`，不会提交到 Git。

## B 服务

- `services/api`：主要 API 服务。
- `services/worker`：后台任务。
- `services/encoder-worker`：视频转码。
- `apps/b-watch`：观看页前端。
- `services/player`：播放器。

## 部署

`deploy/docker` 保存 Compose、Nginx 和配置模板。真实 `.env`、License、证书以及 Docker 数据卷必须单独保存。

## 数据与恢复

GitHub 不是数据库和媒体备份。完整恢复仍需要：

- A 的 SQLite 快照
- B 的 MySQL 全库导出
- RustFS 三个媒体桶
- License 与生产配置
- Docker 镜像或可重新构建的镜像配置
