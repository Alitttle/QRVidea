# QRVidea：Docker 编码迁移到腾讯云 SCF

## 交付范围与边界

### 2026-11-12 后续调整：子账号定时拉取＋短时签名传输

用户新提供的接入文档作为参考，其“新建函数/Layer、CAM Invoke、失败自动回落本机”不直接执行：本项目已有函数和 Layer，用户没有 CAM 密钥管理权限，且目标是移走本机重型编码。保留 `legacy` 默认开关和人工回滚；不自动启动本机编码，不自动公开未审核原片。

当前推荐部署：API 设置 `SCF_DISPATCH_MODE=pull`，函数设置 `QRVIDEA_STORAGE_MODE=presigned`。函数继续使用 `index.main_handler` 和既有 Layer。平台每分钟 Timer 唤醒函数，函数向公网 `POST /backend-api/vod/encoder/scf-pull` 领取任务；网站不再需要腾讯云 API 密钥。每次调用只领取一个整视频任务。

领取正文 `{"type":"pull","requestId":"随机 UUID"}`，使用下文相同 HMAC 签名头；仅 scf/pull 模式允许。响应 `{status:"idle"}` 或 `{status:"task",event:{jobId,dispatchId}}`。任务租约、全局并发槽和 requestId 映射在同一 Redis Lua 事务提交，映射保留 600 秒；丢失响应重试复用 requestId。仍需 executionId claim，重复执行被拦截。pull 模式不执行 Invoke，保留超时重试与结果落库恢复。

**推荐函数变量以 `services/scf-transcoder/presigned.env.example` 为准，共 8 项**：`QRVIDEA_STORAGE_MODE`、`QRVIDEA_CALLBACK_BASE_URL`、`QRVIDEA_CALLBACK_SECRET`、`QRVIDEA_TEMP_DIR`、`QRVIDEA_MAX_INPUT_BYTES`、`QRVIDEA_MAX_DURATION_SECONDS`、`QRVIDEA_MAX_EXECUTION_SECONDS`、`QRVIDEA_FFMPEG_THREADS`。仅业务回调密钥敏感，须与 API 的 SCF_CALLBACK_SECRET 一致。函数不配置腾讯云密钥或 RustFS SecretKey。下方原 S3 专用身份清单仅适用于兼容的 `QRVIDEA_STORAGE_MODE=s3` 模式。

新增回调动作 `type:"transfer"`：只在已领取、未过期且 executionId 匹配的 running 任务中签发 URL。`operation:"download"` 仅签发数据库任务记录的原片 GET；`operation:"upload"` 附 `key,size`，只允许本次执行的已登记档位 MP4、HLS 清单、封面和受限分片名。URL 为当前公网 HTTPS 的 vod-upload/vod-mp4 对象，有效期 600 秒；PUT 签名绑定 Content-Length，按上传时签发，避免转码耗尽有效期。函数再核对主机和精确对象路径，不跟随重定向，不记录签名 URL。

新 HLS 与强制关键帧均为 **4 秒**；档位仍取既有配置 400/1000/2000 kbps，不放大原片。旧文中的“6 秒”仅反映调整前实现。

部署顺序：发布包含拉取/签名接口的兼容 API（仍 legacy）→配置函数 8 项变量和新版 ZIP→preflight→显式切换 API 为 scf/pull 并健康检查→手动 operation:pull 和真实上传联调→启用 QRVidea 定时器。任何一步未通过都保持定时器关闭。真实视频、手机扫码与故障恢复未验证前不宣布接入完成。

本次将重型视频编码、HLS 打包、封面生成迁往现有 SCF。网站 API、MySQL、Redis、RustFS 和播放权限代理继续使用当前部署方式；API 保留轻量 FFprobe 元数据与试用额度校验。不是把整个网站改成云函数。

