# 去除 Java 相关接口依赖 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 `polyv-cuplayer-node` 与 `cuplayer-admin` 对旧 Java 后端（及 Polyv Java 微服务体系）的运行时依赖全部移除，统一由 Node 服务自洽或替换为已确认的替代方案。

**Architecture:** 按「可本地替代 → 需产品决策 → 需外部服务迁移」三阶段推进。优先改调用方、再删 `java-service` 模块与配置，最后清理 cookie/iframe 遗留兼容层。每个阶段独立可上线、可回滚。

**Tech Stack:** NestJS (`polyv-cuplayer-node`)、Vue 3 (`cuplayer-admin`)、TypeORM、`SpaceStatManager`、阿里云短信、Redis（manage/viewer token）。

**影响范围速览:**

| 分类 | 当前 Java 调用 | 建议替代 | 阶段 |
|------|---------------|---------|------|
| 素材空间统计 | `SpaceStatService.updateDiskspace` | `SpaceStatManager.updateSpaceStat`（本地 DB 已有） | P0 |
| 通用短信 | `SupportServiceService.sendSms` | `AliyunSmsService` + Redis 验证码 | P0 |
| 死代码 | `polyv.ts`、`PolyvApiService` / `polyv-api` | 前端 `polyv.ts` 直接删；`polyv-api` 见 Task 5 | P0 |
| 视频 XML 缓存 | `xml.polyv.net/delxml.php` | **已确认不需要**：删除 HTTP 调用与 `cahce.delFile.url` 配置 | P1 |
| HLS 预览缓存 | `hls.videocc.net/cachecleaner/preview/video` | **已确认不需要**：删除 `cleanPreviewVideoCache` 及 `hls-api` 模块 | P1 |
| 子账号登录 | `api.polyv.net/child-login` | **已确认直接下线**：删除 `tryChildLogin` 及 `polyv-api` 模块 | P1 |
| 完善注册 CRM | `my.polyv.net/complete-register` | **已确认不需要**：删除 CRM 同步，仅保留本地 `user` 表更新 | P1 |
| 智能字幕 | `vod-video-service/v1/smart-subtitle/create` | **已确认直接下线**：删除生成任务、轮询与全局字幕设置入口 | P2 |
| 视频大纲摘要 | `api-internal.polyv.net/ai/.../summary/start` | **已确认直接下线**：删除大纲 API、生成/回调/观看端展示 | P2 |
| 内容审核三接口 | live/chat/ai 内网服务 | **已确认直接下线**：删除 `censor` 模块及全部调用方 | P2 |
| 微信相关能力 | Polyv applet inner + 微信 OAuth + 观看端授权 | **已确认直接下线**：删除扫码登录、`auth/wechat`、观看端微信页；专栏固定 Web 游客 | P2 |
| 统计页 iframe | `stat.cuplayer.com` | 复用 overview | P2 |
| Cookie / Session 桥接 | `get-cookie`、`ovp-sessionid`、Spring Session Redis | **已确认不需要**：鉴权仅用 `x-auth-token`；删除整套 cookie 桥 | P3 |

---

## 前置确认（开工前 1 次对齐）

- [ ] **Step 1: 与产品/运维确认不可本地替代的决策项**

| 决策项 | 选项 A | 选项 B | 状态 / 建议 |
|--------|--------|--------|-------------|
| Polyv 子账号登录 | — | **直接下线** | ✅ **已确认**（Mexico 不使用 Polyv 子账号兜底；见 Task 5） |
| 智能字幕 | — | **直接下线** | ✅ **已确认**（QRVeo 暂不提供自动字幕；见 Task 9） |
| 视频大纲 | — | **直接下线** | ✅ **已确认**（QRVeo 暂不提供章节大纲；见 Task 10） |
| 统计页 | 复用 overview 数据 | 新建统计 API | 待确认；短期隐藏导航 |
| `delxml.php` / videojson | — | **直接下线** | ✅ **已确认**（Mexico 不再用 Polyv 播放器 XML；见 Task 7） |
| HLS preview 缓存 | — | **直接下线** | ✅ **已确认**（非获取配置，仅为通知 Polyv HLS 清 preview 缓存；Mexico 已走 Kingsway/Node API；见 Task 8） |
| 完善注册 CRM | — | **直接下线** | ✅ **已确认**（QRVeo 独立运营，不同步 Polyv CRM；见 Task 6） |
| 内容审核三接口 | — | **直接下线** | ✅ **已确认**（QRVeo 暂不接 Polyv 鉴黄/严禁词/营业执照 OCR；见 Task 11） |
| 微信相关能力 | — | **直接下线** | ✅ **已确认**（Mexico 不用微信登录/授权；见 Task 12） |
| Cookie / Session 桥接 | — | **直接删除** | ✅ **已确认**（管理端/观看端仅用 `x-auth-token`；见 Task 14） |

- [ ] **Step 2: 建立迁移看板**

在 Teambition/文档中记录每个接口的「调用量、最后调用时间、负责人、目标上线日」。

---

## Phase 0 — 低风险快速剥离（预计 1–2 天）

### Task 1: 素材空间统计改本地 `SpaceStatManager`

**背景:** `material.service.ts` 上传/删除非视频素材后调 Java `update-diskspace`；项目内已有 `SpaceStatManager.updateSpaceStat` 写 `space_stat` 表。

**Files:**
- Modify: `polyv-cuplayer-node/src/material/material.service.ts`
- Modify: `polyv-cuplayer-node/src/material/material.module.ts`
- Modify: `polyv-cuplayer-node/src/material/material.service.spec.ts`
- Delete (later in Task 5): `polyv-cuplayer-node/src/java-service/space-stat/`

- [ ] **Step 1: 写失败单测**

```typescript
// material.service.spec.ts — 新增用例
it('uploadMaterialSuccess 应调用 SpaceStatManager 而非 Java SpaceStatService', async () => {
  // mock spaceStatManager.updateSpaceStat
  await service.uploadMaterialSuccess(userId, { materialId, ... });
  expect(mockSpaceStatManager.updateSpaceStat).toHaveBeenCalledWith(
    expect.objectContaining({ userid: userId, diskspace: expect.any(Number) }),
    0,
  );
  expect(mockSpaceStatService.updateDiskspace).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: 替换注入与调用**

`material.service.ts` 中：

```typescript
// 删除
import { SpaceStatService } from '../java-service/space-stat/space-stat.service';

