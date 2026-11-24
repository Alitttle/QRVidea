# QRVidea 云函数转码全流程部署指南

> 适用版本：2026-11-12 的 `scf-pull` 方案。
> 目标：把原来跑在服务器 Docker 里的 FFmpeg 编码器，替换为腾讯云 SCF 函数 `videa-hls-transcode-v2`，同时不把腾讯云调用密钥和 RustFS 长期密钥放进函数。
>
> 本文只描述本项目的真实实现，不包含任何密钥、密码或带签名的 URL。文中 `<...>` 需要在你的终端或控制台里自行填写。

---

## 0. 一句话结论

网站上传视频后，API 把“待转码任务”写进 Redis；云函数由**每分钟一次的定时器**唤醒，主动调用网站的**拉取接口**领取任务，拿到**10 分钟有效的预签名下载/上传地址**，在函数里用 FFmpeg 生成 MP4 + HLS + 封面，再通过**HMAC 签名回调**告诉 API“完成了”；API 校验存储对象大小后把视频状态改为“待审核”。

整条链路不需要：

- 不需要后端保存腾讯云 SecretId/SecretKey（没有 CAM 调用权限也能跑）；
- 不需要把 RustFS 的 AccessKey/SecretKey 配进云函数；
- 不需要函数直接访问服务器内网的 RustFS。

---

## 1. 运行架构

### 1.1 原来的链路（Docker 本地编码）

```
浏览器上传
  → API：创建上传任务、校验额度
  → RustFS：浏览器直传原视频（vod-upload 桶）
  → API：addVideo() 读取视频元数据（ffprobe）
  → Redis：写入待编码队列
  → encoder-worker 容器：从 Redis 取任务
  → 服务器本机 FFmpeg：转码 MP4 / HLS / 封面
  → RustFS：worker 上传产物（vod-mp4 桶）
  → API：回写视频状态 → 待审核
```

问题：转码吃 CPU/内存，服务器只有约 2 GB 内存，跑编码器会拖垮网站；扩容也只能加服务器。

### 1.2 现在的链路（SCF 拉取模式）

```
浏览器上传
  → API：创建上传任务、校验额度
  → RustFS：浏览器直传原视频（vod-upload 桶）
  → API：addVideo() 读取视频元数据，生成清晰度档位
  → Redis：ScfTranscodeService.submit() 写入任务（queued）
       （不再有 Docker worker）
                    │
       腾讯云定时器（每分钟）│
                    ▼
  SCF videa-hls-transcode-v2 被 Timer 事件唤醒
  → POST https://videa.qrveo.com/backend-api/vod/encoder/scf-pull
       （HMAC 签名，requestId 幂等）
  → API 从 Redis 原子领取一个任务（queued → invoking → running）
  → 函数回调 claim，拿到任务详情
  → 函数向 API 申请“下载授权”
  → API 返回 10 分钟有效的 RustFS 预签名 GET URL
  → 函数下载原视频到 /tmp
  → /opt/bin/ffprobe 校验时长/大小
  → /opt/bin/ffmpeg 逐档生成 MP4（faststart）
  → 再用 MP4 生成 4 秒分片的 HLS 和封面
  → 每上传一个产物，向 API 申请 10 分钟有效的预签名 PUT URL
  → RustFS 收到文件（vod-mp4 桶）
  → 函数回调 complete（签名）
  → API 调度器核对对象大小/清单/封面
  → MySQL：视频状态改为“待审核”
                    │
        平台超管审核通过 │
                    ▼
              观看页可播放
```

### 1.3 各组件职责

