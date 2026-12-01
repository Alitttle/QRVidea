# QRVidea 视频审核预览与自动内容检测

## 当前交付边界

2026-11-20，预览修复随 `review-moderation-20261120-r2` 上线，官网、管理端、API 和媒体服务健康检查通过。用户反馈详情仍无法加载，服务器随后确认缺少 `video_review_log` 并补建，字段检查通过。实际视频播放仍待超管复测。腾讯云视频内容安全尚未启用，当前仍由平台人工审核。

当前发布策略：QRVidea 私有部署在 `QRVIDEA_MODERATION_ENABLED=false`（或未设置）时，SCF 与本地编码器完成转码后直接发布为 `PUBLISHED(60)`，视频管理可生成二维码，游客按现有观看权限打开。启用内容检测后，SCF 继续采用下述检测流程，本地编码器仍交人工审核。云部署继续使用原来的审核流程。

新策略从 API/Worker 更新后完成的转码任务开始生效。已有待审核记录保留原状态，已有驳回或禁播记录不会因回调重试自动上架。概览的临时文件分享继续独立于正式视频发布流程。

## 审核预览修复

- `GET /backend-api/super-manager/video-review/list` 和 `GET /backend-api/super-manager/video-review/:videoPoolId` 的 `coverUrl` / `playbackUrl` 改为 15 分钟的受限媒体链接，由现有 `SuperAdminGuard` 验证平台身份后签发。商家令牌与游客不能获取这些链接。
- 后台用原生视频播放器打开 `playbackUrl`，支持播放、进度跳转、全屏和手机内联播放。加载失败可刷新重新取预览链接。关闭详情时移除播放器，并忽略迟到的详情响应。
- `watchUrl` 仍是公开观看链接，待审核视频不会因预览而公开。审核链接属于临时访问凭据，不应转发或放进公开报告。
- 当前 SCF 产物包含 MP4，原生播放器使用 MP4。只有 HLS、没有 MP4 的历史视频仍需单独验证浏览器兼容性。
- 详情响应新增可选 `moderation: {state, reason?, taskId?, updatedAt?}`，展示检测中、转人工、自动发布等状态；无可用结果时明确显示人工审核。

## 自动检测流程与影响范围

`EncoderService.completeScfJob` 完成已验证产物落库 → 视频为 `WAITING_REVIEW(50)` → 按 SCF jobId 幂等入队 → API 内每 30 秒处理最多 5 个任务 → 腾讯云 `CreateVideoModerationTask` → `DescribeTaskDetail` 查询 → 明确通过才事务发布为 `AUTO_PUBLISHED(61)`。

自动检测仍只接 SCF 转码完成入口。关闭开关后，按本文开头的当前发布策略处理后续完成的任务。

- 持久化表：`video_content_moderation`；主键 SCF jobId，保存供应商 taskId、审核策略、处理期限及脱敏证据，不保存预签名 URL、音频转写或 API 凭证。
- 90 秒任务租约防止多个 API 实例重复提交；创建前先保存 `submitting`。进程在供应商创建过程中中断，恢复后交人工，避免不确定重试导致重复计费。
- 任务最长 10 分钟；RustFS 对指定转码 MP4 签发 15 分钟的 HTTPS GET。签名不写日志，不放入接口结果。
- `FINISH + VIDEO + Pass`、所有返回标签无冲突、无错误、且 taskId/DataId/BizType 均与任务一致，才有资格发布。其他结果不发布。
- 发布事务再次锁定任务和视频，检查租约、期限、待审核状态、SCF jobId 和媒体 URL；变更、删除、人工通过/驳回后的任务作废。
- 发布同时更新分片与汇总视频表，写 `video_review_log`（系统审核者），保存检测证据。事务失败不得发布。缓存清理失败保留 `publishing` 状态供重试，不重复发布和记日志。
- 复用了存储签名方法 `RustfsProvider.presignGet`，新增 `publicEndpoint?: boolean`；原有调用默认仍用内网地址。
- 不新增公开检测回调入口；查询采用服务端签名请求，公网不能伪造一条“通过”回调来发布视频。

## 启用前需要确认的云端配置

1. 有权限的账号确认已开通腾讯云**视频内容安全（VMS / VM）**并确认计费。该服务与 SCF 转码不同，开通 SCF 不会自动获得 VMS。
2. 创建适合 QRVidea 商家营销短视频的审核策略，确认开启所需的画面、OCR 和音频检测，并校验西语样本的实际效果。二维码、店名和广告是本项目正常业务，策略需人工确认，不能直接照搬任意广告拦截策略。
3. 后端取得可调用 `vm:CreateVideoModerationTask` 和 `vm:DescribeTaskDetail` 的服务身份；请管理员按最小必要权限授权。拥有部分 SCF 控制台权限不等于拥有 VMS 调用权限。不能通过网站代码绕过 CAM。
4. 在服务器安全配置凭证，不放进聊天、Git、前端、截图和公开报告。若使用临时凭证，需外部安全机制刷新它们并更新服务；本实现不会自动从 CVM 元数据获取或轮换凭证。
5. 验证 VMS 可通过 HTTPS 读取 RustFS 指定对象；检测失败或被网络/WAF 拦截时保留人工审核，不把桶改成公开。

