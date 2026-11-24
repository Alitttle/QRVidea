# QRVidea 云函数转码交接（2026-11-12）

## 接手目标和当前停止点

用户准备换另一个 agent 接手，要求先完成交接。本 agent 已停止服务器部署操作；**尚未将网站编码选择切到 SCF**。

目标：将重型 Docker FFmpeg Worker 替换为既有腾讯云 SCF，保留异步调用、回调、失败恢复、任务幂等和原播放权限。不是重建网站，不是删除全部 Docker 服务。

用户最新要求的三步：核对旧 Worker/Redis/RustFS/数据库 → 配置网络和权限 → 部署正式函数并真实视频联调。第一步源码核对完成，正式代码和包已提供，第二步实际权限配置仍未闭环。

**当前两个关键阻碍：**

1. RustFS 专用身份脚本已上传、生产模拟测试通过，但没有取得实际执行成功日志。用户之前提供的提示符是本机 WSL `user10349@localhost`，在本机执行远端 `/home/videaadmin/...` 路径会失败。不能将“已执行”回复当作存储已配置的证据。
2. 用户明确表示无权查看腾讯云 API 密钥、无权创建定时触发器，且**目前联系不到管理员**。后端自动 Invoke 尚无可用 CAM 调用身份。不要再次假定用户有管理员权限，也不要承诺可通过改代码绕过授权。

## 本地工作区与约束

- 源码：`C:\Users\10349\Documents\GitHub\QRVidea`。
- 本次交接核实分支 `fix/prelaunch-security-single-domain`，HEAD `3a486ee`。
- 交接前 `git status --porcelain` 有 **345 条**工作区记录（含未跟踪目录记录，不是文件总数）。大量修改继承自前期修复。**不要 reset、clean、覆盖工作区、commit 或 push。**
- API 规范：`services/api/AGENTS.md`；GitNexus 本会话不可用，用户已明确允许“人工调用链审计、影响清单、专项测试”替代后继续。已有审计见 `docs/SCF_TRANSCODING_VALIDATION.md`。如果新 agent 有 GitNexus，可以正常使用。
- 用户授权修复和部署现有项目；不要新建/重建同名 SCF、重装 Layer、迁移数据库或改付费配置。
- 密钥不进代码、Git、聊天或工具输出。受限服务器文件可保存凭证，但不要 `cat` 到 agent 工具回包中。
- 本次新写：`deploy/scf/prepare-storage.py`、`test_prepare_storage.py`；更新了两份 SCF 文档。没有在这轮修改 API 业务代码或 MySQL schema。

## 已核对的旧模块与新接口

完整表格见 `docs/SCF_TRANSCODING.md` 的“原 Docker 模块核对”。

| 组件 | 源码 / 结构 |
|---|---|
| API 上传编码入口 | `services/api/src/encoder/encoder.service.ts`，`startEncodeFromQueue/addVideo/startEncoderJob` |
| 旧 Redis | `encode-queue.service.ts`：List `cuplayer:encode:queue`，API RPUSH；Worker BLPOP。Set `cuplayer:encode:running` |
| 原 Worker | `services/encoder-worker/src/queue-consumer.ts` → `app.ts` → `startPushVideo.ts`；fluent-ffmpeg，默认并发 1 |
| 原 Docker FFmpeg | `services/encoder-worker/Dockerfile.private` 中安装；Compose `deploy/docker/docker-compose/docker-compose.yml` 的 encoder-worker |
| 原存储 / 回调 | Worker `cos.ts`；`config/index.ts` 使用 `CALLBACK_BASE_URL=http://api:3000` 覆盖历史域名，Bearer 回调 |
| RustFS API | `services/api/src/storage/rustfs.provider.ts`，S3 path-style，video/mp4/material 逻辑桶 |
| MySQL | `video/entity/video_pool.entity.ts`：`upload_video_queue` 主键 videoPoolId；`video_pool_0…9/a…z` 按用户首字符分表；`video_log.entity.ts` 主键 video_pool_id + br |
| SCF 调用 | `encoder/scf.client.ts`：TC3 签名 Invoke，`InvocationType=Event`，事件只有 jobId/dispatchId |
| 新持久任务 | `encoder/scf-transcode.service.ts`：`qrvidea:scf:job:*`、ready/due/slots、active 去重；先保存结果再落库 |
| SCF 回调 | `encoder/scf.controller.ts`、`scf.protocol.ts`，HMAC 认证，claim/heartbeat/complete/fail |
| 完成落库 | `EncoderService.completeScfJob` 核对对象、幂等更新 ext/scf_job_id、等待审核；保留所有者编辑及已发布状态 |
| 播放 | 新静态 HLS 沿用媒体票据、发布/密码/试用校验；旧视频仍依赖 nginx-vod |