| 组件 | 职责 | 为什么不能省 |
| --- | --- | --- |
| 浏览器 / 商家后台 | 上传原片、查看状态、生成二维码 | 业务入口 |
| API（NestJS） | 任务创建、额度校验、拉取/回调鉴权、任务状态机、产物核验 | 唯一可信的调度与记账中心 |
| Redis | 保存 SCF 任务状态、租约、并发槽、幂等结果 | 函数是无状态的，必须有一个跨调用持久的状态机 |
| MySQL | 视频、上传队列、用户、试用额度 | 业务数据 |
| RustFS | 保存原片和转码产物（私有桶） | 媒体存储 |
| Nginx 网关 | 把公网 `/vod-upload`、`/vod-mp4` 原样转发到 RustFS | 函数在腾讯云，访问不到服务器回环地址 |
| SCF 函数 | 执行 FFmpeg/FFprobe，下载、转码、上传、回调 | 弹性算力，替代本机 worker |
| 定时器 | 每分钟触发一次，让函数主动领取任务 | 子账号没有 CAM Invoke 权限，函数不能由 API 主动调用 |
| 平台超管 | 审核通过后视频才可公开播放 | 内容治理 |

---

## 2. 关键设计：为什么这样做

### 2.1 为什么用“定时拉取”而不是“API 调用函数”

腾讯云 SCF 的常规用法是后端调用 `Invoke` 接口，把任务推给函数。但这需要后端持有腾讯云 CAM 凭证（SecretId/SecretKey），并且该子账号要有 `scf:InvokeFunction` 权限。本项目当前子账号没有这个权限，也联系不到管理员授权。

因此改成：

- 函数自己“上班”：定时器每分钟触发；
- 函数调用网站的 `scf-pull` 接口领任务；
- 网站用 HMAC 签名验证“来的确实是我们的函数”，不依赖腾讯云身份。

代价：

- 新视频最多等待约 1 分钟才开始转码；
- 即使队列为空，函数每分钟也会被调用一次（有少量调用费用）；
- 领取任务靠函数主动，API 侧不再主动派发。

如果以后拿到 CAM 权限，可以改回 `SCF_DISPATCH_MODE=invoke`，代码保留了两套模式。

### 2.2 为什么函数不保存 RustFS 密钥

如果函数直接持有 RustFS 的 AccessKey/SecretKey，一旦函数配置或日志泄露，攻击者就能读写整个存储桶。

现在的做法：

- 函数只保存一个回调密钥（HMAC），不保存存储密钥；
- 每次需要读原片/写产物时，函数向 API 申请**预签名 URL**；
- 预签名 URL 只有 10 分钟有效；
- URL 只在“已领取的任务”上下文中签发；
- 下载 URL 限定为这个任务的原片 key；
- 上传 URL 限定为这个任务的输出路径（MP4、HLS 分片、封面），且签了 `Content-Length`，不能用来传别的文件或超大文件。

这样即使函数环境泄露，攻击面也小得多。

### 2.3 为什么回调要 HMAC 签名

`/scf-pull` 和 `/scf-callback` 是公网接口，不能靠“只有函数知道网址”保密。每个请求都带：

```text
x-qrvidea-timestamp: 10 位秒级时间戳
x-qrvidea-signature: HMAC-SHA256(secret, "qrvidea-scf-v1\n" + timestamp + "\n" + 规范化 JSON)
```

API 侧校验：

- 密钥至少 32 字符；
- 时间戳与服务器时间相差不超过 **300 秒**（防重放窗口）；
- 签名必须是 64 位十六进制；
- 用 `timingSafeEqual` 比较，避免时序攻击。

签名覆盖完整请求体，所以攻击者不能改任务 ID、进度或产物清单。

### 2.4 为什么任务状态放 Redis，还要这么多字段

函数可能被重复触发、超时、被杀、并发执行。API 用 Redis 保存任务状态机：

```text
queued → invoking → running → applying → succeeded
                     │            │
                     └→ queued（失败重试，最多 3 次）→ failing → failed
```

- `requestId`：函数每次拉取生成一个 UUID，API 把“这个 requestId 领到了什么”缓存 600 秒；HTTP 响应丢失后重试同一个 requestId，不会领到第二个任务。
- `dispatchId`：一次派发/领取的身份；回调必须匹配，防止旧执行覆盖新执行。
- `executionId`：真正开始执行的实例身份；同一个任务并发执行时只有一个能 claim 成功。
- `attempt`：失败次数，最多 3 次。
- 租约 `deadline`：函数崩溃后，API 在租约过期后把任务重新排队。
- 并发槽 `SCF_MAX_CONCURRENT=1`：当前只允许一个任务同时转码，避免 2 GB 服务器和函数额度被打满。