代码只有显式设置 `VOD_ENCODER_BACKEND=scf` 才启用新路径；未配置时保留既有编码路径。SCF 配置缺失会拒绝启动，不会暗中退回本地 FFmpeg 编码。API 进程自身负责可靠任务派发，不要求额外启动常驻编码容器或独立 API worker。

现有函数：`videa-hls-transcode-v2`，命名空间 `default`，Node.js 18.15，3072 MB，7200 秒，入口 **`index.main_handler`**。腾讯云硅谷地域代码为 **`na-siliconvalley`**，不是 `ap-siliconvalley`。上线前在控制台核对同名既有函数的实际地域；本实现不会新建/重建函数。

本地验证不能证明已使用真实腾讯云函数、现有 Layer、公网存储或手机扫码播放。生产切换应以本文末尾验收记录为准。

## 原 Docker 模块核对（2026-11-12）

| 部分 | 代码位置 | 当前职责 / 迁移方式 |
|---|---|---|
| 上传与派发入口 | `services/api/src/encoder/encoder.service.ts` 的 `startEncodeFromQueue/addVideo/startEncoderJob` | FFprobe、试用额度、分辨率档位；新分支提交 SCF，原路径仍保留 |
| 旧 Redis 队列 | `services/api/src/encoder/encode-queue.service.ts` | `cuplayer:encode:queue` List，API RPUSH、消费端 BLPOP；`cuplayer:encode:running` Set 登记正在运行的任务名 |
| Docker Worker | `services/encoder-worker/src/queue-consumer.ts`、`app.ts` | 默认并发 1；子进程启动单次任务，将队列字段映射为环境变量 |
| 本地 FFmpeg | `services/encoder-worker/src/startPushVideo.ts`、`Dockerfile.private` | 镜像安装 FFmpeg，由 fluent-ffmpeg 编码；SCF 使用既有 Layer 的 `/opt/bin/ffmpeg` 和 `/opt/bin/ffprobe` 替代重型编码 |
| 旧存储与回调 | `services/encoder-worker/src/cos.ts`、`config/index.ts` | RustFS 私有 S3 上传；Compose `CALLBACK_BASE_URL=http://api:3000` 覆盖旧域名，进度/成功/失败使用 Bearer 回调；SCF 改用独立 HMAC 回调 |
| 原视频存储 | `services/api/src/storage/rustfs.provider.ts` | S3 path-style；逻辑 video 桶对应 `vod-upload`，mp4 对应 `vod-mp4`，material 对应 `vod-material`；函数输出清单/封面与 MP4 同属 `vod-mp4` |
| 上传记录 | `services/api/src/video/entity/video_pool.entity.ts` 的 `UploadVideoQueue` | 表 `upload_video_queue`，主键 `videoPoolId`，记录 userid、文件信息和上传/处理状态 |
| 视频与分档结果 | 同文件 `VideoPoolEntityFactory`；`video_log.entity.ts` | 按用户 ID 首字符定位 `video_pool_0…9/a…z`；`video_log` 以 video_pool_id + br 为联合主键。SCF 完成后更新 ext 中 MP4/HLS/封面和 scf_job_id，按发布策略进入已发布或待审核；不修改 MySQL schema |
| 新持久任务 | `services/api/src/encoder/scf-transcode.service.ts` | `qrvidea:scf:job:*`、ready/due/slots、active 去重；保存结果后再落库，保留重试和跨副本并发限制 |
| 旧播放器 | nginx-vod 与媒体权限代理 | 旧视频继续动态 HLS；新视频使用静态 HLS，保留原发布、密码、试用校验 |

上述为源码调用链核对。生产上次 API 发布记录显示兼容 API 已启动，worker/encoder-worker 未启动、编码选择仍为 legacy；旧队列积压与数据库处理中任务仍须在正式切换前重新核对，不能据源码推断队列为空。

## 链路与产物

