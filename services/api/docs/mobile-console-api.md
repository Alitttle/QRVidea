# 手机版（小程序）相关接口说明（#22984）

> 需求：Teambition #22984【酷播云】简易手机版实现部分二维码功能和用量、续费预警
> 决策：根 `CONTEXT.md` D1–D20；实现契约：`docs/execution-plan.md`
> （§10 为第一轮计划变更，**§11「D15 最终形态」是提醒扫描与发送的唯一契约**，取代 §5.3 与 §10.3）

本文档登记本期在 `polyv-cuplayer-node` 新增/变更的接口与配置（仓内规矩：新增或修改 api 接口后更新 `docs/`）。

## 1. 小程序登录两条路

- **有 `loginId`（扫 PC 码）**：握手仍走 Java `do-login` / `progress/update`；登录成功后调 node `GET /auth/login/weixin/progress/get` 取 `{ token }`（与新后台轮询同一接口）。
- **没有 `loginId`（自己打开小程序）**：`POST /auth/login/weixin/applet-token`（下文第 2 节）。

## 2. POST /auth/login/weixin/applet-token（新增，无守卫）

小程序（手机版）登录：用 `wx.login()` 的 jsCode 直接换管理端 token（D5 / D6 / T11）。

请求体（`AppletTokenDto`）：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| jsCode | string | 是 | `wx.login()` 返回的临时凭证 |
| code | string | 否 | `getPhoneNumber` 回调的动态令牌，仅 504 后的第二阶段传 |

响应 `data`：`{ token }`（`jwtType: 'manage'`，后续请求放 `x-auth-token` 头）。

statusCode 口径**完全沿用**既有扫码登录 `preHandleWxAppletLogin`：

| statusCode | 含义 |
|---|---|
| 200 | 成功，data.token |
| 500 | 同一 jsCode **并发**重复调用（Redis 互斥锁 `lock:applet-token:{sha256(jsCode)}`，`SET NX EX 30`） |
| 503 | 获取微信 openId 失败 |
| 504 | openId 未绑定账号，需要授权手机号（响应体不含 openId / 手机号） |
| 505 | 获取手机号失败 |
| 506 | 手机号注册过多个账号 |
| 507 | 一键注册失败 |
| 508 | 账号状态异常 |

安全约束（D5 / D17）：

- Redis 锁只做**并发互斥**，且**在 `finally` 里释放**（D17，对齐既有 `wxAppletLogin` 的写法）——
  不再靠 30 秒自然过期，否则同一 jsCode 30 秒内无法重试（网络抖动时体验差）；
- 防重放靠：① jsCode 微信侧一次性（重复 `jscode2session` 会失败）② `SET NX` 的并发互斥；
- 只接受 jsCode / code；响应与日志不落 openId / 手机号 / appSecret。

## 3. GET /cos/get-post-policy（新增，ManageAuthGuard）

小程序 PostObject 直传签名（D3 / D7 / T9）。复用现成 STS 凭证（Redis `STS_CREDENTIAL`）。

响应 `data`：

| 字段 | 说明 |
|---|---|
| host | `https://{bucket}.{endpoint}`，即 `wx.uploadFile` 的 url |
| dir | OSS key 前缀（`uploadvideo/YYYYMMDD/`），policy 用 `starts-with $key` 约束 |
| policy | base64(JSON)，conditions 含 `["content-length-range", 0, maxFileSize]` 与 `["starts-with", "$key", dir]` |
| signature | base64(HMAC-SHA1(policy, STS accessKeySecret)) |
| accessKeyId | 表单字段 `OSSAccessKeyId` |
| securityToken | 表单字段 `x-oss-security-token`（**必传**） |
| expiration | policy 过期时间（不超过 STS 过期时间） |
| maxFileSize | 单文件上限（byte），默认 524288000（500MB），Apollo `upload.applet.maxFileSize` 可覆盖 |

## 3. POST /video/upload 新增可选参数 `uploadClient`（D13）

上传登记接口本身不变（与 PC 同一条链路），只多一个**可选**字段用于标识「哪个端上传的」：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| uploadClient | `'web' \| 'applet'` | 否 | 不传 / `web` = PC 网页（`upload_video_queue.uploadType` 记 **201** UPLOAD_WEB_ALIYUN_CHUNK，既有行为不变）；`applet` = 小程序（记 **218** UPLOAD_API_VOD_MINIAPP_SDK） |