这些机制在 `services/api/src/encoder/scf-transcode.service.ts` 里实现，Redis 操作用 Lua 脚本做 compare-and-set。

### 2.5 为什么 HLS 用 4 秒分片、MP4 加 faststart

- `-force_key_frames expr:gte(t,n_forced*4)`：每 4 秒强制一个关键帧；
- `-hls_time 4`：HLS 分片按 4 秒切；
- 两者对齐后，播放器拖动进度时能更快定位到分片，不会出现“拖了但画面卡住”；
- `-movflags +faststart`：把 MP4 的 `moov` 元数据移到文件头，浏览器可以边下边播，不用等整个文件下载完。

### 2.6 为什么网关必须原样转发 Host、URI、查询串

RustFS 使用 AWS Signature V4 校验预签名 URL。签名里包含：

- 请求的 Host；
- 完整的对象路径（`/vod-upload/...`、`/vod-mp4/...`）；
- 查询参数（`X-Amz-Signature` 等）。

如果 Nginx 把 `/vod-upload/key` 改写成别的路径，或者把 Host 改成 `127.0.0.1:43900`，签名就会失效，RustFS 返回 403。

所以线上配置是：

```nginx
location ~ ^/(vod-upload|vod-mp4|vod-material)(/|$) {
    proxy_pass http://127.0.0.1:43900;
    proxy_set_header Host $http_host;
    proxy_request_buffering off;
    proxy_buffering off;
    client_max_body_size 500m;
}
```

`Host $http_host` 保留客户端看到的 `videa.qrveo.com`，与 API 生成签名时使用的公网地址一致。

---

## 3. 部署前检查清单

在腾讯云控制台确认：

| 项目 | 本次实际值 | 说明 |
| --- | --- | --- |
| 函数名 | `videa-hls-transcode-v2` | 复用现有函数，不新建 |
| 地域 | 硅谷 `na-siliconvalley` | 控制台里显示“硅谷”，API 参数是 `na-siliconvalley` |
| 命名空间 | `default` | |
| 运行环境 | Node.js 18.15 | |
| 内存 | 3072 MB | FFmpeg 需要 |
| 执行超时 | 7200 秒 | 长视频留余量 |
| 临时存储 | 0.5 GB | 免费版上限；100 MB 单文件够用，但不要同时处理多个大文件 |
| 层（Layer） | 现有 FFmpeg Layer | 提供 `/opt/bin/ffmpeg`、`/opt/bin/ffprobe` |
| 触发方式 | 定时触发器 `qrvidea-transcoder-poll-1m` | Cron `0 */1 * * * * *`，即每分钟第 0 秒 |
| 函数 URL | 不需要 | 拉取模式不依赖公网入口 |

---

## 4. 分阶段部署步骤

以下步骤按“先兼容、后切换、再验收”的顺序。每一步都说明**做什么、怎么做、为什么**。

### 阶段 0：备份与回滚材料

**做什么**

- 记录当前 API 镜像、配置、容器状态；
- 保留上一版函数 ZIP（`previous-function.zip`）；
- 记录当前 Nginx 配置和 RustFS 桶策略。

**为什么**

任何一步失败都要能回到“网站还能上传、还能看旧视频”的状态。本项目脚本已经自动做了大部分备份：

- API 环境备份：`releases/scf-pull-20261112-r1/api-environment.private.json`
- 回滚 Compose：`activation.rollback.json`
- 发布状态：`state.json`、`activation-state.json`

### 阶段 1：发布“兼容 API”

**做什么**

把带有 `scf-pull`、`scf-callback` 接口和新媒体授权逻辑的 API 镜像发布到服务器，但**先不切换编码方式**。

