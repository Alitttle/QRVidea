# 两个云函数包对比与子账号接入方案（2026-11-12）

## 结论

**后续状态更新（2026-11-12）**：下方是初次静态对比快照。computer-use 已实际为 QRVidea 上传正确的旧版 6 文件 ZIP，入口 index.main_handler，状态由“更新失败”（Entryfile did not find）恢复“正常”；新建每分钟定时器 qrvidea-transcoder-poll-1m，已确认关闭。旧参考函数未改。云端 preflight 请求 703c7820-29b7-47ab-9937-9c267ac63ce0 实际报 MISSING_QRVIDEA_CALLBACK_BASE_URL，配置页显示无环境变量。不能再把“子账号无法创建定时器”当作现状。

根据用户新文档，本地已补齐 Timer 拉取、API HMAC 原子领取和短时 GET/PUT URL 传输，推荐 presigned.env.example（8 项变量，无 RustFS SecretKey/CAM 密钥）。新代码仍使用 index.main_handler。最新 ZIP 文件数和摘要以 artifacts/manifest.json 为准；下方 8,688-byte/6 文件仅是初次对比版本。新版尚未发布：上传系统文件选择框出现缓存元素不可用，已停止盲点；后端尚未切换。

SSH 已由用户重连，服务器存储准备日志为 STORAGE_NOT_READY，阶段 aliases；采用短时签名方案无需先创建函数专用 RustFS 身份。sudo 仍需用户在终端输入。准备新后端发布时保留当前 legacy、原回调密钥和现有队列，先核对真实生产镜像及状态。

成功包包含“定时唤醒 → 函数向网站拉取任务”的实现；当前包采用“网站后端通过腾讯云 Invoke 推送任务”的实现。后者需要后端持有可调用该函数的 CAM 身份，前者可以避免后端持有腾讯云调用密钥，前提是已有能运行它的触发通道。

用户提供的控制台截图已确认：**qrveo-mx-encoder-20261108 存在启用的定时器 qrveo-mx-encoder-poll-1m，每分钟运行一次**，Cron 为 `0 */1 * * * * *`。用户随后确认成功函数执行方法为 **pull.main_handler**。

这一定时器绑定旧函数，不能直接视为 videa-hls-transcode-v2 的触发器。**用户明确旧函数只供参考，不是要求修改或复用它；后续只处理 QRVidea，不改旧函数、定时器或原业务。**

## 只读核对范围

没有运行压缩包中的代码或二进制，没有覆盖工作区、修改线上函数、创建触发器或修改 CAM 权限。

| 包 | 实际核对结果 |
|---|---|
| `C:\Users\10349\广告素材\墨西哥出海\社媒运营\qrveo-mx-encoder-20261108.zip` | 48,418,953 bytes，128 个文件；内含 FFmpeg/FFprobe、musl 加载器和动态库 |
| `services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip` | 8,688 bytes，6 个文件；全部与当前仓库对应源码逐字节一致；依赖既有 Layer |

SHA256：

```text
b9046341fe78afe8f82563235bf3d3bf86378a8bfd3d32827c59335e8dcb325d qrveo-mx-encoder-20261108.zip
f9c9eb2b852160aa16a322a87640d9ff5aa27687a27683b4dab212c59becaab0 qrvidea-scf-transcoder.zip
```

当前 ZIP 已不同于先前交接中的 8607-byte 包。当前函数读取 **QRVIDEA_*** 环境变量，`prepare-storage.py` 和 `scf.env.example` 也已相应更新；不能继续用旧交接中的 SCF_S3_* 函数变量清单或旧包摘要。后端的 SCF_CALLBACK_SECRET / SCF_SECRET_ID 等环境变量仍是另一套独立配置，不应机械重命名。

## 代码差异和证据

