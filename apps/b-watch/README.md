# Kingsway 观看端项目

## 项目内容

- Site 视频站（含首页、分类页、videos 页）
- 视频播放页
- 视频专辑页

## 本地运行

画册依赖 `@kingsway/video-catalog`。本地目前是 `file:../kingsway-video-catalog`，必须把该仓库 clone 到 **本仓库同级**，否则 `npm ci` 失败。GitLab：`frontend / kingsway / kingsway-video-catalog`。clone 后先在 catalog 仓库执行 `npm ci && npm run build`。说明见 [kingsway-video-catalog/README.md](../kingsway-video-catalog/README.md)。

发测试 / 生产前依赖必须改成私有 npm 版本号，不能带着 `file:` 跑 CI。

- `npm ci` 安装依赖
- `npm run dev` 启动本地服务
- `http://localhost:10400` 打开页面

> PS：由于网站需要配置 cname 来源，如果需要调试 Site 内容，需要配置 `.env.dev` 文件中的 `NUXT_SERVICE_API_REFEER` 环境变量

## 本地生产模式运行

当需要做接近线上环境的 Lighthouse 测试时，不建议直接使用 `npm run dev`。建议先本地构建，再启动生产模式服务。

本地生产模式需要使用 `.env.local-prod`。不要直接复用 `.env.dev`，因为 `.env.dev` 中的 `NUXT_CLIENT_API_DOMAIN=http://localhost:10400` 只适用于 `npm run dev` 的开发服务。生产模式默认运行在 `3000` 端口，且不会启用 Nuxt dev proxy；如果 API 仍指向 `localhost:10400`，SSR 请求会连接失败并出现 `ECONNREFUSED 127.0.0.1:10400`。

1. 使用本地生产环境变量构建：

```bash
npx dotenv -e .env.local-prod -- npx nuxt build
```

2. 使用同一份环境变量启动生产模式服务：

```bash
npx dotenv -e .env.local-prod -- node .output/server/index.mjs
```

3. 默认访问地址：

```bash
http://127.0.0.1:3000
```

如果不想占用 `3000` 端口，可以先设置端口再启动：

```bash
# PowerShell
$env:NITRO_PORT="10400"
$env:PORT="10400"
npx dotenv -e .env.local-prod -- node .output/server/index.mjs
```

## 本地 Lighthouse

本地生产模式服务启动后，可以直接对本地地址跑 Lighthouse：

如果启动时改用了其他端口，例如 `10400`，下面命令中的 `http://127.0.0.1:3000` 也需要同步改成 `http://127.0.0.1:10400`。

```bash
npx --yes lighthouse http://127.0.0.1:3000/videos --preset=desktop --output=json --output-path=./lighthouse-local-desktop.json --quiet --chrome-path="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
```

```bash
npx --yes lighthouse http://127.0.0.1:3000/videos --form-factor=mobile --throttling.cpuSlowdownMultiplier=4 --screenEmulation.mobile=true --screenEmulation.width=412 --screenEmulation.height=823 --screenEmulation.deviceScaleFactor=1.75 --output=json --output-path=./lighthouse-local-mobile.json --quiet --chrome-path="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
```

## 环境变量

各环境下的环境变量配置文件如下：

- 本地环境：`.env.dev`
- 本地生产模式：`.env.local-prod`
- 测试环境：`pm2.json`
- 预发布环境：`cicd.yaml`
- 线上环境：`cicd.yaml`

当前 Cuplayer 测试后端接口域名：`https://test-mexico.kingswayvideo.com`。

## 测试环境发布流程

申请堡垒机 https://jump.igeeker.org/ 以及测试环境机器 **tc-us-test-kingsway01** 的权限，并准备一个支持多因子认证（MFA）的 app（例如「神锁离线版」）。

登录堡垒机（登录过程中要进行 MFA 认证）后，打开 Web 终端 https://jump.igeeker.org/luna/ ，在左侧「我的资产」中，打开测试环境机器。

连接机器后，执行命令：

```bash
sudo -i
cd /home/workspace/ft-kingsway-front/resp
git pull
```

如果你有安装新的依赖，需要在堡垒机里重新执行 `npm ci` 安装依赖。

此时，resp 目录就拉取了 develop 分支的最新代码。继续执行命令进行项目构建：

```bash
npm run build:test
```

构建完成后执行命令上传静态资源到 COS：

```bash
npm run publish:test
```

上传完成后执行命令启动 pm2 服务：

```bash
npm run start:test
```

启动完成后，可以执行 `pm2 ls` 查看 pm2 的运行状态，如果 `kingsway-service-render` 服务的状态为 `online` 代表测试环境运行成功。