在服务器上（你自己终端里执行，密码只在终端输入）：

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u stage-pull.py stage 2>&1 | tee stage-pull.log'
```

**为什么**

- 先让 API 认识新接口，才能让函数来拉任务；
- 此时编码方式仍是 `legacy`，旧视频和旧上传不受影响；
- 脚本会校验镜像、备份环境、健康检查，失败自动回滚。

成功标志：

```text
API_STAGED
PULL_API_STAGED
FUNCTION_CONFIG_READY
```

同时生成 8 项函数环境变量到受限文件：

```text
/home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1/private/function.env
```

这个文件里的回调密钥和 API 使用的是同一个，不能在两边不一致。

### 阶段 2：上传函数代码

**做什么**

在腾讯云控制台：云函数 → 硅谷 → `videa-hls-transcode-v2` → 函数代码：

1. 提交方法选择“本地上传 ZIP 包”；
2. 上传 `services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip`；
3. 执行方法填 `index.main_handler`；
4. 保留 Node.js 18.15、3072 MB、7200 秒和现有 FFmpeg Layer；
5. 点击“部署”。

**为什么**

- ZIP 根目录必须是 `index.js`，否则会报 `entryFile did not find in code or layers`；
- 不能只把 `index.js` 粘到在线编辑器，因为它依赖 `lib/` 目录；
- 执行方法必须与入口文件一致，否则函数无法启动。

成功标志：函数状态为“正常”。

### 阶段 3：配置函数环境变量

**做什么**

函数配置 → 环境变量，填 8 项（推荐 `presigned` 模式）：

| 变量 | 示例值 | 作用 |
| --- | --- | --- |
| `QRVIDEA_STORAGE_MODE` | `presigned` | 用 API 签发的短时 URL 读写存储，不保存 RustFS 密钥 |
| `QRVIDEA_CALLBACK_BASE_URL` | `https://videa.qrveo.com` | 函数回调 API 的公网地址 |
| `QRVIDEA_CALLBACK_SECRET` | `<与 API 一致的 64 位十六进制>` | HMAC 签名密钥，必须与 API 的 `SCF_CALLBACK_SECRET` 完全一致 |
| `QRVIDEA_TEMP_DIR` | `/tmp` | 函数临时目录，必须是绝对路径 |
| `QRVIDEA_MAX_INPUT_BYTES` | `104857600` | 单文件上限 100 MiB，与试用额度一致 |
| `QRVIDEA_MAX_DURATION_SECONDS` | `3600` | 函数侧硬上限；试用业务上限仍是 180 秒 |
| `QRVIDEA_MAX_EXECUTION_SECONDS` | `6900` | 给 7200 秒执行超时留 300 秒余量 |
| `QRVIDEA_FFMPEG_THREADS` | `2` | 控制并发线程，避免 3072 MB 内存被吃满 |

**为什么**

- `presigned` 模式不需要 RustFS AccessKey/SecretKey；
- 回调密钥必须两边一致，否则函数拉取/回调都会 401；
- 100 MB 和 180 秒的限制要与 API 的试用规则一致，否则会出现“API 允许但函数拒绝”或反过来；
- 临时目录 `/tmp` 是 SCF 唯一可写目录。

不要使用旧的 `scf.env.example`（S3 模式，需要 RustFS 密钥）；本次使用的是 `presigned.env.example`。

### 阶段 4：云端预检

**做什么**

在函数代码页的“测试事件”里填入：

```json
{"operation":"preflight"}
```

点击“测试”，再点请求 ID → 查看日志。

**预期结果**

```json
{"status":"ready","node":"v18.15.0","ffmpeg":"ffmpeg version ...","ffprobe":"ffprobe version ...","tempFreeBytes":542113792,"maxInputBytes":104857600,"maxDurationSeconds":3600,"note":"Layer/configuration check only; network and real transcode are not verified"}
```

**为什么**

- 验证环境变量能被读取；
- 验证 Layer 里的 FFmpeg/FFprobe 真的能执行；
- 验证 `/tmp` 有足够空间；
- 它**不验证**公网网络、签名和真实转码，所以后面还要做真实视频。