// 改为
import { SpaceStatManager } from '../resource-check/space-stat-manager.service';

// 构造函数
private readonly spaceStatManager: SpaceStatManager,

// 上传成功（约 547 行）
await this.spaceStatManager.updateSpaceStat(
  { userid: userId, indate: new Date(), diskspace: material.fileSize },
  0,
);

// 删除素材（约 966 行）
await this.spaceStatManager.updateSpaceStat(
  { userid: userId, indate: new Date(), diskspace: -totalNonVideoSpace },
  0,
);
```

- [ ] **Step 3: 更新 `material.module.ts`**

移除 `JavaServiceModule` import；确保 `ResourceCheckModule`（导出 `SpaceStatManager`）已 import。

- [ ] **Step 4: 跑测**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- material.service.spec.ts
```

Expected: PASS

- [ ] **Step 5: 手工验证**

上传 PDF/图片素材 → 调 `GET /secure/uploadvideo_v2/main-info` → `usedSpace` 增加；删除后减少。

---

### Task 2: 通用短信改阿里云（去掉 `support-service`）

**背景:** `SmsService.sendGeneric` 走 Java `support-service/v1/verify/sms/send`；注册/登录已用 `AliyunSmsService`。

**Files:**
- Modify: `polyv-cuplayer-node/src/sms/sms.service.ts`
- Modify: `polyv-cuplayer-node/src/sms/sms.module.ts`（若无则改 `app.module.ts`）
- Modify: `polyv-cuplayer-node/src/sms/sms.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/sms/sms.controller.ts`（若需统一返回结构）

- [ ] **Step 1: 对齐 auth 短信模式**

参考 `auth.service.ts` 中 `sendSingleSms` + Redis 存验证码逻辑，在 `SmsService` 内：

```typescript
// sms.service.ts
async sendGeneric(dto: SendGenericSmsDto, userId: string) {
  const isValidCaptcha = await this.authService.verifyCaptcha(dto.captchaId, dto.kaptcha);
  if (!isValidCaptcha) throw new BadRequestException('验证码错误或已过期');

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const phone = `${dto.areaCode}${dto.phoneNumber}`;
  await this.redis.set(`sms:generic:${phone}`, code, 'EX', 180);

  return this.aliyunSmsService.sendSingleSms({
    phoneNumber: phone,
    templateParam: JSON.stringify({ code }),
  });
}
```

- [ ] **Step 2: 新增 `verifyGenericSms`（若业务需要校验）**

目前 Java `verifySms` 未被调用；若未来需要，在 Node 用 Redis `get` 比对，不引入 Java。

- [ ] **Step 3: 更新单测与 module 依赖**

`SmsService` 注入 `AliyunSmsService`、`AuthService`（或抽 `CaptchaService`）、`Redis`；移除 `SupportServiceService`。

- [ ] **Step 4: 跑测 + 手工发码**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- sms.service.spec.ts
```

---

### Task 3: 删除前端与后端死代码

**Files:**
- Delete: `cuplayer-admin/src/apis/polyv.ts`
- Modify: `cuplayer-admin/env/.env.*`（移除 `ORIGINAL_API_HOST` 若再无引用）

> 后端 `polyv-api/` 整模块删除见 **Task 5**。

- [ ] **Step 1: 确认 `thoroughDeleteVideoApi` 零引用**

```bash
rg "thoroughDeleteVideoApi|apis/polyv" cuplayer-admin/src
```

Expected: 无结果（仅 `polyv.ts` 自身）

- [ ] **Step 2: 删除 `cuplayer-admin/src/apis/polyv.ts`**

彻底删除视频已走 `deleteVideosPermanentApi` → `/video/delete_videos`。

- [ ] **Step 3: 前端死代码清理（后端 `polyv-api` 见 Task 5 整模块删除）**

本 Task 不改动 `polyv-api`；子账号登录与 `PolyvApiService` 在 Task 5 一并下线。

- [ ] **Step 4: 清理 env 类型**

`cuplayer-admin/src/env.d.ts`、`custom-types/shims-vue.d.ts` 移除 `ORIGINAL_API_HOST`。

---

### Task 4: 移除 `java-service` 中已迁移部分

**Files:**
- Modify: `polyv-cuplayer-node/src/java-service/java-service.module.ts`
- Delete: `polyv-cuplayer-node/src/java-service/space-stat/`
- Delete: `polyv-cuplayer-node/src/java-service/support-service/`（Task 2 完成后）

- [ ] **Step 1: 从 `JavaServiceModule` 移除 `SpaceStatService`、`SupportServiceService`**

- [ ] **Step 2: 全局搜索确认无残留 import**

```bash
rg "SpaceStatService|SupportServiceService|java-service/space-stat|java-service/support" polyv-cuplayer-node/src
```

- [ ] **Step 3: 跑全量单测**

```bash
cd polyv-cuplayer-node && timeout 300 npm test
```

---

## Phase 1 — 认证与缓存兼容（预计 2–3 天）

### Task 5: 下线 Polyv 子账号登录（`tryChildLogin`）

**背景（已确认）:** 主库登录失败后，当前会 fallback 调 `api.polyv.net/v2/user/child-login`。Mexico 分支**不再支持** Polyv 子账号登录兜底；仅保留本地 `user` 表主账号（及邮箱注册等 Node 自有流程）。

**Files:**
- Modify: `polyv-cuplayer-node/src/auth/auth.service.ts`
- Modify: `polyv-cuplayer-node/src/auth/auth.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/auth/auth.module.ts`
- Delete: `polyv-cuplayer-node/src/polyv-api/`（整目录）
- Modify: `polyv-cuplayer-node/src/app.module.ts`、`video.module.ts`、`album.module.ts`、`resource-check.module.ts`（移除 `PolyvApiService` provider/import）

- [ ] **Step 1: 删除 `auth.service.ts` 中子账号 fallback**

移除 `tryChildLogin` 调用及成功分支；主库校验失败直接 `Unauthorized`（与现有错误文案一致即可）。

```typescript
// auth.service.ts — 删除类似逻辑：
// const childLoginResult = await this.polyvApiService.tryChildLogin(...)
// if (childLoginResult) { ... }
```

- [ ] **Step 2: 删除 `polyv-api` 模块**

删除 `src/polyv-api/`（含 `tryChildLogin`、`polyv-api.service.spec.ts`、dto）；从各 module 移除 `PolyvApiService` 注入。

- [ ] **Step 3: 更新登录单测**

删除/改写 `tryChildLogin` 相关 case；断言主库失败即登录失败，不再 mock 子账号成功。

- [ ] **Step 4: 跑测**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- auth.service.spec.ts
rg "tryChildLogin|PolyvApiService|polyv-api" polyv-cuplayer-node/src
```