- **不新增枚举值、不改 vod-core**（D13）：218 是 vod-core `net/polyv/enumeration/UploadType.java` 里现成的
  `UPLOAD_API_VOD_MINIAPP_SDK`（`vod_miniapp_sdk_v1`）；node `src/common/type.ts` 只是镜像（已加注释指向权威源）。
- 已知取舍：粒度上区分不了「点播小程序上传 SDK」与「酷播云小程序自实现 PostObject 直传」，
  但酷播云不使用前者，实际不冲突；将来若需区分，再走「vod-core 加值 + 发版 + 镜像同步」。
- 小程序侧由 `apis/manage-api.ts` 的 `uploadVideo()` 统一带上，调用方不会漏传。

## 4. 观看链接 viewUrl（D8 / T13 / D14）

**D14：已砍掉独立的 `GET /video/view-url` 对外路由**（少一个对外端点 = 少一处要测/要审/要维护）。
观看链接**只**从 `GET /video/get-video-list` 的列表项 `viewUrl` 字段拿；
`ViewUrlService`（`src/video/view-url.service.ts`）作为**内部服务**保留，给列表组装 viewUrl 用。

链接规则与 PC `cuplayer-admin/src/tools/common.ts` 的 `getViewLink` 完全一致：

- vid 不含 `_` 时补首字符（`${id}_${id.charAt(0)}`）；
- 自定义域名 `custom_domain.status = enabled` 且有 alias → `https://{alias}/front/video/view?vid={vid}`；
- 否则 `https://{config.playerWatchDomain}/front/video/view?vid={vid}`
  （dev/test = `develop-3-my.polyv.net`，pre/prod = `go.plvideo.cn`）；
- **不含** `entry=qrcode`。

列表项解析失败时降级为不带 `viewUrl` 字段（不影响列表接口本身）。

小程序二维码页（`pages/qrcode/qrcode`）因此有两条路径：① 列表页跳过来时直接带 `viewUrl` 参数；
② 上传成功页只有 vid 时，从视频列表里按 `video_pool_id` 找 —— 刚登记的视频要等 Java 定时任务
把队列落成 `video_pool` 行才会出现在列表里，找不到就提示「视频正在处理中，请稍后重试」。

## 5. GET /notification/applet-config（新增，ManageAuthGuard）

小程序订阅消息配置（D12）。templateId 由 Apollo `notification.applet.templateId` 下发，小程序不硬编码。

响应 `data`：`{ enabled, templateIds: string[], tip, page }`。模板未配置时 `enabled=false`、`templateIds=[]`，小程序不应调 `wx.requestSubscribeMessage`。

## 6. worker 定时任务（仅 worker 3011，D19 + D20 单阶段）

`src/worker/corn.ts` 里是**一个** cron（`timeZone: 'Asia/Shanghai'`）：

| cron | 方法 | 做什么 |
|---|---|---|
| `0 3 * * *`（凌晨 03:00，系统低峰） | `scanAndSendUsageAndExpireNotifications` → `NotificationService.scanAndSendDailyNotifications()` | **扫描 + 发送一次做完**：stream 取集合 → 每批 ≤100 批量取 PCS → 精判 → 命中即发 → 写 `notification_log` 终态 |

> D20 已**作废**上一版的两阶段（03:30 只扫描写 `pending` / 09:00 只发送）与 `cc_user` SQL 粗筛。
> Operator 的理由（原话）：「不要早上9点，直接晚上凌晨3点执行，并发送就行了，不用分两个cron了。
> 凌晨3点通知，早上起床看也一样」——微信服务通知默认不响铃，凌晨送达不影响休息。

流程（计划 §11）：