如果报 `MISSING_QRVIDEA_*`，说明环境变量没保存成功或名字写错。

### 阶段 5：切换后端编码方式

**做什么**

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u activate-pull.py enable 2>&1 | tee activate-pull.log'
```

**为什么**

- 把 API 的 `VOD_ENCODER_BACKEND` 从 `legacy` 改成 `scf`；
- 把 `SCF_DISPATCH_MODE` 设为 `pull`；
- 设 `SCF_MAX_CONCURRENT=1`；
- **只重启 API 容器**，不启动本机编码 worker；
- 切换前备份环境，健康检查失败自动恢复 `legacy`。

成功标志：

```text
SCF_PULL_ENABLED: API healthy; no CAM credentials or local encoding worker
```

此时 API 健康检查应为 200，旧视频仍能正常播放。

### 阶段 6：启用定时器

**做什么**

云函数 → `videa-hls-transcode-v2` → 触发管理 → `qrvidea-transcoder-poll-1m` → 启用。

Cron 为：

```text
0 */1 * * * * *
```

即每分钟第 0 秒执行一次。

**为什么**

- 这是拉取模式的“心跳”；
- 没有它，上传后的任务会一直停在“转码中”；
- 它不需要 CAM 调用权限，也不需要函数 URL。

启用后，即使队列为空，函数每分钟也会调用一次 `scf-pull`，返回 `{"status":"idle"}`，这是正常的。

### 阶段 7：验证空队列拉取

**做什么**

在函数测试事件里执行：

```json
{"operation":"pull"}
```

**预期结果**

```json
{"status":"idle"}
```

**为什么**

这一步同时验证了四件事：

1. 函数能访问公网 `https://videa.qrveo.com`；
2. TLS 正常；
3. `QRVIDEA_CALLBACK_SECRET` 与 API 的 `SCF_CALLBACK_SECRET` 一致；
4. API 确实运行在 `scf/pull` 模式。

如果返回 `SCF_PULL_UNAVAILABLE`，是网络或证书问题；如果 401，是密钥不一致；如果 `INVALID_PULL_RESPONSE`，是 API 返回格式不对。

### 阶段 8：真实视频端到端

**做什么**

1. 在已登录的商家后台（`https://videa.qrveo.com/app/#/secure/upload`）上传一个 12 秒左右的小视频；
2. 等待定时器在 1 分钟内领取；
3. 观察视频状态从“转码中”变为“待审核”；
4. 在函数日志里确认出现 `downloading`、`encoding`、`completed`。

**为什么**

这是唯一能证明整条链路真正可用的测试：真实文件、真实网络、真实 FFmpeg、真实回调、真实数据库。

注意：

- 试用额度是 3 个码、500 MB、单文件 100 MB、视频 3 分钟、6 次转码、1,000 次扫描；
- 超过额度会返回 `TRIAL_*` 错误，不是函数故障。

### 阶段 9：审核发布与播放

**做什么**

1. 平台超管登录：`https://videa.qrveo.com/app/#/platform-admin/login`；
2. 视频审核 → 通过；
3. 商家后台生成二维码/复制观看链接；
4. 打开观看页，确认视频能播放、能拖动进度。

**为什么**

观看接口只允许 `PUBLISHED` / `AUTO_PUBLISHED` 状态。视频在“待审核”时打开观看页会 **404**，这是设计行为，不是部署失败。

如果还没有平台超管账号，可运行服务器上的初始化脚本（用户名、密码由你在终端输入）：

```sh
ssh -t videa 'sudo python3 ~/csa.py'
```

成功后用该账号登录平台后台审核。

### 阶段 10：自动拉取复测

**做什么**

再上传一个小视频，不做任何手动操作，确认 1–2 分钟内自动完成转码。

**为什么**

阶段 8 可能是手动触发拉取完成的；阶段 10 验证定时器真的在工作，这是生产可用的最后一步。

---

## 5. 验收标准

