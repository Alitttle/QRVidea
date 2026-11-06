# `@kingsway/vod-player`

下游通过 CDN 加载 `vod-player.min.js` 后使用 `new window.VodPlayer(...)`。不要依赖 README 里已删除的旧方法。

分包怎么改、挂件名单怎么配，见 [PLUGIN-SPLIT.md](./PLUGIN-SPLIT.md)。验收体积与下游手测清单见 [ACCEPTANCE.md](./ACCEPTANCE.md)。

## 启动

在 `packages/vod`：

```bash
npm run dev          # http://localhost:28002/ ，打开 example
npm run tsc
npm run build:prod
npm run check
```

仓库根目录若用 pnpm workspace，也可以 `pnpm --filter @kingsway/vod-player run …`。

## 构造

```js
const player = new VodPlayer(element, options, readyCallback)
```

`readyCallback`（以及 `kingsway:ready`）表示：**详情已应用、播放壳已装、主包挂件已装、可以播**。  
**不保证** extras 挂件已经 mount。询盘 / WhatsApp / 分享默认在主包，揭开前装，不打第二枪。字幕等其余挂件仍在 extras，详情一到就按需拉，回来再装。

因此：

- 回调里立刻 `getSubtitleList()` 可能先空；字幕到了再读，或等 `subtitle-loaded`。
- 回调里设 `xxxConfig` / `openXxx` 可以。没装的挂件会再装一次；extras 名单里的会先拉卫星。

常用 options：`vid`、`width` / `height`（下游多为 `'100%'`）、`forceMobile`、`isEmbed`、`preview`、`videoDetail` / `getVideoDetail` / `source` / `poster`、`muted` / `loop` / `autoplay`、`apiDomain`、控制条三项、各插件初值。

`forceMobile === true/false` 锁死布局；未传则按容器宽度自动切。运行时可用 `setForceMobile(value?)`。

## 必须保持的方法

`destroy`、`play`、`pause`、`on`、`off`、`currentTime`、`showControl`、`switchLanguage`、`setSubtitleList`、`clearSrtRecord`、`setShopifyProductList`、`getVidConfig`、`videoFocus`、`videoStore.initCount`，以及全套 `xxxConfig` setter 与 `open/closeXxx`。

新增可选：`setForceMobile`、`prefetch(n)`。

ESM 默认导出是纯构造器。嵌码扫描 `[data-kingsway-player]` 只在 IIFE 脚本入口自动执行；模块里需要时再调 `initEmbed(VodPlayer)`。

## 生产包

同目录四个文件，接入仍只引核心，后三个按需：

| 文件 | 内容 |
|---|---|
| `vod-player.min.js` | 核心 + 播放壳 + 询盘 / WhatsApp / 分享 / 标题 / Logo / 进度预览 |
| `vod-player-hls.min.js` | MSE HLS（非 Apple 原生 HLS） |
| `vod-player-extras.min.js` | 字幕 / 邮箱 / 电话 / widget |
| `vod-player-shop.min.js` | Shopify 轮播 / Super Action |

卫星地址跟核心脚本走：用 `document.currentScript.src` 换成对应文件名（query 保留）。DEV 不拉这些文件，动态 import 源码。

加载顺序：藏根节点 → `new KPlayer` → 拉详情、设 source → 需要时并行拉 HLS / extras / shop → 装壳 + 主包挂件 → 揭开 / `ready` → 卫星回来只装当前用到的挂件。密码未解前不装业务挂件。

## 事件

`timeupdate`、`loadedmetadata`、`subtitle-loaded`、`switch-language`，以及内核透传的 `play` / `pause` / `ended` / `waiting` 等。

没有 `restart`、`showTitle`、`hideTitle`、`getCurrentDisplayFormId`。