API 仍保留轻量 FFprobe 与试用额度检查；云函数承担重型编码、HLS 打包和封面。Redis、MySQL、RustFS、API 仍保留。

## 正式函数、入口和部署包

- 既有函数 `videa-hls-transcode-v2`；namespace `default`。
- 正确硅谷地域码 **`na-siliconvalley`**，不要沿用用户早期误写的 ap-siliconvalley。
- 用户报告 Node.js 18.15、3072 MB、7200 秒。异步执行能力、临时盘和实际 Layer 状态尚需控制台核实。
- 保留现有 Layer：`/opt/bin/ffmpeg`、`/opt/bin/ffprobe`。
- 入口 **`index.main_handler`**。
- 正式源代码 `services/scf-transcoder/index.js` 和 `lib/`，**零运行时第三方依赖**。
- ZIP：`services/scf-transcoder/artifacts/qrvidea-scf-transcoder.zip`，8688 bytes；根目录 index.js、package.json、lib/。
- ZIP SHA256：`f9c9eb2b852160aa16a322a87640d9ff5aa27687a27683b4dab212c59becaab0`。
- 控制台单文件版：`services/scf-transcoder/artifacts/index.single.js`，22855 bytes。
- 单文件 SHA256：`f5ecb5dff6b46bbddce7b3704d0107e62b17905f04e641f798669a9ffaeb2a17`。
- 生成脚本：`scripts/package.js`、`scripts/bundle.js`；单文件隔离测试 `scripts/test-console.js`。
- **用户已说“已部署”**，但属于手动部署报告；本 agent 未独立确认当前控制台代码版本/入口，不要声称真实函数已跑通。
- 旧函数备份：用户提供 `C:\Users\10349\广告素材\墨西哥出海\videa-hls-transcode-v2.zip`；root index.js，旧包 SHA256 `bc44782dc1d89bac4d769ad7d174b563d6f798df0e248a4beb8d2453a25e0d87`，远端 incoming 中备份为 previous-function.zip。**不要把旧测试包当正式包重新上传。**

函数实现：HTTPS S3 SigV4 下载（限制大小）、白名单容器/协议 FFprobe、串行 H.264/AAC MP4 + 6 秒 VOD HLS + JPEG，分片先于清单上传、临时目录清理。每次 executionId 使用独立输出前缀，重复事件依赖后端原子领取防重。

## 生产实际状态与安全边界