## 环境变量（全部配置在 API 服务，非 SCF）

| 变量 | 用途 | 要求 |
| --- | --- | --- |
| `QRVIDEA_MODERATION_ENABLED` | 自动检测开关 | 缺省关闭；完成准备与联调后设为字符串 `true` |
| `QRVIDEA_VM_SECRET_ID` | VMS 调用身份 ID | 启用时必填；不得复用 RustFS AccessKey |
| `QRVIDEA_VM_SECRET_KEY` | VMS API 签名密钥 | 启用时必填；仅后端持有 |
| `QRVIDEA_VM_SESSION_TOKEN` | 临时调用身份的会话凭证 | 仅临时身份需要，与对应临时 ID/Key 配套 |
| `QRVIDEA_VM_REGION` | VMS 支持的调用地域 | 启用时必填，以 VMS 实际支持地域为准，不照搬 SCF 地域 |
| `QRVIDEA_VM_BIZ_TYPE` | 已确认的审核策略编号 | 启用时必填，3–32 位字母、数字或下划线 |

## 部署与验收顺序

1. 备份当前 API、管理端静态资源、视频数据库和运行配置；保留当前 SCF/pull、存储、支付及邮件配置，网站首页 GSC 验证标记不受本改动影响。
2. 在 `MYSQL_DB_PRIMARY` 对应的主视频数据库执行 `services/api/db/video-review-log.sql` 初始化详情、审核操作和审核历史所需的记录表。启用自动检测前再执行 `services/api/db/video-content-moderation.sql`。已有审核记录表时，检查它是否允许 `reviewer_type='system'` 和 `reviewer_id='tencent-vm'`。
3. 构建并发布 API 和使用同一配置的 Worker，保持 `QRVIDEA_MODERATION_ENABLED=false`。新上传一个测试视频，验证转码完成后为“已发布”，用未登录浏览器扫码播放。
4. 管理员完成 VMS 开通、策略和调用身份配置后，在安全位置配置变量，再启用并重启 API。先只提交一个已授权的合格测试视频，确认真实检测通过、审核日志、状态 61 与游客播放链路。启用后新转码完成的视频会进入此流程，不能把假数据测试当成真实验收。
5. 使用允许的存疑测试样本、模拟无效凭证/供应商错误、超时以及人工并发审核，验证均不会误发布。不要为了测试上传真实违法内容。
6. 关闭自动检测：把开关设为 `false` 并重启 API 和 Worker。已转码并进入审核队列的记录保留原状态，可在原审核台处理。后续转码完成的视频按免审策略发布。回滚程序时保留任务表及审核日志供追溯。

## 本地验证与局限

专项命令（在 `services/api`）：

```sh
node node_modules/jest/bin/jest.js --config jest.config.ts --runInBand --runTestsByPath src/moderation/tencent-video-moderation.client.spec.ts src/moderation/video-moderation.service.spec.ts src/super-manager/video-review/super-video-review.service.spec.ts src/storage/rustfs-object-url.spec.ts src/media/media-access.spec.ts src/encoder/encoder.service.scf.spec.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

专项 6 组 73 项通过，后端类型检查、API 编译和管理端完整构建通过。管理端构建有 4 条包体积与 Sass 弃用警告。本地浏览器验证 11 项通过：实际 Vue 审核组件、12 秒测试视频播放与跳转至第 8 秒、错误刷新、详情请求失败、迟到响应、存疑提示和 390px 布局。接口数据和供应商调用在这些专项测试中使用替身，不能代表真实 VMS、生产数据库事务、线上权限和真机验收。浏览器构建/检查工具与证据位于 `tmp/resume-20261120/`，不是生产依赖。

全量后端结果：273 组中 257 组通过、16 组失败；2,101 项通过、4 项失败、1 项跳过。失败涉及缺失的历史模块/SQL/基线引用及旧测试断言，本次相关专项均通过；详见 `tmp/resume-20261120/audit/full-api-results-20261120.json`，不能标记“全量通过”。

## 官方参考

- [创建视频审核任务](https://cloud.tencent.com/document/api/1265/80017)：服务开通、输入和收费说明。
- [查看任务详情](https://cloud.tencent.com/document/api/1265/80016)：最终状态及 Pass / Review / Block。
- [公共参数](https://cloud.tencent.com/document/api/1265/80022)：VM 的 TC3 签名及临时凭证。
- [子账号授权](https://cloud.tencent.cn/document/product/1265/107542)：权限需有权账号授予。
