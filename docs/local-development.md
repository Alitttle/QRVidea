# 本地开发

## 1. 环境变量

复制根目录模板：

```powershell
Copy-Item .env.example .env
```

真实 `.env` 已被 `.gitignore` 排除。

如需调试云端 Stripe，API 进程可读取 `STRIPE_PUBLIC_KEY`、`STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`、`STRIPE_PRICE_STANDARD`、`STRIPE_PRICE_PREMIUM`。使用同一沙盒账号对应的配置，通过进程环境或本机秘密配置注入，不把实际密钥写进源码或测试。详细映射见 `services/api/docs/prelaunch-trial-and-auth.md`。`DEPLOY_MODE=private` 时这些变量不会启用支付，也不会载入 Stripe 密钥；本地专项使用虚构值，不能替代沙盒付款验证。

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

不要跳过依赖安装脚本。本次排查发现，使用`--ignore-scripts`安装后，Pinia所用的vue-demi仍是Vue 3适配，会使这个Vue 2.7项目在浏览器启动时报`hasInjectionContext is not a function`。如果必须跳过脚本，构建前需补执行已安装vue-demi的安装脚本（按Pinia实际解析到的依赖路径），以及项目原有的Polyv组件安装步骤；无需升级Vue或更改锁文件。

启动本地静态服务：

```powershell
cd D:\QRVeo-GitHub
powershell -ExecutionPolicy Bypass -File tools/start-b-admin.ps1
```

访问：

- 用户后台：`http://127.0.0.1:8090/#/`
- 超管后台：`http://127.0.0.1:8090/#/platform-admin/login`

邮箱登录弹窗与单独登录页均使用 `QRVEO_B_API_URL` 指向的 API 生成并校验图片验证码。运行本地预览前先更新 API，验证码保存在 Redis 7，生成后 180 秒失效，每次校验最多消费一次。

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

## 6. 整改专项验证

API按`services/api/AGENTS.md`执行全量非integration测试；Windows若本机npm配置含无效的`${PWD}` node-options，可用`npm --node-options= test -- --testPathIgnorePatterns=integration`覆盖该机器配置，不改仓库或全局npm配置。

真实MySQL并发专项为`services/api/test/integration/trial-mysql.spec.ts`。它必须显式设置`QRVEO_TRIAL_MYSQL_TEST=1`，只接受127.0.0.1:23306、数据目录含`qrveo-isolated-mysql-20261111`的临时MySQL。不要将生产或既有本地数据库改端口来满足检查；该测试会在临时实例创建测试表。启动临时实例后在API目录执行：

```powershell
$env:QRVEO_TRIAL_MYSQL_TEST = '1'
npm --node-options= test -- --runTestsByPath test/integration/trial-mysql.spec.ts
Remove-Item Env:QRVEO_TRIAL_MYSQL_TEST
```

网关专项需现成Nginx可执行文件：设置`QRVEO_TEST_NGINX_BIN`后，从仓库根目录运行`node --test deploy/docker/tests/gateway-storage.integration.test.mjs`。测试使用临时配置、随机回环端口和模拟S3上游，验证真实Nginx的POST、签名路径与Range转发，不接触线上配置，不代表RustFS签名或桶策略验收。


## QRVidea 品牌与媒体续修验证（2026-11-11）

Admin工作目录：node --test tests/qrvidea-language-consistency.test.js tests/trial-access.test.ts tests/brand-constants.test.ts tests/custom-page-media-save.test.js。Watch工作目录：node --experimental-strip-types --test tests/favicon-mexico.test.js tests/mobile-password-default-language.test.js tests/watch-base.test.ts utils/sharePageFooter.test.ts server/utils/albumSharePage.test.ts。

API工作目录：npm --node-options= test -- --testPathIgnorePatterns=integration；专项可使用--runInBand --runTestsByPath src/media/media-access.spec.ts src/media/media-http.spec.ts src/media/media-response.interceptor.spec.ts src/media/public-player-cors.spec.ts src/video/vod-compat.service.spec.ts。完整测试有既有失败，数量和新增失败比较见整改记录，不能以日志命令退出码冒充Jest全绿。

临时媒体浏览器夹具仅显式设置QRVEO_MEDIA_BROWSER_FIXTURE=1时启用：运行npm --node-options= test -- --runInBand --runTestsByPath test/integration/media-browser.fixture.spec.ts。它绑定127.0.0.1:10403，使用本地构建的播放器及.playwright-mcp中的12秒合成HLS素材；不连接真实数据库或RustFS。完成后请求/_fixture/finish关闭。/_fixture控制端点只存在测试文件，不可复制进生产服务。测试前确认端口无冲突。