1. **集合（D19）** = cuplayer 库 `user` 表 `status = 'NORMAL' AND openId IS NOT NULL AND openId <> '' AND lastLoginTime` 在近 180 天内（Asia/Shanghai），
   用 TypeORM `QueryBuilder.stream()` **一次流式扫完**（`ORDER BY openId ASC`；走 `uidx_openId`；
   **不再** `openId > :cursor` + `take/LIMIT` 分页）。流里按批大小 20 攒批，
   经 `pipeline` + `Transform` 处理（异步 callback 自动反压，避免全量进内存）。
   有 openId 的正常账号实测 16,080，其中近 180 天登录过的约 589（2026-09-23）。更早或 `lastLoginTime` 为空的不进扫描。
   ⚠️ **不从点播库 `cc_user` 起手**（那是点播全量账号，不是酷播云账号）；`cc_user` 只在
   legacy 回退与取套餐名时按 id 映射。
2. **批量取资源状况（D20）**：`user.userId` **就是** PCS 的 `customerId`（= `union_user.unionid`）→ **零映射**；
   每批 ≤**20** 个 id 调 `GET /v1/customer/item-state-detail`（`customerIds` 逗号拼接；业财侧上限 100，单次只打 20，避免 5 秒超时），
   `SPACE` 与 `TRAFFIC` **各一轮**。按近 180 天约 589 个账号、每批 20，大约 60 次外呼/天。
   新增的批量能力（只**新增**，单个版行为一字未动）：
   - `PCSApiClient.getMultiResourceItemStateDetail(unionIds, resourceCode)` → `Map<customerId, PscApiResponseData>`；
   - `UserResourceAvailableService.getMultiSpaceItemState(users)` / `getMultiFlowItemState(users)` /
     `getMultiResourceItemState(users, resourceCode)` → `Map<userId, ResourceItemState>`
     （结构照抄 `vod-core` 的 `MultiUserResourceAvailableService`：批量今日变动量 + 批量 PCS 快照 + 逐个 `resolveResourceItemState`）；
   - `UnionUserManager.getVodUserIdsByUnionIds(unionIds)` → `Map<unionId, vod_userid>`（`getCcUserId` 的批量等价）。
3. **回退**：PCS 未返回某账号、或单账号解析异常 → 该账号走 legacy
   （`union_user` → `cc_user` → `resolveLegacyResourceItemState`），**不影响整批**；
   整批不可用 → 该批全走 legacy，并发钉钉告警（`src/common/alarm.ts`，**10 分钟抑制**：
   Redis `SET pcs_multi_item_state_alarm:{resourceCode} NX EX 600`，且只在 preRelease/production 发，不刷屏）。
   批量路径**不写** `pcs_item_state:{userId}{resourceCode}` 单账号缓存（凌晨缓存本来就是冷的，TTL 只有 600 秒）。
4. **精判（D9 口径不变）**：到期走 `src/resource-check/remaining-days.util.ts` 的 **+1 天整天差**
   （与 `main-info` 同源，命中 30 / 15 / 7 天）；流量走 `used / total` **总口径**（≥80% → `flow_80`，
   ≥95% → 当天**只发 `flow_95`**）；`pendingPackage` 有值 → **只跳过到期**（记 `skipped_pending_package`），
   **流量照发**，判定调 `resolveMainInfoPendingPackage`（D16 唯一真源
   `src/resource-check/pending-package-main-info.util.ts`，支付侧 `pending-package.util.ts` 一字未动）。
5. **命中即发**：批内按 `expire_7 > expire_15 > expire_30 > flow_95 > flow_80` 排序后逐条发送
   （**不需要全局排序**——优先级只在「同一账号同一天命中多条」时有意义，而同一账号的多条命中必然在同一批）；
   发送走 `live-api-cloud` 的 `POST /inner/v3/applet/subscribe-msg/send`（Java 侧用 `getStableAccessToken` 代发，D4）；
   签名只带 `timestamp` + `sign`，**不带 signatureNonce**（G4 已撤回）。
6. **写终态记录**：一次命中一行，`status` ∈ `sent` / `failed_no_quota`(43101，**只记录不重试**) /
   `failed_other`(20004 与其它错误) / `skipped_no_openid` / `skipped_pending_package` / `skipped_no_template`。
   **没有 `pending` 中间态、没有 `payload` 快照列**（单阶段在同一次执行内内存里就有数据）。
   幂等：唯一键 `(userid, type, trigger_date)`，同一天重复执行任务不会重复发送（撞键 1062 静默跳过）。
   Apollo 模板 ID 未配置时：照常扫描判定并记 `skipped_no_template`，**不调微信、不报错刷屏**。