| 检查项 | 通过标准 |
| --- | --- |
| 函数状态 | 正常，无“更新失败” |
| 预检 | `status=ready`，FFmpeg/FFprobe 版本可见 |
| 空队列拉取 | `{"status":"idle"}` |
| 真实上传 | 视频从“转码中”变为“待审核” |
| 函数日志 | 出现 `completed`，无 `HTTP_403` / `FILE_TOO_LARGE` / `SOURCE_SIZE_CHANGED` |
| 数据库 | 视频封面、清晰度、`scf_job_id` 已写入 |
| 审核发布 | 平台超管可通过，状态变为已发布 |
| 观看页 | 可播放、可拖动、无 404 |
| 自动复测 | 新上传无需手动操作即可完成 |

---

## 6. 故障排查（本次真实遇到过的）

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 部署时 `entryFile did not find in code or layers` | ZIP 根目录没有 `index.js`，或上传了错误文件 | 用 `qrvidea-scf-transcoder.zip`，入口 `index.main_handler` |
| 预检 `MISSING_QRVIDEA_CALLBACK_BASE_URL` | 环境变量没保存或名字错 | 重新导入 8 项变量并保存 |
| 匿名 POST 拉取返回 401 | 正常，签名校验生效 | 不需要处理 |
| 拉取返回 `SCF_PULL_UNAVAILABLE` | 函数访问不到网站，或 TLS 失败 | 检查公网域名、证书、网关 |
| 拉取返回 `INVALID_PULL_RESPONSE` | API 返回格式异常 | 检查 API 版本和 Redis 任务状态 |
| 视频一直“转码中” | 定时器没启用 | 触发管理里启用 `qrvidea-transcoder-poll-1m` |
| 观看页 404 | 视频还是“待审核” | 平台超管审核通过 |
| 上传/播放 403（Nginx HTML） | 网关还在 `return 403` | 部署存储 location 转发配置 |
| 上传返回 501 `virtual-hosted-style` | 裸 POST 没有 bucket 字段，RustFS 无法判断桶 | 正常上传走带 policy 的表单；预签名 GET/PUT 不受影响 |
| 函数日志 `HTTP_403` | 预签名 URL 的 Host/路径被网关改写，或桶策略拒绝 | 检查 `Host $http_host`、URI 和查询串是否原样转发 |
| `FILE_TOO_LARGE` | 文件超过 100 MiB 或函数上限 | 检查试用额度和 `QRVIDEA_MAX_INPUT_BYTES` |
| `SOURCE_SIZE_CHANGED` | 下载到的字节数与 API 记录不一致 | 检查上传是否完整、是否有对象被覆盖 |
| `SOURCE_DURATION_CHANGED` | ffprobe 时长与 API 记录差异超过 1% | 检查源文件是否被替换 |
| `INSUFFICIENT_TEMP_SPACE` | `/tmp` 空间不足 | 降低并发/码率，或提高临时存储 |

---

## 7. 回滚

按影响范围从小到大：

### 7.1 只停止自动转码

在控制台停用定时器 `qrvidea-transcoder-poll-1m`。已上传的视频会留在“转码中”，但不会继续消耗函数调用。