Expected: 无运行时引用。

> **说明:** 不做 Polyv 子账号数据迁移。原仅能通过子账号登录的用户需改用主账号或重新注册/联系管理员。

---

### Task 6: 下线 Polyv 完善注册 CRM 同步

**背景（已确认）:** `POST /auth/complete-information`（管理端「完善信息」）在更新本地 `user` 表之余，会 fire-and-forget 调 `my.polyv.net/v2/user/complete-register`，把邮箱/公司/姓名同步到 **Polyv 中央 CRM**。QRVeo **独立运营**，不需要该同步；保留本地完善信息能力即可。

**Files:**
- Modify: `polyv-cuplayer-node/src/auth/auth.service.ts`（`doPerfectUser`、`completeInformationApi`）
- Modify: `polyv-cuplayer-node/src/auth/auth.service.spec.ts`
- Optional: `cuplayer-admin/src/pages/account/complete-information.vue`（去掉「旧版接口」注释即可；接口路径不变）

- [ ] **Step 1: 删除 `completeInformationApi` 及调用**

删除 `completeInformationApi` 方法及对 `my.polyv.net` 的 `axios.post`。

在 `doPerfectUser` 中移除：

```typescript
// 删除 — 仅为 Polyv CRM 同步
const password = 'a1234567';
const updateCrmResult = this.completeInformationApi(userid, { ...body, password });
updateCrmResult.then(() => { this.userService.setPasswordNull(userid); });
```

保留：邮箱校验、`userService.updateUser`、Redis manage **token** 载荷中 email 更新（`requireResetSessionEmail` 分支，与 cookie/session 无关）。

- [ ] **Step 2: 理顺 `doPerfectUser` 收尾逻辑**

CRM 删除后，评估是否仍需要 `finally` 里无条件的 `setPasswordNull(userid)`；若仅为配合 CRM 默认密码流程，一并去掉。

- [ ] **Step 3: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- auth.service.spec.ts
rg "completeInformationApi|complete-register|my.polyv.net" polyv-cuplayer-node/src/auth
```

手工：占位邮箱用户登录 → 弹出「完善信息」→ 提交后本地 `user` 表 email/company/name 更新成功；**不应**请求 `my.polyv.net`。

> **说明:** 与 `polyv-api` 里 `addUser`（`my.polyv.net/user/cuplayer/sync`）无关；后者在 Task 5 随子账号模块删除。

---

### Task 7: 下线 Polyv videojson / 静态 XML 缓存清理

**背景（已确认）:** `cleanVideoCache` 现做两件事：删 Redis `videojson_{vid}` + 请求 `xml.polyv.net/delxml.php` 清静态 XML。Mexico 分支播放器已走 Kingsway/Node 点播数据，**不再依赖** Polyv 旧播放器 `videojson`/XML 缓存。此项**不是**网宿 CDN URL 刷新，也**无需**替换为 CDN purge API。

**Files:**
- Modify: `polyv-cuplayer-node/src/cache-manager/cache-manager.service.ts`
- Modify: `polyv-cuplayer-node/src/cache-manager/cache-manager.service.spec.ts`（若有）
- Modify: `polyv-cuplayer-node/.env`（删除 `cahce.delFile.url`）
- Modify: 配置文档 / CHANGELOG

- [ ] **Step 1: 精简 `cleanVideoCache`**

删除对 `cahce.delFile.url` / `delxml.php` 的 `fetch` 调用；移除相关错误抛出逻辑。

```typescript
// cache-manager.service.ts — 删除 Step 2（HTTP 清静态 XML），仅保留必要逻辑或整方法下线
async cleanVideoCache(videoPoolId: string): Promise<void> {
  const vid = vidFromVideoPoolId(videoPoolId);
  const cacheKey = VIDEO_JSON_PREFIX + vid;
  await this.redis.del(cacheKey);
}
```

若确认无任何读写方仍使用 `videojson_` Redis key，可进一步删除 `cleanVideoCache` 及所有调用点（`video.service.ts` 等）；否则短期仅保留 Redis `del` 作 stale key 清理。

- [ ] **Step 2: 删除配置项**

从 `.env`、部署文档移除 `cahce.delFile.url=http://xml.polyv.net/delxml.php`；`ConfigService.get('cahce.delFile.url')` 引用清零。

- [ ] **Step 3: 单测 + 手工验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- cache-manager
```

编辑视频标题/封面/删除后：列表、Kingsway 播放、封面展示正常即可；**不应**再出现对 `xml.polyv.net` 的请求。

---

### Task 8: 下线 Polyv HLS preview 缓存清理

**背景（已确认）:** `saveVideoBase` 保存标题/密码后会调 `hls.videocc.net/internal/cachecleaner/preview/video/{videoPoolId}`。这是 **POST 清缓存**（通知 Polyv HLS 边缘丢弃 preview 命名空间下的旧缓存），**不是**获取视频配置。Mexico 播放与元数据已走 Kingsway + Node API，不再依赖 `hls.videocc.net`；**无需**替换为网宿 CDN 刷新（改标题不改变 m3u8 文件，且配置由 API 返回）。

**Files:**
- Modify: `polyv-cuplayer-node/src/video/video.service.ts`（`saveVideoBase`，约 3462 行）
- Modify: `polyv-cuplayer-node/src/video/video.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/video/video.module.ts`
- Modify: `polyv-cuplayer-node/src/java-service/java-service.module.ts`
- Delete: `polyv-cuplayer-node/src/java-service/hls-api/`（整目录，Mexico 分支仅此一处引用）

- [ ] **Step 1: 删除 `saveVideoBase` 中的调用**

```typescript
// video.service.ts — 删除
await this.hlsApiService.cleanPreviewVideoCache(vPoolId);
```

同时移除 `HlsApiService` 注入与 import。

- [ ] **Step 2: 删除 `hls-api` 模块**

删除 `src/java-service/hls-api/`；从 `video.module.ts`、`java-service.module.ts` 移除 `HlsApiService` provider/export。

- [ ] **Step 3: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- video.service.spec.ts
rg "HlsApiService|cleanPreviewVideoCache|hls.videocc.net" polyv-cuplayer-node/src
```

