# ADR 0001 — 专栏防录屏上下文信号走 code/verificationcode 通道（v:1 载荷）

- 状态：已接受（2026-09-10，PQYO-22908 需求3，决策 D1/D3）
- 相关：`src/video/marquee.service.ts`、`src/video/column-anti-record-context.service.ts`、
  `src/video-column/anti-record-config.ts`、观看页 `cuplayer-watch/utils/viewerIdentity.ts`

## 背景

validUrl（`GET /video/marquee/validate`）只收 `{vid, verificationcode?, code?}`：
播放器原生跑马灯激活链路里它是 dumb 解码端点，分不清「专栏观看页播放」还是
「非专栏观看页播放同一视频」。而需求3 的作用域按播放上下文划分（D1）：

- 专栏观看页内：专栏配置开启 → 一律按 ColumnAntiRecordConfig 渲染；专栏未开启 → 回落单视频 ext；
- 非专栏观看页：永远用单视频 VideoAntiRecordConfig，专栏配置管不着。

因此观看页必须把「专栏上下文」信号透传给 validUrl，服务端据此选配置源。

## 决策

1. **信号载体 = 既有 verificationcode/code 通道，载荷升级 v:1**：
   `encodeURIComponent(JSON.stringify({ v: 1, rid, id }))`，verificationcode 与 code 同值
   （沿用 ADR 0001 旧约定：移动端播放器只发 code，code 为兜底通道）。
   - `rid`：专栏上下文信号；
   - `id`：观众身份串（nicknamePhone 为服务端预取的 `{昵称}-{手机号}`，D3/D4；其余场景为昵称快照或空）。
   - **专栏开启即一律发 v:1（D9，2026-09-10 Operator 裁决）**：fixed/nickname/nicknamePhone
     三种内容类型都带 rid（`id` 分别为 空串 / 昵称快照 / 预取串，nicknamePhone 预取失败降级
     昵称快照但仍带 rid）；专栏关闭（含仅单视频配置开启）发旧昵称载荷。
     理由：validUrl 不含专栏上下文，若按内容类型决定是否带 rid，fixed/nickname 的专栏配置
     会在最后一公里失效（走 ext 路径 → `show:'off'`）。
2. **解码策略向后兼容**：try `JSON.parse(decodeURIComponent(raw))` → 对象且 `v === 1` 走新逻辑；
   失败/非 v:1 一律回落旧昵称串（PQYO-22917 / PQYO-22900 已发链路零回归）。
3. **rid 命中条件**：专栏存在 + `anti_record_config.enabled` + vid 确属该专栏
   （classify/ClassifyVideo 关系一次 exists 查询）。任一不满足 → 忽略 rid 信号，
   完全走现状视频 ext 路径（非专栏观看页与专栏关闭场景零改动，D1）。
4. **token 不进通道**：身份串由观看页持 viewer token 调鉴权预取接口
   （`GET /video-column/:rid/anti-record-identity`，ViewerAuthGuard）取得，服务端用 viewer 表
   实时拼接（D3）。token 若塞进 code 通道会进 JSONP URL 落播放器/CDN 日志；预取接口保证
   手机号实时性（登录快照天然缺 phone）。validUrl 保持 dumb 解码、不鉴权。

## 备选与否定

- **validUrl 加 referer/来源头判定**：播放器请求头不可控（PC/移动端/JSONP 跨域），否。
- **服务端按 vid 反查「是否专栏视频」**：同一视频可同时在专栏内外播放，上下文在播放页而非视频，否。
- **观看页直接传专栏参数明文**：参数下发观看页扩大暴露面且可被篡改，否（参数只存服务端，§2.3 最小暴露）。

## 后果

- 旧观看页（不发 v:1）行为逐位不变；新观看页在非专栏页不发信号 → 现状链路。
- v:1 但专栏关闭/vid 不属专栏 → ext 路径，身份串用载荷 `id`（仍为观众身份串，语义一致）。
- `id` 为空且内容类型非 fixed → `show:'off'` 正常播放（与现状昵称类无身份一致）。

## 缺口已闭合（D9，2026-09-10 Operator 裁决）

- 原缺口：观看页仅在「专栏开启 + contentType=nicknamePhone + 已登录」时发 v:1 载荷，
  fixed/nickname 仍发旧昵称载荷（无 rid 信号）→ validUrl 走视频 ext 路径，专栏配置在该两种
  内容类型下不生效，与 D1 / 需求3-C 相悖。
- 裁决：专栏开启时三种内容类型**一律**发 `{v:1, rid, id}`（见根 CONTEXT.md D9 与
  `docs/execution-plan.md` §4.3）。
- 落地：观看页 `cuplayer-watch/utils/columnAntiRecord.ts` 的 `resolveColumnAntiRecordPayload`
  改为「专栏开启即结构化载荷」；**服务端逻辑无需改动**——`toAntiRecordExtLike` +
  `buildMarqueeData` 的 fixed 分支本就不依赖 `id`（username 取配置内容），nickname/nicknamePhone
  取 `id`，`id` 空且非 fixed → `show:'off'`。已用临时自检测试验证三条路径（fixed+id空 /
  nickname+id / nicknamePhone+id，含水印分支），均按 §2.4 生效。
- 残留边界（未登录）：专栏开启 + 未登录时，昵称类不传身份参数（§4.3.3 现状一致，服务端
  `show:'off'`）；fixed 不依赖身份，仍带 rid 以便匿名观众也能命中专栏配置。
  注：两播放页在 initPlayer 前均过 `checkAuthAndSubscription`（web 渠道自动建游客会话），
  实际到达播放器时基本恒为已登录，该分支为防御性口径。