- 网站 `https://videa.qrveo.com`，SSH alias `videa`，用户 videaadmin，IP `43.153.37.18`。
- 腾讯 OS / Python 3.6 / Docker 26；约 2 GB RAM。**不要在生产构建镜像或安装编译依赖**，已有发布采用离线产物组装。
- Compose 项目 `qrvidea_monorepo`；基础 MySQL/Redis 项目 `qrvidea_exp2gb`；Docker 网络 `qrvidea_exp2gb_experiment`。
- 当前兼容 API 发布目录：`/home/videaadmin/apps/qrvidea/releases/scf-20261112-r1`。
- incoming：`/home/videaadmin/apps/qrvidea/incoming/scf-20261112-r1`。
- stage-api.log 已独立读到 `API_STAGED: new callback available; SCF NOT enabled; other services unchanged`。
- 编码选择仍 `VOD_ENCODER_BACKEND=legacy`。worker / encoder-worker 上次核实未启动。**不要据此声称当前旧编码可正常消费新任务**；切换前还需核对队列积压。
- 兼容 API 中已生成随机回调密钥。root 私有文件 `state.json`、`api-environment.private.json`、`compose.release.json`、`compose.rollback.json` 在上述 release 内（目录 700 / 文件 600）。不要打印或重新生成不同密钥。
- RustFS 内部 `http://rustfs:9000`；对外 **`https://videa.qrveo.com` 根路径**，保留 Host 和 path-style S3 签名。
- 源桶 `vod-upload`；输出桶 `vod-mp4`；其他素材 `vod-material`；均私有。
- 回调 URL `https://videa.qrveo.com/backend-api/vod/encoder/scf-callback`。
- API staging 后已验证：内网健康 200；官网、后台 200；空 JSON 匿名回调 401；公网健康按 IP 限制 400；匿名管理、裸 HLS 和私有素材 403。外部 7 项记录 `deploy/scf/public-verification.json`。这些不等于腾讯云真实编码成功。
- 保留 nginx-vod 服务给旧视频。已有 SCF 视频后，整体退回不识别 staticHls 的旧 API 会使其播放失败；优先只回滚编码选择，保留兼容读取能力。

### 2026-11-12 控制台复核

- 以现有子账号 `videa@100019907941` 只读核对腾讯云函数，确认函数为硅谷 `default` 下既有 `videa-hls-transcode-v2`，状态正常，类型为 Event 函数，运行环境 Node.js 18.15，入口 `index.main_handler`。
- 已核实 3072 MB、7200 秒、异步执行和状态追踪已启用、公网访问已启用；临时存储仍为 **0.5 GB**。现有 Layer 为 `ffmpeg-bin:3`，支持 Node.js 18.15。不要重新安装或替换 Layer。
- 函数当前环境变量为**空**；历史测试日志显示旧代码抛出 `MISSING_SCF_S3_ENDPOINT`。现已确认腾讯云把 `SCF_` 前缀保留给平台变量，函数端自定义变量已改为 `QRVIDEA_*`；必须重新打包并部署后，再配置新变量。该日志不代表环境变量、网络或真实转码已经完成。
- 打开函数配置编辑时控制台出现 CAM 权限错误，当前子账号至少缺少 `cfs:DescribeCfsServiceStatus`；该错误不能解释为配置已保存，也不能假定其拥有 `scf:UpdateFunctionConfiguration`。环境变量写入必须由有权限的管理员或补齐权限后完成，不要通过匿名 URL、关闭鉴权或新建函数绕过。
- 本机重新执行 SCF 单测 **10/10**；函数端变量改为 `QRVIDEA_*`，回调只保存基础地址以满足 64 字节限制；重新生成 ZIP 为 8688 bytes，SHA256 `f9c9eb2b852160aa16a322a87640d9ff5aa27687a27683b4dab212c59becaab0`，单文件版 SHA256 为 `f5ecb5dff6b46bbddce7b3704d0107e62b17905f04e641f798669a9ffaeb2a17`。

## 网络和权限：不要混在一起

1. **SCF → 自建 RustFS**：用独立 RustFS 用户，不是腾讯云 COS 权限。只 GetObject `vod-upload/*`、PutObject `vod-mp4/*`，不导出 root 存储密钥。
2. **后端 → SCF**：当前实现从环境变量取 CAM 调用凭证，授予单个既有函数的 `scf:InvokeFunction`。模板 `deploy/scf/cam-invoke-policy.template.json` 中主账号 UIN 必须核实替换。CVM 网络可达不代表有调用权限。
3. 当前代码直接 Invoke(Event)，**无需定时触发器**，也未实现定时拉取任务。不要给用户一个 Cron 就声称可接入。
4. `SCF_QcsRole` 默认配置角色不等于已启用运行角色。若考虑 CVM 实例角色替代静态调用密钥，须先核实是否确实绑定角色并补齐凭证链；当前代码不能据此声称已支持。
5. 不要新建匿名 Function URL / 网关以绕过权限。用户目前联系不到管理员，只能明确标记自动派发受阻；可继续环境和 Layer 预检。