| 项目 | 成功包 | 当前包 / 后端 |
|---|---|---|
| 自动领取任务 | `pull.js:18–91` 导出 `pull.main_handler`，接受 Timer 事件；向网站 POST 领取任务，一轮最多处理 16 条，有时间上限 | 当前包只有 index.main_handler，接受 jobId/dispatchId；仓库 API 未发现 scf-pull 协议实现 |
| 仍支持推送 | `scf-bridge.cjs:88–121` 也含 Invoke(Event) 方法；因此不能说该包所有运行方式都免 CAM | `services/api/src/encoder/scf.client.ts` 直接 TC3 签名 Invoke，要求 SCF_SECRET_ID/SCF_SECRET_KEY |
| CAM 缺失时的行为 | 拉取处理器本身不依赖腾讯云调用密钥，但必须先被定时器、已有 HTTP 入口或其他合法调用启动 | `ScfTranscodeService.start` 和 `submit` 都先执行 scfClientConfig；只修改函数入口仍不能解除后端要求 |
| 拉取认证 | `pull.js:49–65`：CALLBACK_BASE_URL + `/vod/encoder/scf-pull`，Bearer QRVEO_SCF_POLL_TOKEN | 当前 API 只提供 `/vod/encoder/scf-callback` 的 HMAC 回调 |
| HTTP 唤醒 | `pull.js:20–37`：POST + 派生 HMAC Bearer token + 路径检查；ZIP 不能证明云端已经创建函数 URL | 当前 handler 不解析 HTTP 事件，不能只换一个调用 URL 就接通 |
| 任务执行 / 回调 | `scf-job.cjs:121–169`：按 attemptId / scfBatchId 领取 manifest，Bearer 任务 token，接口 `/vod/encoder/scf-event` | 当前包按 jobId / dispatchId / executionId，x-qrvidea-timestamp + x-qrvidea-signature，接口 `/backend-api/vod/encoder/scf-callback` |
| 存储 | 网站返回临时签名的 sourceUrl / putUrl；函数无需持久 RustFS 密钥 | 当前包使用 QRVIDEA_S3_* 专用 RustFS 身份，自行签名下载/上传 |
| 输出 / 播放 | `scf-job.cjs:225–277`：MP4 和可选雪碧图；未发现 HLS 清单/TS 生成 | 当前包生成 MP4、静态 HLS、封面；后端已有相应播放支持 |
| FFmpeg | index.js 默认调用包内 bin/ffmpeg、bin/ffprobe；启动脚本只给 FFmpeg 设置私有 musl 依赖 | `/opt/bin/ffmpeg`、`/opt/bin/ffprobe`，继续使用现有 Layer |
| “成功”的范围 | `smoke.js` 支持固定 3 秒媒体自测和 mx.qrveo.com 临时签名存储自测；如果实际入口是 smoke.main_handler，不能等同网站任务已接通 | 当前 preflight 只验证配置、Layer 二进制和临时空间，同样不能证明完整业务链路 |

## 建议方案

**保留当前 QRVidea 转码与静态 HLS，只适配成功版本的定时拉取模式，不直接覆盖为旧包。**

目标链路：

```text
网站上传 → Redis 持久任务
                    ↑
已有定时器 → 云函数 → 带认证请求领取任务
                    ↓
             原视频下载 → FFmpeg → RustFS → HMAC 回调 → 落库/审核/播放
```

必须配套修改，不能只改函数代码：

1. API 的任务派发支持显式 pull 模式；此模式不要求 CAM 调用密钥，但仍严格校验业务回调密钥。
2. 增加认证的领取接口，复用现有 Redis CAS、全局并发、租约和重试；在 pull 模式禁用原 Invoke 派发，保留结果落库和超时恢复。不要从旧 List 直接 LPOP 后丢失任务状态。
3. 函数增加 Timer 入口/包装器，领取后调用现有转码逻辑；保留大小/时长限制、清理、幂等和失败回调。无需为了复用拉取模式更换现有 Layer 或删除 HLS。
4. 为 QRVidea 自己的函数核实可用触发通道。如果已有定时器，可以使用同样的每分钟拉取模式；如果没有，则需有权限的账号为新函数单独配置。旧函数只作为代码参考，不修改其代码、定时器或 CALLBACK_BASE_URL。
5. 验证真实视频完成、同一分钟并发触发不重复编码、领取响应丢失可恢复、回调重试不重复落库、发布后手机播放。

如果 QRVidea 自己的函数没有可用定时器/允许业务访问的已有 HTTP 入口，同时用户没有相应创建权限和 CAM 调用身份，**代码无法凭空产生合法的自动启动通道**；仍需一次针对性授权。无需把子账号升级为管理员，但必须有该资源实际所需的权限。可让有权限的账号仅为 videa-hls-transcode-v2 创建一个定时器；网站无需因此拿到全账号管理员密钥。

新建开放函数 URL 也需要配置权限，且须实现业务认证；它不是当前无权限情况下可以默认使用的方案。

## 当前待确认

- 已确认成功函数执行方法为 pull.main_handler；用户明确旧函数仅供参考。
- 待确认 videa-hls-transcode-v2 自己是否已有定时器，或已有函数 URL 及其鉴权方式。
- 当前两个函数的实际配置和运行日志尚未通过账号或控制台独立读取。截图仅证明旧函数定时器启用，不证明新函数、网络或真实视频已成功。

## 官方依据

- [Invoke 接口：Event 异步调用](https://cloud.tencent.com/document/api/583/17243)
- [定时触发器：由平台定时异步调用函数](https://cloud.tencent.com/document/product/583/9708)
- [函数 URL：须单独配置且绑定版本/别名](https://cloud.tencent.com/document/product/583/96099)
- [函数 URL 鉴权：CAM 与开放访问的区别](https://cloud.tencent.com/document/product/583/96100)
