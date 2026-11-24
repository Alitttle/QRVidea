# QRVidea 腾讯云 SCF 正式转码函数

入口 **`index.main_handler`**，入口文件 `index.js`，导出 `exports.main_handler`。适配既有函数 **`videa-hls-transcode-v2` / `default` / Node.js 18.15 / 3072 MB / 7200 秒**。不创建函数、不重新上传 Layer、不包含任何运行时 npm 依赖。

完整环境变量、后端配置、权限、迁移与验收步骤见 [部署说明](../../docs/SCF_TRANSCODING.md)。

```text
qrvidea-scf-transcoder.zip       # 上传此文件，不上传外层 services/scf-transcoder 目录
├── index.js
├── package.json
└── lib/
    ├── http.js
    ├── process.js
    ├── protocol.js
    └── s3.js
```

`/opt/bin/ffmpeg` 和 `/opt/bin/ffprobe` 来自现有 Layer。Node 内置模块完成 HTTPS、S3 SigV4、文件流、进程管理和 HMAC；不用安装 AWS/Tencent SDK，不依赖运行环境隐含的 SDK 版本。

从仓库根目录执行：

```powershell
node services/scf-transcoder/scripts/package.js
```

得到 `artifacts/qrvidea-scf-transcoder.zip` 及 SHA256 清单 `artifacts/manifest.json`。打包采用固定白名单，排除 `.env`、测试、日志、凭证及 FFmpeg 二进制。

函数单测（在本目录）：

```powershell
npm test
```

正式任务事件由 API 生成，只有 `jobId` 和 `dispatchId`。不能把任意视频 URL 作为控制台测试事件；函数会经已认证回调向 API 领取数据库关联的任务。

可先在腾讯云控制台使用事件 `{"operation":"preflight"}` 检查真实 Node/Layer 版本及临时空间。它不验证公网连通性或实际转码，不能代替网站上传验收。

`test/Dockerfile` 和 `test/smoke.js` 仅为本地隔离验证工具，**不在部署包内，不是生产转码服务**。默认 `npm test` 不启动 Docker。