```mermaid
sequenceDiagram
    participant Web as 网站上传
    participant API as QRVidea API
    participant R as Redis持久任务
    participant SCF as 既有腾讯云函数
    participant S3 as 私有RustFS
    Web->>S3: 上传原视频
    Web->>API: 确认上传
    API->>API: FFprobe、时长及额度校验
    API->>R: 原子登记任务/去重
    SCF->>API: Timer 唤醒后 HMAC 拉取任务标识
    SCF->>API: HMAC签名领取任务
    SCF->>S3: HTTPS签名下载
    SCF->>SCF: FFmpeg生成MP4、HLS、封面
    SCF->>S3: 签名上传分片，最后上传清单
    SCF->>API: HMAC成功/失败回调
    API->>R: 先保存结果
    API->>API: 核对对象、幂等落库，按策略发布或送审
    Web->>API: 发布后游客持播放票据请求HLS
    API->>S3: 私有签名读取静态HLS
```

输入桶默认 `vod-upload`，输出桶默认 `vod-mp4`，都保持私有。每个任务、每次执行有独立路径：

```text
{owner}/{videoId}/scf/{jobId}/{executionId}/640_360_0.mp4
{owner}/{videoId}/scf/{jobId}/{executionId}/640_360_0.mp4/index.m3u8
{owner}/{videoId}/scf/{jobId}/{executionId}/640_360_0.mp4/seg-00000.ts
{owner}/{videoId}/scf/{jobId}/{executionId}/640_360_0.mp4/cover.jpg
```

每档生成 H.264/AAC MP4、4 秒 VOD HLS、JPEG 封面；无音轨视频保留无音轨。按现有码率梯度选择档位，串行编码并及时删除已上传的本地档位文件。视频方向由 FFmpeg 自动旋转，输出尺寸使用偶数。原视频文件保留。

SCF 静态 HLS 使用与 MP4 同一资源范围的签名票据，后端根据票据中的 `staticHls` 访问 RustFS；既有视频继续走 nginx-vod。游客仍受发布状态、密码、试用到期及当前资源所有者校验约束。清单会重写为受控代理地址，不公开桶或长期签名。

## 云函数环境变量

模板：`services/scf-transcoder/scf.env.example`。在现有函数配置的环境变量中填入，不能打进 ZIP。

腾讯云 SCF 将 `SCF_` 前缀保留给平台内置变量，用户自定义变量不能可靠使用该前缀，因此函数端统一使用 `QRVIDEA_` 前缀。API 进程自己的 `SCF_SECRET_ID`、`SCF_SECRET_KEY` 和 `SCF_CALLBACK_SECRET` 属于容器环境变量，不是 SCF 函数配置，名称保持不变。

| 变量 | 必填/默认 | 用途 |
|---|---|---|
| `QRVIDEA_S3_ENDPOINT` | 必填；本部署候选 `https://videa.qrveo.com` | RustFS 公网 HTTPS 根地址，无路径、查询、内嵌账号 |
| `QRVIDEA_S3_REGION` | `us-east-1` | RustFS 的 S3 签名地域，与存储配置一致，和腾讯云地域不同 |
| `QRVIDEA_S3_INPUT_BUCKET` | 必填；`vod-upload` | 原视频桶 |
| `QRVIDEA_S3_OUTPUT_BUCKET` | 必填；`vod-mp4` | MP4、HLS、封面输出桶 |
| `QRVIDEA_S3_ACCESS_KEY` | 必填、敏感 | 专用 RustFS 用户访问键 |
| `QRVIDEA_S3_SECRET_KEY` | 必填、敏感 | 对应 RustFS 密钥，不是腾讯云 SecretKey |
| `QRVIDEA_CALLBACK_BASE_URL` | 必填 | `https://videa.qrveo.com`；固定回调路径由代码拼接为 `/backend-api/vod/encoder/scf-callback` |
| `QRVIDEA_CALLBACK_SECRET` | 必填、敏感 | 与 API 的 `SCF_CALLBACK_SECRET` 一致，至少 32 字符；建议随机 32 字节编码为 64 个十六进制字符 |
| `QRVIDEA_TEMP_DIR` | `/tmp` | 必须为绝对可写路径，每次调用使用独立子目录 |
| `QRVIDEA_MAX_INPUT_BYTES` | `104857600`，100 MiB | 源文件硬上限；下载同时计数，源文件大小变化也会拒绝 |
| `QRVIDEA_MAX_DURATION_SECONDS` | `3600` | 执行端总时长上限；试用账号仍受后端 180 秒限制 |
| `QRVIDEA_MAX_EXECUTION_SECONDS` | `6900`；允许 60–7000 | 为平台 7200 秒强杀留出清理和回调余量 |
| `QRVIDEA_FFMPEG_THREADS` | `2`；允许 1–8 | 限制编码线程，配合当前 3072 MB 内存 |