保存视频标题/密码后：Kingsway 播放、列表展示正常；**不应**再请求 `hls.videocc.net`。

---

## Phase 2 — 业务能力迁移（预计 1–2 周，含外部依赖）

### Task 9: 下线智能字幕（`smart-subtitle/create`）

**背景（已确认）:** QRVeo **暂不提供** Polyv 智能字幕（自动转写 SRT）。当前 `createVodSrtTask()` 调 `javaService.internalServerBaseUrl/v1/smart-subtitle/create`。本 Task **删除自动生成字幕**相关逻辑，**不**迁移到 AI 网关或自建 pipeline。视频大纲整体见 **Task 10**（一并下线，本 Task 不保留「为大纲造字幕」路径）。

**影响范围:**

| 区域 | 内容 |
|------|------|
| Node API | `createVodSrtTask`、`getVodSrtUrl`（若仅服务大纲）、`checkSubtitleAvailable`（若仅服务字幕） |
| 全局设置 | `autoGenerateSubtitle*`、`smartSubtitleAutoApplyEnabled`、功能项 47 入口控制 |
| 前端 | `cuplayer-admin` 全局视频设置「智能字幕」卡片（`video-setting.vue`） |
| 文档 | `docs/create-vod-srt-task.md` 标记废弃或删除 |

**Files:**
- Modify: `polyv-cuplayer-node/src/video/video.service.ts`
- Modify: `polyv-cuplayer-node/src/video/video.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/video/video.module.ts`（视情况移除 `SubtitleTask` 注入）
- Modify: `cuplayer-admin/src/pages/global-setting/video-setting.vue`
- Delete (optional): `polyv-cuplayer-node/docs/create-vod-srt-task.md`

- [ ] **Step 1: 删除 `createVodSrtTask` 及对 Java `smart-subtitle/create` 的 fetch**

移除 `javaService.internalServerBaseUrl` 的 `/v1/smart-subtitle/create` 调用及相关类型 `CreateVodSrtTaskResponse`。

- [ ] **Step 2: 下线全局智能字幕设置**

后端：移除或忽略 `autoGenerateSubtitleEnabled`、`autoGenerateSubtitleLanguage`、`smartSubtitleAutoApplyEnabled` 的写入与功能项 47 展示逻辑。  
前端：隐藏/删除 `video-setting.vue` 智能字幕区块（`subtitleEntranceEnabled` 相关）。

- [ ] **Step 3: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- video.service.spec.ts
rg "smart-subtitle|createVodSrtTask" polyv-cuplayer-node/src
```

管理端全局设置无智能字幕入口；**不应**请求 `smart-subtitle/create`。

> **说明:** `subtitle_task` 表实体可暂留只读（历史数据），若 Task 10 后全仓库无引用再删 Entity/Repository。

---

### Task 10: 下线视频章节大纲（含 AI 摘要）

**背景（已确认）:** QRVeo **暂不提供**视频章节大纲。当前链路：`POST /video/outline/start` →（可选）智能字幕 → `startSummaryTask` 调 Polyv AI `summary/start` → `POST /video/outline/callback` 写 `video_outline` 表 → 管理端编辑 / 观看页 `GET /video/viewer/outline`。本 Task **整 feature 下线**，**不**迁移到自建 LLM 或保留 Polyv AI 网关。

**影响范围:**

| 区域 | 内容 |
|------|------|
| Node API | `outline/start`、`outline/callback`、`outline/update`、`viewer/outline`；`startVideoOutline*`、`startSummaryTask`、`handleVideoOutlineCallback`、`getVideoOutline`、`updateVideoOutline` |
| Worker | `processVideoOutlinePollQueue`（`corn.ts`）；`VIDEO_OUTLINE_POLL_QUEUE` / `VIDEO_OUTLINE_TASK_PREFIX` |
| 数据 | `video_outline` 表 Entity 可暂留；`video_setting.outline_enabled` 接口不再暴露或固定 `N` |
| 管理端 | `video-edit.vue` 大纲开关与编辑入口；`video-outline-edit.vue`；路由 `video/outline/:id`；`startVideoOutlineApi` 等 |
| 观看端 | `cuplayer-watch` 专栏播放页章节面板、`apis/videoOutline.ts`、`VideoChaptersSheet` 相关逻辑 |
| 文档 | `docs/start-video-outline-task.md`（node/admin/watch）标记废弃或删除 |

**Files:**
- Modify: `polyv-cuplayer-node/src/video/video.service.ts`
- Modify: `polyv-cuplayer-node/src/video/video.controller.ts`
- Modify: `polyv-cuplayer-node/src/video/video.service.spec.ts`、`video.controller.spec.ts`
- Modify: `polyv-cuplayer-node/src/worker/corn.ts`、`corn.spec.ts`
- Modify: `cuplayer-admin/src/pages/secure-video/video-edit.vue`
- Delete (optional): `cuplayer-admin/src/pages/secure-video/video-outline-edit.vue` 及路由
- Modify: `cuplayer-admin/src/apis/secure-video.ts`
- Modify: `cuplayer-watch/pages/column/[id]/play/index.vue`（移除章节大纲 UI）
- Delete (optional): `cuplayer-watch/apis/videoOutline.ts`、`docs/start-video-outline-task.md`

- [ ] **Step 1: 删除 Node 大纲 API 与实现**

移除 controller 四个 outline 端点及 `video.service.ts` 内全部大纲/摘要方法（含 `startSummaryTask` 对 `api-internal.polyv.net/ai/.../summary/start` 的调用）。

- [ ] **Step 2: 删除 worker 轮询与 Redis key**

移除 `processVideoOutlinePollQueue` 定时任务；清理 `VIDEO_OUTLINE_POLL_QUEUE`、`VIDEO_OUTLINE_TASK_PREFIX` 引用（若无其他用途）。

- [ ] **Step 3: 管理端与观看端去入口**

管理端：去掉视频编辑页大纲开关/「编辑大纲」按钮。  
观看端：去掉专栏播放页章节抽屉、进度条章节点（依赖 `fetchViewerOutline` 的部分）。

- [ ] **Step 4: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- video.service.spec.ts video.controller.spec.ts
rg "outline/start|startSummaryTask|video_outline|getVideoOutline" polyv-cuplayer-node/src
```