部署断言：从仓库根目录运行node --test deploy/docker/tests/private-media-policy.test.mjs deploy/docker/tests/compose-api-port.test.js。真实Nginx测试仍按上节QRVEO_TEST_NGINX_BIN设置运行；上游为替身，不能替代真实存储签名或手机验收。

## 私有素材与特殊文件名专项（2026-11-11）

API目录执行：

```powershell
npm --node-options= test -- --runInBand --runTestsByPath src/storage/private-material-replace.spec.ts src/storage/rustfs-object-url.spec.ts src/storage/rustfs-head-object.spec.ts src/media/media-http.spec.ts src/media/media-access.spec.ts src/trial/trial-encoder.spec.ts src/trial/trial-material.spec.ts src/trial/trial-material-replace.spec.ts src/trial/trial.service.spec.ts
```

Admin目录执行：

```powershell
node --experimental-strip-types --test tests/material-replace-upload.test.js tests/material-object-url.test.js tests/material-replace-validation.test.ts tests/material-share-replace-contract.test.ts tests/rustfs-upload.test.js tests/trial-access.test.ts tests/qrvidea-language-consistency.test.js
```

专项覆盖 URL/S3 恰好一次编码、真实 Nest HTTP 媒体路径、私有对象归属与 HEAD 完成校验、取消晚回调、私有替换 POST/复制/清理及试用结算。使用模拟存储与数据库，未完成真实 RustFS 故障和并发替换验收。实际 Nginx 专项另覆盖 server 默认 10m 时的 11 MiB 存储转发，测试后关闭自己的隔离进程。

网关专项现分别测试 storage-locations.conf（通用本地30900）和 storage-locations.videa.conf（线上已核实43900），两者各启动隔离Nginx与替身上游。候选中的实际端口会在测试中替换为随机回环端口；该步骤不连接生产。线上只读健康检查及发布前提见 DEPLOYMENT_SINGLE_DOMAIN.md 第9节。

## 本机真实 RustFS 专项

使用独立 RustFS 1.0.1（官方发布页 https://github.com/rustfs/rustfs/releases/expanded_assets/1.0.1），只绑定127.0.0.1:19000，关闭控制台，单独准备可写的数据目录。不得使用已有或生产数据目录。进程环境使用虚构凭证 `RUSTFS_ACCESS_KEY=qrvidea-test-access`、`RUSTFS_SECRET_KEY=qrvidea-test-secret-never-production`、`RUSTFS_CONSOLE_ENABLE=false`，启动参数为 `server --address 127.0.0.1:19000 <独立数据目录>`。先确认端口空闲，并核对 `/health` 为RustFS。

在API目录执行：

```powershell
$env:QRVIDEA_RUSTFS_TEST = '1'
npm --node-options= test -- --runInBand --runTestsByPath test/integration/rustfs-storage.spec.ts
Remove-Item Env:QRVIDEA_RUSTFS_TEST
```

测试仅接受固定回环端点和上述虚构凭证，不读取应用的存储秘密。创建随机名称测试桶，完成后清理该桶和对象，关闭客户端。验证有界 POST、100 MiB 边界、错误授权不落对象、特殊文件名、私有读取、签名 Range、稳定 key 替换及临时对象清理；100 MiB 内容为合成字节。验证完成后只停止自己启动的测试进程，不停止既有本机服务。该专项不等同于完整业务/生产/手机验收。

## 支付与缺失SQL的真实MySQL专项（2026-11-12）

沿用隔离MySQL的127.0.0.1:23306与专用临时数据目录。新增测试先核对@@port和@@datadir，再创建随机命名的独立schema，仅删除自己创建的schema。不要改用既有3306或生产实例。API目录运行：

```powershell
$env:QRVEO_BILLING_MYSQL_TEST='1'
$env:QRVEO_SCHEMA_MYSQL_TEST='1'
npm --node-options= test -- --runInBand --runTestsByPath test/integration/billing-mysql.spec.ts test/integration/prelaunch-schema-mysql.spec.ts
```

支付测试用实际服务与跨库事务，Stripe端为替身，不发起网络支付。覆盖20个重复回调、两个并发订单、额度写入后故障回滚及重试、未付款拒绝恢复和过期试用恢复后用量保留。SQL测试执行三份补齐的脚本，检查提醒唯一键和重复建表的数据保留、专栏已有/新增行的默认值。

五份已审阅的services/api/db SQL通过.gitignore精确例外保留；全局SQL转储忽略规则继续有效。appearance与anti-record的ALTER只能在确认列缺失后手动执行，不可重复盲跑。notification-log的历史payload删除仅写在注释中，保留历史pending记录，不自动重发或删数据。支付事务本身不要求新增字段，生产切换前须只读确认两库同实例、权限及InnoDB；未自动执行生产DDL或重放历史paid订单。