标准环境变量单个值不超过 64 字节。回调只保存基础地址，固定路径 `/backend-api/vod/encoder/scf-callback` 由代码拼接；回调密钥使用 64 个十六进制字符。

100 MiB 默认值覆盖当前选定的试用单文件上限。付费账号若需要更大文件，必须结合源文件＋当前档 MP4＋TS 副本及 `/tmp` 实际容量调整，不能只增大内存或上传限制。程序在下载前及每档编码前检查可用磁盘，空间不足回调 `INSUFFICIENT_TEMP_SPACE`。

Node.js 18.15 已具备本实现使用的 `fs.statfs`。FFmpeg Layer 必须包含 `libx264`、AAC、HLS/TS 和 JPEG 支持，并且二进制为当前架构且可执行；本地 FFmpeg 通过不等于线上 Layer 已确认。

## 后端环境变量

模板：`deploy/scf/api.env.example`。仅注入 API；如部署独立 API worker，也要注入相同配置，避免另一条派发路径继续建立本地 K8s 编码任务。

| 变量 | 必填/默认 | 用途 |
|---|---|---|
| `VOD_ENCODER_BACKEND` | `scf` 才启用 | 显式切换编码实现；未设置时保留旧路径 |
| `ENCODER_ENABLED` | 正式环境保持 `true` | 现有上传触发编码开关；本地 `NODE_ENV=local` 默认仍禁用自动编码 |
| `SCF_FUNCTION_NAME` | `videa-hls-transcode-v2` | 现有函数名 |
| `SCF_REGION` | `na-siliconvalley` | 实际函数地域；拒绝误写的 `ap-siliconvalley` |
| `SCF_NAMESPACE` | `default` | 命名空间 |
| `SCF_QUALIFIER` | `$LATEST` | 函数版本或别名；稳定后可改为已发布版本 |
| `SCF_SECRET_ID` | invoke 必填、敏感；pull 不需要 | 仅有该函数调用权限的 CAM 身份 |
| `SCF_SECRET_KEY` | invoke 必填、敏感；pull 不需要 | 对应 CAM 密钥 |
| `SCF_SESSION_TOKEN` | 临时 CAM 凭证才填 | 与临时 SecretId/Key 配套；当前实现不会自动续期，长期凭证留空 |
| `SCF_CALLBACK_SECRET` | 必填、敏感 | 与云函数的 `QRVIDEA_CALLBACK_SECRET` 一致 |
| `SCF_MAX_CONCURRENT` | `1`，允许 1–20 | 多 API 副本共享 Redis 的编码并发限制；先保持 1，验证成本后再调高 |
| `SCF_DISPATCH_MODE` | 默认 invoke；本部署选择 pull | pull 不需要 CAM 密钥；仍必须配置业务回调密钥 |

Redis 使用当前 API 配置，不给 SCF 开放 Redis/MySQL 网络。任务可靠性依赖生产 Redis 持久化、备份及 `noeviction` 或适当的专用容量；Redis 丢失/清空不是本实现可自动恢复的情况。