## RustFS 准备脚本：接手后第一项

源码 `deploy/scf/prepare-storage.py`，测试 `test_prepare_storage.py` 已更新到 `QRVIDEA_*` 变量版本；本轮本机 Python **8/8** 通过。更新后的服务器版本尚未上传或执行，不能把旧摘要当作当前版本：

```text
80176d43d89aa03c9ddf2232d16e65e98ace060f7d17dfe1966a3d8413c0fdf9 prepare-storage.py
b646cf65e4ae66030051decdac463a1135d52a2bb0fad71f6f07bf5e92143289 test_prepare_storage.py
```

脚本读取当前 API 的实际环境；生成/复用 root 私有的 storage-identity.private.json，使用既有 `vod-private/s3mc:0.0.60` 管理 RustFS。只在独立 qrvidea-scf-preflight 前缀写少量测试对象，验证公网签名读/写、结果一致、其他桶拒绝列举、原视频桶拒绝写。**不改数据库、不重启 API、不切换 SCF**。

所有探测通过后：

- 生成 `/home/videaadmin/apps/qrvidea/incoming/scf-20261112-r1/private/function.env`（700 目录、600 文件，videaadmin 可读）。
- root 私有诊断 `release/storage-prepare.private.log`，状态收据 `release/storage-receipt.json`。
- 终端仅输出 STORAGE_READY 或 STORAGE_NOT_READY 及非敏感状态。
- 如果 RustFS 当前版本不支持 mc admin policy/user 操作，可能失败；未取得真实操作成功证据。失败时检查安全诊断，**禁止改用 root 存储密钥作为捷径**。

最新给用户但**尚未收到执行结果**的命令（在本机 WSL 运行）：

```bash
ssh -t videa 'cd /home/videaadmin/apps/qrvidea/incoming/scf-20261112-r1 && sudo python3 -u prepare-storage.py 2>&1 | tee prepare-storage.log'
```

sudo 密码只能用户自己输入。先确认是否已经执行/读取安全状态日志，避免盲目重跑。用户可只回复 STORAGE_READY / STORAGE_NOT_READY 行，不发密钥。

## 函数环境变量和下一步顺序

确切 13 项见 `services/scf-transcoder/scf.env.example` 和主部署文档。生成的 private/function.env 使用 `QRVIDEA_*` 自定义变量，其中 `QRVIDEA_CALLBACK_SECRET` 与当前 API 的 `SCF_CALLBACK_SECRET` 一致，`QRVIDEA_S3_ACCESS_KEY` / `QRVIDEA_S3_SECRET_KEY` 使用专用 RustFS 身份。不要把示例 CHANGE_ME 当真实配置。

更新包：`deploy/scf/artifacts/function-env-20261112.zip`，SHA256 `e89cfc69dd18f8337599580142e2eeb6c78b4a2642e371a671be6792787cc839`。上传到 `incoming/scf-20261112-r1/` 后，先用 `python3 apply-function-env.py private/function.env --code qrvidea-scf-transcoder.zip --dry-run` 预检；确认后再去掉 `--dry-run`，通过同一子账号 API 密钥更新环境变量与代码包，并回读验证。脚本只输出变量数量和 RequestId；是否需要管理员仍取决于该子账号策略是否已允许 `scf:GetFunction`、`scf:UpdateFunctionConfiguration` 和 `scf:UpdateFunctionCode`。