建表 SQL：`db/notification-log.sql`（cuplayer 库）。文件末尾附了「若已按上一版（含 `payload` / `pending`）建过表」
的迁移语句（`DROP COLUMN payload` + 同步 `status` 列注释 + 清理历史 `pending` 行）。

> ⚠️ 上线前需在测试环境 `EXPLAIN` 一次集合查询（`user.openId` 有唯一索引、`status` 无索引）：
> 确认走 `uidx_openId` 范围扫而不是全表扫。本期**不新增复合索引**（属 DDL 变更，需审批）。

## 7. Apollo 新增 key（appId `polyv-cuplayer` / cluster `default` / namespace **`application`**）

> 本服务订阅：`application`、`backend.vod-datasource`、`backend.vod-common`、`backend.aliyun`。  
> 本期提醒 / 上传 key 推荐放在 **`application`**（与 portal 默认页一致）；放在 `backend.vod-datasource` 同样会被同一套 key 白名单消费。

| key | 默认值（代码硬编码） | 说明 |
|---|---|---|
| `upload.applet.maxFileSize` | 524288000 | 小程序上传单文件上限（byte） |
| `notification.applet.templateId` | 空（= 不发送） | 微信公共模板「账户余额提醒」的 template_id |
| `notification.applet.keywordMap` | `{}` | 微信 keyword → 业务字段名映射，JSON |

代码里已带监听 case 与默认值（`src/common/apollo/index.ts`），**先代码后配置**；未配置时测试环境也能跑通。

`notification.applet.keywordMap` 可用的**业务字段名**（代码不绑定具体 keyword，模板定了只改配置不发版）：

| 提醒 | 可用字段 |
|---|---|
| 到期（`expire_30/15/7`） | `accountName`、`packageName`、`remainingDays`、`expireDate`(YYYY-MM-DD)、`balance`(**数字**：剩余天数)、`tip`(「剩余N天，YYYY-MM-DD到期」)、`notificationType`(「套餐到期提醒」) |
| 流量（`flow_80/95`） | `accountName`、`packageName`、`flowUsed`、`flowTotal`、`flowAvailable`、`flowPercent`、`balance`(**数字**：已用百分比)、`tip`(「流量已用N%」)、`notificationType`(「流量预警」) |

已核实模板（编号 30792）配置例：

```json
{
  "thing4": "packageName",
  "amount1": "balance",
  "thing3": "tip"
}
```

`templateId`：`fnAaCNpVGrGfApB3Nf56EZ0hA7NUU-0c9W8_pxR-9rU`。  
注意：`amount1`（账户余额）只能是数字，不能填「剩余N天」「12.5GB」；单位/说明放在 `thing3`（温馨提示）。  
（字段值超 20 字符会被渠道截断，避免微信 47003；`keywordMap` 里**不要**映射 openId / 手机号，代码也不会下发这些字段。）

## 8. 🔴 产品事实：本期提醒覆盖率上限 = **11%**（不是缺陷，必须写进验收口径）

**只有 16,080 / 144,943 ≈ 11% 的正常账号可能收到到期/流量提醒。**

| 指标（Operator 2026-09-09 在 cuplayer 库实测） | 值 | 占比 |
|---|---|---|
| `user` 表总账号 | 148,265 | — |
| `status = 'NORMAL'` | 144,943 | 97.8% |
| **`NORMAL` 且 `openId` 非空（= 本期扫描集合）** | **16,080** | **11.1%** |

为什么是这个上限（两个乘在一起的渠道固有约束）：

1. **必须有 `openId`**：订阅消息的 `touser` 就是小程序 openId，没它根本发不出去。
   `openId` 只在微信扫码登录/注册时写入（PC 扫码登录的补绑分支与一键注册都写），
   大量老账号是邮箱注册 + PC 账号密码登录，从未微信扫码 → 没有 openId。
2. **必须有订阅额度**：小程序**一次性**订阅消息 = 「1 条消息 = 1 次用户点击授权」（D12），
   用户要在「查询套餐」触点手动允许过；无配额发送返回 `43101` → 记 `failed_no_quota`，**不重试**、不上短信兜底。