管理端视频编辑无大纲开关；观看页无章节面板；**不应**请求 Polyv AI `summary/start`。

> **说明:** DB 列 `outline_enabled`、`video_outline` 表可保留不迁移；接口与 UI 不再暴露即可。

---

### Task 11: 下线内容审核三接口（鉴黄 / 严禁词 / 营业执照 OCR）

**背景（已确认）:** QRVeo **暂不提供** Polyv 内容审核能力。当前 `CensorService` 调三个外部接口，**非** cuplayer Java，但同属 Polyv 内网依赖。本 Task **整模块下线**，**不**迁移到阿里云内容安全或自建词库（后续若合规要求再单独立项）。

**当前外部依赖:**

| 方法 | 外部服务 | 调用方 |
|------|----------|--------|
| `pornIdentify` | `api-internal.polyv.net/live/inner/v3/chat/image/porn-identify` | `material.service`（图片素材上传）、`video.service`（`needCensor=Y` 封面上传）、`CensorController` |
| `checkDefaultBadword` | `apichat.polyv.net/admin/check-default-badword/post` | `custom-page.service`（图文二维码 `update` 保存草稿） |
| `getLicenseInspectionInfo` | `api.polyv.net/ai/v1/license-inspection/check` | `CensorController`（`GET /censor/license-inspection`） |

**影响范围:**

| 区域 | 内容 |
|------|------|
| Node 模块 | 删除 `src/censor/` 整目录（service、controller、module、DTO、spec） |
| 素材上传 | `material.service.uploadMaterialSuccess` 不再鉴黄，图片直接 `success` |
| 视频封面 | `video.service` 上传图片时忽略 `needCensor`，不再调 `pornIdentify` |
| 图文二维码 | `custom-page.service.update` 不再 `checkDefaultBadword`；可删 `buildDraftCensorTextForBadword` |
| 配置 | 移除 `polyvChatPortSignKey` / `POLYV_CHAT_PORT_SIGN_KEY`（若仅服务严禁词） |
| HTTP API | 删除 `POST /censor/porn-identify`、`GET /censor/license-inspection` |
| 测试 | `censor.service.spec.ts`、`censor.controller.spec.ts`、`test/censor.porn-identify.e2e-spec.ts`、`test/test.ts` |
| 文档 | `docs/image-porn-identify.md`、`docs/check-default-badword.md` 标记废弃或删除 |

**Files:**
- Delete: `polyv-cuplayer-node/src/censor/`（整目录）
- Modify: `polyv-cuplayer-node/src/app.module.ts`（移除 `CensorModule`）
- Modify: `polyv-cuplayer-node/src/material/material.module.ts`、`material.service.ts`、`material.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/video/video.module.ts`、`video.service.ts`、`video.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/custom-page/custom-page.module.ts`、`custom-page.service.ts`、`custom-page.service.spec.ts`
- Modify: `polyv-cuplayer-node/src/config/interface.ts`、`config/index.ts`（移除 `polyvChatPortSignKey`）
- Delete (optional): `polyv-cuplayer-node/docs/image-porn-identify.md`、`docs/check-default-badword.md`
- Delete (optional): `polyv-cuplayer-node/test/censor.porn-identify.e2e-spec.ts`、`test/test.ts`

- [ ] **Step 1: 删除 `censor` 模块**

从 `app.module.ts` 移除 `CensorModule` import；删除 `src/censor/` 目录。

- [ ] **Step 2: 清理调用方**

`material.service.ts`：删除图片素材 `pornIdentify` 分支，上传校验通过后直接更新 `status: success`。  
`video.service.ts`：删除 `needCensor === 'Y'` 时的鉴黄逻辑；DTO 中 `needCensor` 可保留兼容前端或一并删除。  
`custom-page.service.ts`：删除 `buildDraftCensorTextForBadword` + `checkDefaultBadword` 调用，直接应用 `update` 字段。