1. 核实上述存储脚本实际执行结果；失败先定位。未授权管理员操作不能替用户输入 sudo。
2. 让用户在自己的终端读取受限 function.env 并填到腾讯云函数配置；不要将文件内容发到聊天，也不要用工具截图含密钥的页面。
3. 核实既有函数代码和入口，保留 Layer；控制台测试 `{"operation":"preflight"}`，记录 node、ffmpeg、ffprobe、tempFreeBytes。**该预检不验证公网网络或实际视频**。
4. 等待合法 CAM 调用身份。用户当前无权限且联系不到管理员，是实际前置条件，不要重复索取密钥或谎称已解决。
5. 身份可用后，`deploy/scf/save-invoke-credentials.py` 可在用户终端通过 getpass 隐藏录入，保存 root 私有文件，不启用 SCF。不要在聊天粘贴 SecretId / SecretKey。
6. 再准备受控切换：确认旧 Redis queue/running 和数据库处理中任务；保留所有状态，不清空、不重复扣试用次数；全局并发先 1，确认无双路编码。
7. 启用 VOD_ENCODER_BACKEND=scf 等变量后，真实网站上传 → SCF Invoke/claim → FFmpeg → RustFS → 回调落库 → 审核发布 → 实际业务二维码 → 手机游客播放和跨分片拖动。记录 jobId / FunctionRequestId，才能认定迁移成功。

## 已验证与未验证

本轮新执行：本机 Python 发布脚本测试 **16/16**；其中存储脚本服务器 Python 3.6 **7/7**，上传 SHA256 比对一致。存储真实操作未确认。

前序记录（不是本轮重新全部运行）：

- Node.js 18.15.0 官方容器正式函数行为测试 10/10；单文件隔离版同样 10/10。
- API/worker 构建通过；API 四组 28 项含真实 Redis 7 项通过，后来三组 21 项重跑通过。
- 离线 API 1434 个编译文件 SHA256 核对通过；stage-api 脚本本机及生产七项通过；凭证保存脚本两项通过。
- 隔离 RustFS + 本地真实 FFmpeg 带/不带音轨两例，各 7 秒、两档、10 个输出对象；验证 HLS seek、封面、回调和清理。**不是腾讯云现有 Layer 实测**。
- 全量 API 旧记录为 252 组通过 / 16 组失败；2052 项通过 / 4 项失败 / 1 项跳过，与当时基线相同失败集合。本轮没有重跑全量，**不能说全站测试全部通过**。

未完成：RustFS 真实授权结果、函数实际版本/环境/Layer/临时盘、CAM 调用、生产切换、真实视频/手机闭环、并发与故障生产验收。

## 工具与连接注意

- WSL：Ubuntu / user10349，用户一般 `wsl` 后 `ssh videa` 输入密钥口令登录。
- 前序 ControlMaster socket `/home/user10349/.ssh/qrvidea-codex.sock` 反复消失。交接时最新 agent SSH 请求已认证失败，**不要假定连接可用**。
- 若用户重建连接，先 `ssh -S ... -O check videa` 或小型只读命令核实。不要反复要求重连却不校验上传结果。
- 读取 SSH 日志需区分本机 `user10349@localhost` 和远端 `videaadmin@...`。给用户远端操作最好提供含 `ssh -t videa '...'` 的完整命令。
- 若使用电脑控制，先读 computer-use 技能。此前用户按过 Escape 中止自动操作，并自行部署；不要直接接管用户输入，勿读取含授权 token 的完整 CloudStudio URL 或含密钥截图。
- 本机 Python：`C:/Users/10349/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`；Windows npm 需 `npm --node-options=` 避免继承 node-options 问题。
- 生产 Python 3.6，unittest mock 使用 `call[0]`，不要 `.args`；不使用新版本专有语法。

参考文档：`docs/SCF_TRANSCODING.md`、`docs/SCF_TRANSCODING_VALIDATION.md`。

官方依据：

- [用户指定的新手指引](https://cloud.tencent.com/document/product/583/54786)
- [Invoke / Event 异步调用](https://cloud.tencent.com/document/api/583/17243)
- [SCF CAM 策略和资源串](https://cloud.tencent.com/document/product/583/47934)
- [RustFS IAM 与 root / 独立用户](https://docs.rustfs.com/en/security-compliance/iam)
