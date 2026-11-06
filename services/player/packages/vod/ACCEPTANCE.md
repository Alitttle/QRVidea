# 点播播放器验收对比表

基线（重构前）：`vod-player.min.js` **838,657 B / gzip 316,550 B**。目标：核心 IIFE gzip **≤ 221KB（−30%）**。

当前默认：询盘 / WhatsApp / 分享 / 标题 / Logo / 进度预览进主包；字幕等 extras；Shopify / Super Action 进 shop（gzip-9）：

| 指标 | 基线 | 当前 | 结论 |
|---|---:|---:|---|
| 核心 IIFE gzip | 316,550 | **142,450** | 已过 221KB；含表单 / WhatsApp / 分享 / 标题 / Logo / 进度预览 |
| HLS 卫星 gzip | （打在主包） | **91,730** | 按需，Safari 可跳过 |
| extras 卫星 gzip | （打在主包） | **57,180** | 字幕 / 邮箱 / 电话 / widget，按需拉 |
| shop 卫星 gzip | （打在 extras） | **38,810** | Shopify / Super Action，按需拉 |
| `new` → ready | 待确认 | 有 marks | `kingsway:new` / `kingsway:ready` / `kingsway:new-to-ready`；**ready ≠ 挂件已齐** |
| svelte-check | 崩溃 / 千余错误 | 以当次 `npm run check` 为准 | |

extras 范围与怎么改名单见 [PLUGIN-SPLIT.md](./PLUGIN-SPLIT.md)。下面各节是重构过程日志，体积数字是当时测的，不要当最新。

较早一版（extras 还只有询盘/分享/字幕/Shopify，核心仍含其余挂件）曾测到核心 gzip **195,886**、extras **128,550**。那一版已经过时。

## 已落地行为

- 首帧：`object-fit: contain` + aspect-ratio + 封面改 `playing` 再卸
- 同实例自适应：未传 `forceMobile` 按容器宽切皮；传入则锁
- destroy 可重入，HLS `destroy` + 密码面板拆除
- 嵌码扫描仅 IIFE 自动执行
- 状态相位：`created → awaiting-visible/resolving → password/ready → destroyed`
- `ready` = 能播 + 壳已装；默认业务挂件在 extras，ready 之后才按需拉。密码未解不装业务挂件。

## 下游清单（需在对应仓库手测）

1. admin 视频设置预览 PC/手机切换
2. admin catalog 画布 + `forceMobile` + `isEmbed`
3. front SEO 详情语言 / 字幕事件
4. front 刷屏 `videoStore.initCount` / `videoFocus`
5. catalog 无库 id：`videoDetail + source + poster`
6. 嵌码多实例 + 竖屏首帧
7. 密码 4008
8. `timeupdate` / `loadedmetadata` / `switch-language`

测试 vid：`3a63133071`（vod demo）。

## 2026-09-13 播放自检

现象：Network 狂刷、画面停在 00:00、字幕已出。根因之一是阶段 1 把 `videoWidth/Height` 写进了 `<video width/height>`，MSE 可能被反复重置并重拉分片。已改为只写容器 `aspect-ratio` / `sizeProp`。

仍未跑：admin / front / catalog 第 10 节 8 条；`kingsway:new-to-ready` 实测毫秒。

## 方案进度（相对 plan）

实现约 **92%**（阶段 0–4 主路径 + 控制栏死代码/壳层字段已收）。验收约 **65%**（demo 已测到 HLS + contain + 无分片重拉；下游 8 条未跑）。

DEV 页 Network 密密的 `fetch` 多数是 Vite 拉 `.ts/.svelte`，不是生产 CDN 行为。已关 HLS `progressive`，extras 改为「详情确认需要才拉」。

已做：统一控制栏（旧 PC/Mobile 控制栏已删）；extras / HLS / 主包 `drop_console`。原生 HLS：`vendor === Apple` + `canPlayType`。MSE 只认完整 `MediaSource`，不认 `ManagedMediaSource`。