### 7.2 只把编码方式退回本机

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u activate-pull.py rollback'
```

这会把 API 环境恢复到切换前的 `legacy`，保留新 API 和数据库，不删除任何文件或任务。

### 7.3 把 API 退回上一版

```sh
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u stage-pull.py rollback'
```

注意：旧 API 不认识 SCF 静态 HLS，回滚后新转码的视频可能无法播放；旧视频不受影响。

### 回滚时不要做

- 不要删除 Redis 里的 `qrvidea:scf:*` 任务；
- 不要重置试用状态行（`user_config_item` 里的 `qrveo.trial.v1`）；
- 不要直接删除 RustFS 对象；
- 不要在函数和 API 之间单独轮换回调密钥（两边必须同时改）。

---

## 8. 运维注意事项

### 8.1 额度与限制

- 函数并发：1（`SCF_MAX_CONCURRENT=1`）；
- 单文件：100 MiB；
- 视频时长：试用 180 秒，函数硬上限 3600 秒；
- 转码次数：试用 6 次；
- 临时盘：0.5 GB；
- 预签名 URL：10 分钟有效；
- HLS 分片：4 秒。

### 8.2 延迟与成本

- 上传后最多等约 1 分钟才开始转码（定时器周期）；
- 空队列时每分钟一次 `scf-pull` 调用；
- 函数按执行时间和内存计费，3072 MB 属于较高配置，但只在有任务时长时间运行。

### 8.3 日志

- 函数日志：控制台 → 日志查询；
- API 日志：服务器 `docker logs`（需要 sudo），或平台日志；
- 拉取/回调都是无状态 HTTP，失败会重试，日志里不应出现密钥或签名 URL。

### 8.4 安全

- 回调密钥只存在 API 环境变量和函数环境变量；
- RustFS 密钥只在服务器，函数不保存；
- 三个业务桶保持私有；
- 预签名 URL 只对已领取任务签发，绑定路径和大小；
- 平台超管账号独立于商家账号。

---

## 9. 命令速查

```sh
# 1. 发布兼容 API（不切换编码）
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u stage-pull.py stage 2>&1 | tee stage-pull.log'

# 2. 切换为 SCF 拉取
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u activate-pull.py enable 2>&1 | tee activate-pull.log'

# 3. 回滚编码方式
ssh -t -S ~/.ssh/qrvidea-codex.sock videa \
  'cd /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1 && \
   sudo python3 -u activate-pull.py rollback'

# 4. 创建平台超管（交互式，密码在终端输入）
ssh -t videa 'sudo python3 ~/csa.py'

# 5. 查看切换日志
ssh -S ~/.ssh/qrvidea-codex.sock videa \
  'tail -n 20 /home/videaadmin/apps/qrvidea/incoming/scf-pull-20261112-r1/activate-pull.log'

# 6. 外部检查匿名接口
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Content-Type: application/json' \
  -d '{"type":"pull","requestId":"00000000-0000-4000-8000-000000000000"}' \
  https://videa.qrveo.com/backend-api/vod/encoder/scf-pull
# 期望 401

# 7. 外部检查存储路径
curl -s -o /dev/null -w '%{http_code}\n' -I https://videa.qrveo.com/vod-upload
# 期望 S3 XML 403（不是 Nginx HTML 403）
```

---

## 10. 当前实际状态（2026-11-12）

已完成并验证：

- API 兼容版本已发布，`scf-pull` / `scf-callback` 已上线；
- 函数代码、入口、Layer、8 项环境变量已配置；
- 云端预检返回 `ready`；
- 后端已切换 `scf/pull`，健康检查 200；
- 真实视频已通过“上传 → 云函数领取 → 下载 → 转码 → 上传 → 回调 → 待审核”；
- 网关存储路径已转发 RustFS。

待完成：

- 启用定时器（否则新视频会一直“转码中”）；
- 平台超管审核发布 → 观看页播放/拖动验收；
- 自动拉取复测；
- 手机扫码验收与线上稳定性观察。

以上未完成的步骤不影响已有结论：**代码链路已通，剩下的是运营配置与验收。**

## 11. 审核预览和自动内容检测（2026-11-20 代码交付）

上述第 10 节是 11 月 12 日的历史快照。本次已实测新视频自动完成上传、转码并进入待审核；审核通过后的游客播放仍待本轮管理员恢复与验收。

待审核视频在公开页被阻止是预期行为，超管后台应通过受限预览查看内容。已完成后台原生播放器和签名预览的本地修复；尚未发布生产。

另已按“先做内容检测，合格自动发布，存疑转人工”实现腾讯云 VMS 接口、持久化任务、幂等和故障回退，默认关闭。VMS 与 SCF 是独立服务，需要单独确认开通、检测策略和调用权限；现有 SCF/pull 定时器不需要改动。详见 [视频内容检测实施说明](VIDEO_CONTENT_MODERATION.md)。不得把 SCF 转码成功当作内容审核通过。