因此上线后「**大部分客户没收到提醒**」是**预期行为**，不是 bug：

- 这些账号在 `notification_log` 里**不会有任何行**（根本不在扫描集合里），排查时不要按「表里没记录 = 漏扫」理解；
- openId 是**动态获得**的：客户一旦扫码登录或用手机版，第二天的扫描自然纳入，不存在永久漏掉；
- 提高覆盖率只有两条路：① **产品引导**（引导扫码登录 / 用手机版 / 在「查询套餐」触点订阅）
  ② **换渠道**（短信或服务号模板消息，本期已排除，见 D12 / D9 第 5 条，留第 2 期由运营按实际送达率决定）。

验收建议：PM 验收提醒功能时用**有 openId 且点过订阅**的测试账号，不要用随机老账号。

## 9. GET /cos/get-material-post-policy 扩展 type=html（D40 / D41 / WS7）

原接口仍禁止 `video`。新增：

| query | 说明 |
|---|---|
| type | 原 `image\|audio\|pdf`，新增 **`html`**（超级二维码草稿/发布 HTML） |
| hasDate | `Y`（默认，草稿）\| `N`（发布）。**仅 type=html 生效**；image/audio/pdf 始终带日期 dir，上限不变 |

`dir` 必须走现有 `getMaterialDir(ccUserId, hasDate === 'Y')`：

- `hasDate=Y` → `{ccUserId}/uploadmaterial/YYYYMMDD/`
- `hasDate=N` → `{ccUserId}/uploadmaterial/`（无日期，发布 `index.html` 覆盖写）

`type=html` 的 `content-length-range` 上限 **2MB**（2097152）。host 仍是 `cuplayer-material` 桶。

客户端拼 key（与 PC `custom-page-oss.ts` 一致，本接口只签 dir 前缀）：

- 草稿：`{dir}custom-page/{pageId}/draft-{md5(html)}.html`
- 发布：`{dir}custom-page/{pageId}/index.html`（`hasDate=N`）

小程序出码用 custom-page 列表/详情已有的 **`fullHtmlUrl`**（观看域）+ `GET /custom-domain/current` 换 alias（与 PC `resolveCustomPageShareUrl` 相同）+ `GET /video/barcode?url=`。不新增 `shareUrl`。

## 10. GET /column-form-template/pending-review-columns（信息审核收件箱）

小程序首页「信息审核」拉当前账号下已开启审核、且仍有待审的专栏。

响应 `data`：`{ list: [{ columnId, columnName, pendingCount }], totalPending }`。

单条通过/拒绝仍用已有 `POST /column-form-template/record/:recordId/review`（记录必须属于当前账号）。详情与待审队列用 `GET /column-form-template/record/:recordId`、`GET /column-form-template/:columnId/records?status=0`（专栏必须属于当前账号）。字段说明见 `docs/专栏信息登记功能接口文档.md` 第 12.1 节。

## 11. 小程序复用的已有接口（专栏出码、播放概况、改标题）

本期不新增接口，小程序直接调用管理端已有能力（均已有 `ManageAuthGuard`）：

| 小程序入口 | 已有接口 | 说明 |
|---|---|---|
| 我的专栏：二维码 / 复制链接 | `GET /video-column/list`、`GET /custom-domain/current`、`GET /video/barcode` | 仅 `shelfStatus = 1` 可分享。复制链接为 `{观看域或自定义域名}/column/{rid}`；二维码同一地址再加 `entry=qrcode`。正式接口用 `https://watch.52player.net`，测试和开发者工具用 `https://test-watch.cuplayer.com` |
| 首页今日 / 昨日播放 | `GET /overview/playback/today` | 只用 `todayViews`、`yesterdayViews`。失败时首页显示「—」，不阻断套餐和用量 |
| 上传成功、我的视频改标题 | `POST /video/modify-video-base` | 只传 `{ videoPoolId, title }`，不传 `ext`。标题去空白后最长 40 字。标题落库后清理 HLS 预览缓存；缓存接口超时只记日志，不把本次保存打成 500 |
| 上传成功、我的素材改标题 | `PUT /material/:materialId` | 只传 `{ title }`。标题去空白后最长 200 字；同账号同类型重名自动追加序号唯一化（排除自身，D10） |