未做 / 不做：CSS 外链、CDN Brotli（CDN 侧）；PC/Mobile 动态 `import`（IIFE 会多碎片）。`showPlayIcon` / `embedBackground` 是否挪 store 未收。

自测（vid `3a63133071`）：codec=`hls`（blob MSE），`object-fit:contain`，统一控制栏在，远程请求无重复风暴，duration=64.4s。svelte-check vod / player / video-list-extend **0 / 0 / 0**。extras gzip **128.55KB**（略降）。

## 2026-09-13 二次全量自检

修了 extras 按需加载后的运行时空洞：
- `installOne` 不再被 `allInstalled` 短路，后挂 extras 能装上；同名安装加锁
- 门面 `setSubtitleList` / `subtitleConfig` / `inquiryFormConfig` / `openInquiryForm` / `socialShareConfig` / `setShopifyProductList` 会 `ensureExtraPlugin`
- Shopify 空列表 install 后，后续 `setProductList` 会补挂 UI
- `togglePlay` 以 `video.paused` 为准
- 语言轨 `supportOriginalM3u8` 与 codec 一样只认 Safari（避免 Chromium `maybe` 误判）

有头自检：主实例 contain + 控制栏 + blob + 64.4s；剥离 extras 后再调 setter，字幕/询盘/Shopify 均装上且 Shopify DOM 出现。

## 2026-09-13 三次全量自检

修了销毁路径：
- `PlayerCore.destroy` 先记下 video 再还池（原先 `unbind` 后 `videoRef` 已是 null，front 滑卡会漏还）
- `App.onDestroy` 也会还池，覆盖 mount 前就 destroy 的竞态
- HLS 卫星回来后若实例已销毁则不再 `new HlsCodec`
- extras 加载/安装在 destroy 后不再挂到已拆实例上

复测：codec=`hls`，contain，控制栏，blob，64.4s；`usedAfterCreate=1` → `usedAfterDestroy=0`；后置 setter 仍可用。vid.json / master 各 1 次。

## 2026-09-13 四次全量自检

修了销毁竞态：
- `destroy` 可重入（Vod / PlayerCore 二次调用不再 `$destroy` 已拆实例）
- `expandVideo` await 回来后若已销毁或 HLS 没挂上，不再把 `master.m3u8` 写进原生 `src`
- 验密 await 期间 destroy 不再继续 `installAll` / 进 ready
- `bindlisteners` 先卸旧监听再绑，避免重复绑定泄漏

复测：hls + contain + 控制栏 + blob + 64.4s；二次 destroy 无抛错；池 1→0；后置 setter 仍可用。

## 2026-09-13 五次全量自检

修了「第二个实例 HLS 已缓存」竞态：`init` / `expandVideo` 必须等 `bindVideoElement` 之后再 `attachMedia` / 写 src，避免 `attachMedia(null)` 或原生 src 空操作。

复测双实例：两个都是 hls + contain + blob + 64.4s；vid.json / master 各 2 次；池 1→2→0；二次 destroy 无抛错。

## 2026-09-13 闭环自检

修了元素池归还：`src=''` 会变成当前页 URL，复用时 HLS 容易脏接。改为 `removeAttribute('src')` + `load()`；HLS `attachMedia` 前同样清掉非 blob src。

复测闭环通过：首实例 / 同容器复用 / 后置 extras 均为 hls + contain + blob + 64.4s；池 1→0→1→0；二次 destroy 无抛错。

仍未跑：admin / front / catalog 第 10 节 8 条；`kingsway:new-to-ready` 实测毫秒。

## 2026-09-13 业务挂件可配分包

默认询盘 / WhatsApp / 分享进主包，其余 extras。日常只改 `plugin-split.ts`，ctor 文件自动生成。

`ready` 时 extras 挂件可能未到；`xxxConfig` / `openXxx` 会补装。extras 只 install 当前需要的，失败可重试，空名单合法。

下游接入不变。名单与语义见 [PLUGIN-SPLIT.md](./PLUGIN-SPLIT.md)。