不要在聊天、Git、浏览器构建变量或日志中粘贴密钥。可在受控服务器权限为 600 的专用 env 文件中配置，再通过现有密钥管理/容器环境注入。不要输出完整 `docker compose config` 或 `docker inspect ...Env` 到共享日志。

## 新回调 API 与幂等规则

内部路由 `POST /vod/encoder/scf-callback`；当前公网前缀为 `/backend-api`。不依赖登录 Cookie/JWT，使用专用 HMAC。

请求头：`x-qrvidea-timestamp` 为秒级时间戳；`x-qrvidea-signature` 为小写 hex HMAC-SHA256。

签名原文：`qrvidea-scf-v1\n{timestamp}\n{canonicalJson(body)}`。JSON 对象键递归排序，数组顺序保留。允许 300 秒时差，生产 API/SCF 必须保持时钟同步。

所有动作均含 `jobId`、`dispatchId`、`executionId`、`type`。动作：

| `type` | 附加字段 | 成功响应及作用 |
|---|---|---|
| `claim` | 无 | `{status:"claimed",job:{...}}`；重复其他实例返回 `busy`，已完成返回 `completed`，失效返回 `stale` |
| `heartbeat` | `progress`，0–99 | `{status:"accepted"}`；只更新处理中记录，不会把成功视频改回处理中 |
| `complete` | `outputs:[{br,size,totalBytes}]` | `{status:"accepted"}`；保存结果后由派发器核对对象并落库，回调成功不等于数据库已更新 |
| `fail` | `code`，安全错误码 | `{status:"accepted"}`；进入重试或最终失败 |

无效认证 401，格式错误 400，过期任务/旧执行身份 409。回调不接受任意文件 URL、所有者、视频号或输出前缀；这些从已登记任务中取。网络异常时函数回调最多尝试 3 次，之后抛错，保留平台失败事件记录。

1. 上传确认通过后，以账号/视频原子去重，Redis 保存任务及有序到期索引，不使用易丢失的先出队再提交模式。
2. 调用 `Invoke`，`InvocationType=Event`。受理成功不是转码成功；HTTP 超时结果未知时复用同一 `dispatchId` 重投。
3. 函数每次生成独立 `executionId`，先原子领取；同一任务仅一个执行实例获得处理权。输出包含执行标识，旧执行不能覆盖新产物。
4. 无领取回调 5 分钟后重试；领取后保留 7320 秒执行租期，覆盖当前 7200 秒平台超时。心跳不无限延长租期。失败或超时最多 3 个编码尝试，每次重试等待 10 秒，重试不再次扣试用转码次数。
5. 成功先存 Redis `applying` 状态，再核对 MP4 大小、清单和封面存在。全部档位元数据用一次数据库 compare-and-set 写入，记录 `scf_job_id`；重放保留已编辑的元数据及已审核/发布状态。没有旧回调重复 `DECR` 问题。
6. 数据库临时故障保留结果，每分钟重试，最长 24 小时后标记失败；最终失败状态落库本身也可重试。完成任务保留 7 天便于排障，活动任务更新保留期。
7. 私有部署关闭内容检测时直接发布，启用检测时先进入“等待审核”。所有输入只从固定私有 S3 端点拉取，FFmpeg 禁用网络协议、限制容器格式、不经 shell 拼命令。日志只记录任务标识和安全错误码。

执行崩溃/平台强杀可能留下未引用的尝试目录，本实现不会自动删除存储对象。后续清理应先核对数据库引用再删除，不能对整个 `scf/` 前缀设置短期自动过期，否则会删除仍在使用的视频。

## 网络与权限

SCF 公网访问开启，RustFS 和 API 均使用公网 HTTPS 即可先不配置 VPC。本次候选地址采用现有单域名，但是否能从实际函数访问，必须通过真实任务验证。不要把 `rustfs:9000`、`api:3000`、`127.0.0.1` 等容器内地址传给云函数。

