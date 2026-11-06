# kingsway-sdk

## 目录

```
packages
|-player // 基础播放器sdk
|-vod // 点播播放器sdk（接入见 packages/vod/README.md，挂件分包见 PLUGIN-SPLIT.md）
|-utils // 工具类包
```

## 运行

```bash
# 运行所有项目的开发环境
pnpm dev
# 打包所有项目
pnpm build
# 启动所有项目检测规范（js、style、tsc）
pnpm lint
```

如果修改了 `packages/player` 则所有 `package` 必须进行重新打包；
如果想仅打包某一个 `package` 的话，可以执行：

```bash
pnpm --filter package-name build

# 例如
pnpm --filter @kingsway/player build
```

> 启动单一 `package` 开发环境同理。

## 私有化静态托管（Docker）

构建产物：`packages/vod/dist/vod-player.min.js`（IIFE，供观看端 `NUXT_PUBLIC_PLAYER_SCRIPT_URL` 引用）。

```bash
# 本地打包
pnpm install
pnpm --filter @kingsway/player build:prod
pnpm --filter @kingsway/vod-player build:prod

# 镜像（nginx 静态服务，默认 80）
docker build -t vod-private/kingsway-player:0.1.0 .
# 验收：http://127.0.0.1:<port>/vod-player.min.js
```

详见根目录 `Dockerfile` / `nginx.conf`。

## 开发者日志

1. `eslint`、 `stylelint` 已提前至根目录，如果项目有额外的配置，可在自身项目中声明配置文件，最终会将所有文件进行合并处理（前提配置文件中 `root` 为 `false`）。