- [ ] **Step 3: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- material.service.spec.ts video.service.spec.ts custom-page.service.spec.ts
rg "CensorService|CensorModule|censor/|pornIdentify|checkDefaultBadword|getLicenseInspection|polyvChatPortSignKey" polyv-cuplayer-node/src
```

图片素材上传、视频封面上传、图文二维码保存均应成功；**不应**请求 `porn-identify`、`check-default-badword`、`license-inspection`。

> **说明:** 内容安全能力（鉴黄、违禁词、证照 OCR）后续若产品/合规要求再接入，应走独立供应商与配置，不复用本 Task 删除的 Polyv 内网 URL。

---

### Task 12: 下线微信相关能力（管理端扫码登录 + 观看端 OAuth）

**背景（已确认）:** QRVeo / Mexico **不使用微信**。当前微信相关运行时依赖分三块，本 Task **全部下线**，**不**迁移到自建 OAuth 或保留 Polyv live inner 接口。观看端观众鉴权统一走 **Web 专栏游客**（`auth/web`）或既有登录态；`viewer_oauth` 表历史数据可只读保留。

**当前外部依赖与入口:**

| 能力 | 外部服务 / 路由 | 说明 |
|------|-----------------|------|
| 管理端小程序扫码登录 | `api-internal.polyv.net/live/inner/v3/applet/qr-code/get`、`open-id/get`、`phone/get` | `GET/POST /auth/login/weixin/*`；Redis 预生成二维码队列 |
| 观看端微信 OAuth | `api.weixin.qq.com/sns/oauth2/*` | `POST /auth/wechat/login`；`cuplayer-watch` `/auth/wechat` → `/auth/callback` |
| 观众 token 校验 | Node Redis（逻辑在 `WechatService`） | `GET /auth/wechat/token-expired`、`column-token-expired`（**迁移**到 `auth/web` 后删 wechat 模块） |
| 专栏微信 H5 渠道 | DB `publishChannel=weixinH5` | 观看端未登录时跳微信授权；Mexico 固定 `web` |
| 视频微信分享文案 | 本地 `video.ext` 字段 | 管理端「微信分享」弹窗（`we-chat-share`） |

**影响范围:**

| 区域 | 内容 |
|------|------|
| Node — 管理端扫码 | 删除 `auth.service` 内 `getWxLoginQrCode`、`wxAppletLogin`、`getWxAppletLoginProgress`、`updateWxAppletLoginProgress` 及 applet inner fetch |
| Node — 路由 | 删除 `auth.controller` 三个 `login/weixin/*` 端点 |
| Node — wechat 模块 | 删除 `src/auth/wechat/`；`WechatController` / `WechatService` 及 DTO |
| Node — token 校验迁移 | 将 `checkWechatToken`、`checkColumnWechatToken` 迁至 `auth/web`（或 `viewer`）并改路径，供观看端 `checkLoginStatus` 继续调用 |
| Node — 配置 | 移除 `wxAppletLogin`、`wechatConfig`（及 `runtime-settings` 中 applet 刷新） |
| Node — 静态页 | 删除 `public/wx-login.html` |
| Node — 专栏 | 新建/更新专栏默认 `publishChannel: web`；DTO 去掉 `weixinH5` 选项或忽略入参 |
| 管理端 | `public-auth-paths.ts` 去掉 weixin 路径；`login.vue` 清理残留扫码样式；专栏创建/编辑去掉「微信 H5」渠道；可选删除视频「微信分享」入口（`we-chat-share`） |
| 观看端 | 删除 `pages/auth/wechat.vue`、`callback.vue`；`apis/auth.ts` 去掉 `wechatLogin`；专栏/播放页去掉 `/auth/wechat` 跳转，未登录统一 `ensureViewerSessionForColumn`（Web 游客）；`customPageBridgeScript` 去掉 `toWechatLogin`；403 拦截器不再跳微信 |
| 测试 | `auth.service.spec` / `auth.controller.spec` 中 wx applet 用例；`wechat.service.spec`；`cuplayer-watch/apis/auth.test.ts` |

**Files:**
- Modify: `polyv-cuplayer-node/src/auth/auth.service.ts`、`auth.controller.ts`、`auth.service.spec.ts`、`auth.controller.spec.ts`
- Delete: `polyv-cuplayer-node/src/auth/wechat/`（整目录）
- Delete: `polyv-cuplayer-node/src/auth/dto/wx-applet-qr-code.dto.ts`、`wx-login-progress.dto.ts`、`enums/wx-login-progress.enum.ts`
- Modify: `polyv-cuplayer-node/src/auth/web/web.controller.ts`（承接 token 校验端点）
- Modify: `polyv-cuplayer-node/src/app.module.ts`（移除 `WechatController` / `WechatService`）
- Modify: `polyv-cuplayer-node/src/config/interface.ts`、`index.ts`、`defaults.ts`、`runtime-settings.ts`
- Modify: `polyv-cuplayer-node/src/video-column/dto/*.ts`、`video-column.service.ts`（默认 web）
- Delete: `polyv-cuplayer-node/public/wx-login.html`
- Modify: `cuplayer-admin/src/request/public-auth-paths.ts`
- Modify: `cuplayer-admin/src/pages/video-column/create.vue`、`edit.vue`
- Delete (optional): `cuplayer-admin/src/pages/secure-video/we-chat-share/` 及 `video-list` 中分享入口
- Modify: `cuplayer-watch/pages/column/**`、`apis/auth.ts`、`apis/index.ts`、`utils/columnAuth.ts`、`server/utils/customPageBridgeScript.ts`
- Delete: `cuplayer-watch/pages/auth/wechat.vue`、`callback.vue`

- [ ] **Step 1: 迁移观众 token 校验到 `auth/web`**

将 `checkWechatToken`、`checkColumnWechatToken` 逻辑迁入 `WebController`（如 `GET /auth/web/token-expired`、`column-token-expired`），观看端 `apis/auth.ts` 改调新路径。**先迁后删**，避免观看端 token 续签中断。

- [ ] **Step 2: 删除管理端微信扫码登录**

移除 `auth.controller` 三个 `login/weixin/*` 路由及 `auth.service` 全部 applet / 二维码队列 / progress 实现；删除相关 DTO、enum、spec；删除 `public/wx-login.html`。

- [ ] **Step 3: 删除 `auth/wechat` 模块与观看端微信 OAuth**

移除 `WechatService` 对 `api.weixin.qq.com` 的调用；删除观看端 `/auth/wechat`、`/auth/callback` 页面与 `wechatLogin` API；专栏/低代码页未登录不再跳微信，统一 Web 游客或提示登录。

- [ ] **Step 4: 专栏与 UI 去微信入口**

后端专栏 `publishChannel` 固定为 `web`（历史 `weixinH5` 行可读作 web 或迁移脚本）。管理端去掉微信 H5 渠道单选、视频微信分享弹窗（可选）。清理 `wxAppletLogin`、`wechatConfig` 配置项。

- [ ] **Step 5: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- auth.service.spec.ts auth.controller.spec.ts web
rg "wechat|weixin|WxApplet|applet/qr-code|api.weixin.qq.com" polyv-cuplayer-node/src
cd cuplayer-watch && timeout 60 npm test -- apis/auth.test.ts 2>/dev/null || true
```

管理端登录仅邮箱/Google；**不应**请求 `applet/*` 或 `api.weixin.qq.com`。观看端专栏未登录应走 Web 游客或 401，**不应**打开 `/auth/wechat`。

> **说明:** `viewer_oauth`（`provider=weixin`）历史行与 DB 列 `wechatTitle` 等可暂留只读；新用户不再产生微信绑定。若后续某市场需要微信，应独立立项，不复用本 Task 删除的 Polyv applet inner 与旧 OAuth 配置。

---

### Task 13: 前端统计页去 Java iframe

**Files:**
- Modify: `cuplayer-admin/src/pages/statistics/index.vue`
- Modify: `cuplayer-admin/src/layout/components/top-nav-bar.vue`（可选隐藏入口）
- Reuse: `cuplayer-admin/src/pages/overview/index.vue` + `getUserMainInfoApi`

- [ ] **Step 1: 短期方案 — 统计页重定向到 overview**

```vue
<!-- statistics/index.vue -->
<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
const router = useRouter();
onMounted(() => router.replace('/secure/overview'));
</script>
```

- [ ] **Step 2: 长期方案 — 新建统计 API**

在 `polyv-cuplayer-node` 新增 `GET /statistics/overview`：聚合 `SpaceStatManager`、流量、播放量（数据源需产品定义）。

- [ ] **Step 3: 删除对 `stat.cuplayer.com` 的 iframe 与 `getCookieApi` 统计页专用调用**

---

## Phase 3 — 鉴权收尾与配置清理（预计 1 天）

### Task 14: 删除 Cookie / Session 桥接（仅保留 `x-auth-token`）

**背景（已确认）:** QRVeo / Mexico **不需要** cookie 或并行 session。管理端与观看端对 Node API 的鉴权统一为请求头 **`x-auth-token`**（登录后写入 Redis）。历史上的 `GET /auth/get-cookie`、`ovp-sessionid` cookie、`localStorage` 的 `x-auth-cookie` 仅为旧 Java（Spring Session）与 `stat.cuplayer.com` iframe / `v.cuplayer.com` 跨域调用服务；回收站已改 Node API，统计页见 Task 13 去 iframe。**本 Task 整段删除 cookie 桥，不保留「纯 Node session」替代方案。**

**待删除能力:**

| 项 | 说明 |
|----|------|
| `GET /auth/get-cookie` | `redirectToOldUrl`、`createLocalSession`、`hasValidLocalSession` |
| `ovp-sessionid` cookie | logout 时 `clearCookie`；get-cookie 时 `res.cookie` |
| Spring Session 兼容 | logout / get-cookie 读写的 `spring:session:sessions:*` |
| 前端 `getCookieApi` | `main-view`、`login`、`video-recycle-bin` 等 `onMounted` 调用 |
| `COOKIE_KEY`（`x-auth-cookie`） | localStorage 存 sessionId；`logoutApi` 传 `sessionId` |
| 死代码 | `cuplayer-admin/src/apis/polyv.ts`（`withCredentials` 调旧 Java） |

**保留（不变）:**

- 登录 / 注册返回 `token` → 前端存 `TOKEN_KEY`（`x-auth-token`）
- `ManageAuthGuard` / `ViewerAuthGuard` 只校验 header token
- `POST /auth/logout` 仅删除 Redis 中的 token（去掉 sessionId / cookie 参数与清理逻辑）

**Files:**
- Modify: `polyv-cuplayer-node/src/auth/auth.service.ts`（删 `createLocalSession`、`redirectToOldUrl`、`localSessionKey`、`hasValidLocalSession`；简化 `logout`）
- Modify: `polyv-cuplayer-node/src/auth/auth.controller.ts`（删 `get-cookie`；简化 `logout`）
- Modify: `polyv-cuplayer-node/src/auth/auth.service.spec.ts`、`auth.controller.spec.ts`
- Modify: `cuplayer-admin/src/apis/user.ts`（删 `getCookieApi`）
- Modify: `cuplayer-admin/src/apis/auth.ts`（`logoutApi` 不再传 `sessionId`）
- Modify: `cuplayer-admin/src/utils/const.ts`（删 `COOKIE_KEY`）
- Modify: `cuplayer-admin/src/store/user-info.ts`（登出不再清 `COOKIE_KEY`）
- Modify: `cuplayer-admin/src/layout/main-view.vue`、`pages/login.vue`、`pages/secure-video/video-recycle-bin/index.vue`（去掉 `getCookieApi`）
- Delete: `cuplayer-admin/src/apis/polyv.ts`（若 Task 3 未删）

- [ ] **Step 1: 前置 — 完成 Task 13**

确认统计页已无 `stat.cuplayer.com` iframe 与 `getCookieApi`（iframe 是 cookie 桥的最后业务消费者）。

- [ ] **Step 2: 后端删除 get-cookie 与 session 实现**

删除 `auth.controller` 的 `GET get-cookie` 路由及 `auth.service.redirectToOldUrl` 整方法。  
删除 `createLocalSession`、`LOCAL_SESSION_PREFIX`、`hasValidLocalSession`、`localSessionKey`。  
`logout(token)` 仅 `redis.del(token)`，不再删 `spring:session:*` / `cuplayer:session:*`，不再 `clearCookie('ovp-sessionid')`。

- [ ] **Step 3: 前端删除 getCookieApi 与 COOKIE_KEY**

移除所有 `getCookieApi()` 调用；`logoutApi` 空 body 或仅保留兼容字段；登录成功不再 `removeItem(COOKIE_KEY)`（键已不存在）。

- [ ] **Step 4: 单测 + 验证**

```bash
cd polyv-cuplayer-node && timeout 120 npm test -- auth.service.spec.ts auth.controller.spec.ts
rg "get-cookie|getCookieApi|ovp-sessionid|COOKIE_KEY|createLocalSession|spring:session" polyv-cuplayer-node/src cuplayer-admin/src
```

登录 → 调任意管理接口成功（仅 header `x-auth-token`）；登出后 token 失效；**不应**请求 `/auth/get-cookie`，浏览器无 `ovp-sessionid` 写入。

> **说明:** `requireResetSessionEmail` 更新的是 Redis 里 **token JSON**，不是 cookie session，完善信息后逻辑保持不变。

---

### Task 15: 删除 `java-service` 模块与配置

**Files:**
- Delete: `polyv-cuplayer-node/src/java-service/`（整目录，Task 8 处理后）
- Modify: `polyv-cuplayer-node/src/app.module.ts`
- Modify: `polyv-cuplayer-node/src/material/material.module.ts`
- Modify: `polyv-cuplayer-node/src/video/video.module.ts`
- Modify: `polyv-cuplayer-node/src/config/interface.ts`
- Modify: `polyv-cuplayer-node/src/config/{local,development,production,preRelease}.ts`
- Modify: `polyv-cuplayer-node/.env`（Task 7 已删除 `cahce.delFile.url`，此处确认无残留）

- [ ] **Step 1: 全局搜索清零**

```bash
rg "javaService|JavaServiceModule|java-service" polyv-cuplayer-node/src
```

Expected: 无结果

- [ ] **Step 2: 从 `Config` interface 删除 `javaService` 字段**

- [ ] **Step 3: 跑全量测试 + 启动验证**

```bash
cd polyv-cuplayer-node && timeout 300 npm test
cd polyv-cuplayer-node && timeout 60 npm run start:dev
```

---

## 测试矩阵（每 Phase 结束前执行）

| 场景 | 验证点 |
|------|--------|
| 素材上传/删除 | `main-info` 空间变化正确 |
| 通用短信 | 发码 + Redis 校验 |
| 视频上传/编辑/删除 | 列表、Kingsway 播放、封面正常；无 `xml.polyv.net`、`hls.videocc.net` 请求 |
| 视频大纲 / 智能字幕 | 管理端无大纲开关与字幕设置；无 `summary/start`、`smart-subtitle` 请求；观看端无章节面板 |
| 图文二维码保存 | 保存/更新成功；**无** `apichat` `check-default-badword` 请求 |
| 图片素材上传 | 上传成功；**无** `porn-identify` 请求 |
| 视频封面上传 | `needCensor=Y` 时上传成功；**无** `porn-identify` 请求 |
| 登录/登出 | 主账号 / 邮箱 / Google；**子账号登录应失败**；**无**微信扫码；**无** `/auth/get-cookie`；登出仅失效 token |
| 观看端专栏 | 未登录走 Web 游客或已登录态；**无** `/auth/wechat` 跳转 |
| 完善信息 | 占位邮箱用户可补全资料；无 `my.polyv.net` 请求 |
| 统计/概览 | 无 iframe 白屏 |
| 回收站彻底删除 | `/video/delete_videos` 成功 |

```bash
# 后端
cd polyv-cuplayer-node && timeout 300 npm test

# 前端（若有相关单测）
cd cuplayer-admin && timeout 120 npm test -- --runInBand 2>/dev/null || true
```

---

## 上线与回滚

**发布顺序:** Phase 0 → Phase 1 → Phase 2 → Phase 3（每个 Task 可独立 PR，建议 ≤ 300 行 diff）

**回滚策略:**

| Task | 回滚 |
|------|------|
| 空间统计 | 恢复 `SpaceStatService` 双写（临时） |
| 短信 | 恢复 `SupportServiceService` 调用 |
| 子账号登录 | 恢复 `tryChildLogin` 与 `polyv-api` 模块（仅仍需 Polyv 子账号兜底时） |
| videojson / delxml | 恢复 `cahce.delFile.url` 与 `delxml.php` 调用（仅旧 Polyv 播放器仍需时） |
| HLS preview 缓存 | 恢复 `cleanPreviewVideoCache` 与 `hls-api`（仅仍走 `hls.videocc.net` 时） |
| 完善注册 CRM | 恢复 `completeInformationApi` 与 `complete-register`（仅仍需 Polyv CRM 时） |
| 智能字幕 | 恢复 `createVodSrtTask` 与全局字幕设置（仅 QRVeo 重新提供时） |
| 视频大纲 | 恢复 outline API、AI 摘要与观看端章节面板（仅 QRVeo 重新提供时） |
| 内容审核 | 恢复 `censor` 模块与三接口调用（仅 QRVeo 重新接入审核时） |
| 微信相关 | 恢复 applet 扫码、`auth/wechat` 与观看端微信页（仅 QRVeo 重新支持微信时） |
| Cookie / Session 桥接 | 恢复 `get-cookie` 与 `ovp-sessionid`（仅仍需旧 Java iframe 时） |

**监控:** 上线后 7 天关注 `outputLogger` 中 `spaceStat.*`、登录失败率（无 `childLogin.hit` / `createVodSrtTask` / `startSummaryTask` / `pornIdentify` / `checkDefaultBadword` / `wx applet` 打点）。

---

## 完成定义（Definition of Done）

- [ ] `rg "javaService|JavaServiceModule|java-service"` 在 `polyv-cuplayer-node/src` 为零
- [ ] `cuplayer-admin` 无 `ORIGINAL_API_HOST`、`stat.cuplayer.com` iframe
- [ ] `PolyvApiService` / `polyv-api` 模块已删除（Task 5）
- [ ] `CensorModule` / `censor` 目录已删除，无 `porn-identify` / `check-default-badword` / `license-inspection` 运行时请求（Task 11）
- [ ] `auth/wechat` 已删除，无 `applet/*`、`api.weixin.qq.com` 运行时请求；观看端无 `/auth/wechat`（Task 12）
- [ ] 无 `get-cookie`、`getCookieApi`、`ovp-sessionid`、`COOKIE_KEY`；鉴权仅 `x-auth-token`（Task 14）
- [ ] 全量单测通过，核心手工测试矩阵通过
- [ ] 配置文档更新：`javaService` 配置项移除说明写入 CHANGELOG 或部署文档

---

## 建议 PR 拆分（便于 Code Review）

1. `feat(material): use SpaceStatManager instead of Java space-stat API`
2. `feat(sms): migrate generic SMS from Java support-service to Aliyun`
3. `chore: remove dead polyv.ts from cuplayer-admin`
4. `chore(cache): remove delxml.php and Polyv videojson static XML cleanup`
5. `chore(cache): remove HLS preview cache cleaner and hls-api module`
6. `feat(auth): remove Polyv child login and delete polyv-api module`
7. `feat(auth): remove Polyv complete-register CRM sync; keep local complete-information`
8. `feat(video): remove smart subtitle and Java smart-subtitle/create dependency`
9. `feat(video): remove video chapter outline APIs and watch/admin UI`
10. `chore(censor): remove Polyv content moderation module and all call sites`
11. `feat(auth): remove WeChat applet login, wechat OAuth module, and watch WeChat auth UI`
12. `feat(admin): replace statistics iframe with overview redirect`
13. `chore(auth): remove cookie/session bridge; token-only logout`
14. `chore: remove java-service module and javaService config`