Nginx 需要允许 `/vod-upload` 和 `/vod-mp4` 的带签名 S3 GET/PUT，并保留原始 `Host`、路径和查询；鉴权由私有 RustFS 执行。仓库候选配置为 `deploy/nginx/storage-locations.videa.conf`。未签名对象请求仍应 403。回调路径需要允许公网 POST，不能套登录跳转、站点测试 IP 白名单或缓存。

权限分开配置：

- **后端调用 SCF**：CAM 身份授予该函数的 `scf:InvokeFunction`，资源限制为当前账号/地域/命名空间/函数。可使用腾讯云控制台对既有函数生成的资源标识，避免手写错误的 qcs 资源串。不要使用全账号管理员密钥。
- **SCF 访问 RustFS**：创建独立 RustFS 用户，至少允许 `s3:GetObject` 对 `arn:aws:s3:::vod-upload/*`，`s3:PutObject` 对 `arn:aws:s3:::vod-mp4/*`；不需要开放桶为 public，也不需要 COS 全权限。测试前后确认专用权限足够。
- **函数角色**：`SCF_QcsRole` 是默认配置角色，不等于已经启用了运行角色。当前函数访问自建 RustFS 使用上表独立凭证，不要求额外授予腾讯云 COS 权限；若以后读取云上密钥服务，须单独确认运行角色和最小策略。

推荐的 pull 模式不使用 CAM Invoke。2026-11-12 已在 QRVidea 自己的函数中创建 `qrvidea-transcoder-poll-1m` 定时器，周期 `0 */1 * * * * *`，当前保持禁用；旧成功函数及其定时器未修改。控制台已实际验证当前子账号可创建该定时器，先前“无权创建”的口头报告不再作为当前状态。兼容的 invoke 模式仍需要有调用权限的 CAM 身份，网络可达不等于已获授权。

`deploy/scf/prepare-storage.py` 在既有生产发布目录中创建函数专用 RustFS 身份，验证公网签名 GET/PUT、结果一致性、其他桶不可列举和原视频桶不可写。全部通过后生成 `incoming/scf-20261112-r1/private/function.env`，目录 700、文件 600，仅服务器操作用户可读；脚本不会重启 API、切换编码选择或修改腾讯云权限。专用身份保存在 root 私有目录，重跑复用原身份，不轮换未知凭证；探测对象只写入独立 `qrvidea-scf-preflight/` 路径。失败时不导出新配置，诊断日志仅 root 可读。该检查从 CVM 经公网入口发起，SCF 端实际网络仍需真实调用验证。

## 部署步骤：只更新现有函数

1. 在腾讯云 **硅谷 / default** 打开既有 `videa-hls-transcode-v2`，核对地域、事件函数类型、异步执行已启用、7200 秒、3072 MB、Node.js 18.15、Layer 版本及临时盘容量。保留旧代码包、现有配置和 Layer 关联作为回滚材料。不要导出含明文环境变量的完整配置到 Git。若异步执行不符合当前已报配置，先查明，不运行 CreateFunction。
2. 从仓库根运行 `node services/scf-transcoder/scripts/package.js`，上传 `services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip`。ZIP 根目录应能看到 `index.js` 和 `lib/`。将入口设为 **`index.main_handler`**，保存部署；保持原 Layer 不变。不要启用网页 HTTP 触发器代替事件调用。
3. 按 `scf.env.example` 配置云函数环境变量。RustFS 和回调密钥通过安全渠道生成/注入，不放代码。若控制台配置编辑受 CFS 权限影响，可在服务器使用 `apply-function-env.py private/function.env --code qrvidea-scf-transcoder.zip`，通过子账号 API 密钥调用 `UpdateFunctionCode`、`UpdateFunctionConfiguration` 并回读验证；先加 `--dry-run`。
4. 控制台测试事件 `{"operation":"preflight"}`：核对 `node`、两条二进制版本及 `tempFreeBytes`。此事件不调用 API、不证明网络已通；不能填一个假视频 URL 代替实际任务。
5. 核实兼容 API 发布结果，并准备两个端一致的回调密钥和 CAM 调用身份。2026-11-12 已发布兼容 API，回调匿名 POST 返回 401，编码仍为 legacy；续查既有状态，不盲目重复部署。仅上传函数 ZIP 不会改变网站编码方式。
6. 切换前核对旧 Redis `cuplayer:encode:queue`、`cuplayer:encode:running` 和数据库中的处理中视频。旧队列不自动搬迁；先让旧任务完成，或逐项登记后从网站重试对应视频。不要清空队列或重复注册试用转码额度。
7. 停止现有 `encoder-worker`，为 API（以及存在的独立 API worker）注入 `api.env.example` 中的真实值，启动新 API。并发先为 1。`deploy/scf/compose.scf.yml` 可作为现有 Compose 最后一个覆盖文件；`QRVIDEA_SCF_ENV_FILE` 指向服务器上权限受限的绝对 env 文件路径。它为编码容器添加 `legacy-encoder` profile，但不会自动停止已经运行的旧容器，必须执行现有项目的 `stop encoder-worker`。只对实际存在的服务应用对应覆盖项，保留原项目名、网络、数据卷、端口、license 挂载及原 env 文件。不要直接用仓库基础 Compose 替换当前线上定制配置，不执行 `down -v`。
8. 真实上传并验收下列链路，记录任务 ID、SCF 请求 ID、耗时、对象键和结果。成功后才扩大输入上限/并发。网站旧视频的动态 HLS 仍依赖 nginx-vod，不能直接删除该服务。

回滚：先停止新任务入口，等待/核对已提交 SCF 任务；保留新 API 的静态 HLS 读取能力，恢复旧编码选择和旧 worker 处理后续视频。**仅把 API 整体回滚到不认识 `staticHls` 的老版本会使新发布的 SCF 视频播放失败。** 不自动迁移新任务到旧 Redis 队列，不删除新对象或原视频。旧 worker 如按需恢复，明确启用 `legacy-encoder` profile；SCF 未完成任务先登记处理，避免两条路径同时编码同一视频。

## 上线验收清单

| 检查 | 完成证据 |
|---|---|
| 现有函数与 Layer | 控制台实际地域、异步执行、入口、Node/二进制版本、临时空间；不泄露密钥 |
| 网站提交 | 测试账号上传实际视频后出现 `scf-job-submitted` 日志与持久任务；原 Docker 编码进程未运行 |
| 云端编码 | SCF 日志同一 jobId/executionId 下载→编码→completed；平台事件成功 |
| 存储 | 各档 MP4、至少一个 TS、含 ENDLIST 的清单和 JPEG；未签名请求仍 403 |
| 回调落库 | 任务 `succeeded`，数据库状态符合发布策略，所有档位静态 URL 和封面正确 |
| 游客扫码 | 审核发布→真实业务 QR→手机无登录播放，跨分片拖动到后半段、封面和声音正常 |
| 安全与试用 | 未发布/密码错误/试用到期不能公开读取；升级后按原策略恢复 |
| 故障 | 重复提交/重复回调不重复扣次数；函数失败、缺凭证、API/Redis 临时故障能留痕恢复 |
| 并发与成本 | 两条视频遵守全局并发，记录 3072 MB 执行耗时和公网流量后再调配额 |

## 官方依据

- [SCF Invoke：Event 异步调用、参数和返回](https://cloud.tencent.com/document/api/583/17243)
- [SCF 地域列表：na-siliconvalley](https://cloud.tencent.com/document/api/583/17238)
- [SCF 异步执行能力](https://cloud.tencent.com/document/product/583/51519)
- [SCF 临时存储空间](https://cloud.tencent.com/document/product/583/113039)
- [SCF 角色与策略：配置角色/运行角色](https://cloud.tencent.com/document/product/583/47933)
- [S3 SigV4 请求签名](https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html)
