# 业务挂件分包

日常只改 `src/core/plugins/plugin-split.ts` 里三个数组。  
`iife-widgets.ts` / `extras-widgets.ts` / `shop-widgets.ts` 由 `build/sync-widget-split.ts` 在 `dev` / `build` 时生成，不要手改。

改名单后存盘即可，dev 会同步生成文件。要更新 `dist` 才需要重新 `build`。

## 三个数组

| 数组 | 打进 | 何时装 |
|---|---|---|
| `IIFE_WIDGET_NAMES` | `vod-player.min.js` | 揭开前装，不再打第二枪 |
| `EXTRAS_WIDGET_NAMES` | `vod-player-extras.min.js` | 详情一到就按需拉（和 HLS / shop 并行）。名单里**任一**被详情/options 需要时，**整包** extras 一起下，但只 `install` 当前用到的。揭开不等它。进度预览在主包，避免仅因雪碧图就拉 extras |
| `SHOP_WIDGET_NAMES` | `vod-player-shop.min.js` | 同 extras：详情确认需要 Shopify / Super Action 才拉。揭开不等它 |

每个挂件必须出现在其中一个数组，不能重叠，也不能漏。同步脚本会检查。

两边不能在「会被主包静态 import 的文件」里同时 `import` extras / shop 插件，否则会打进 IIFE。所以名单是字符串，ctor 文件是生成的。

## 能写的名字

必须和插件 `static name` 完全一致，只能从这 12 个里选：

| name | 说明 |
|---|---|
| `inquiry-form` | 询盘表单 |
| `social-share` | 社交分享 |
| `new-subtitle` | 字幕（不是 `subtitle`） |
| `shopify-product-carousel` | Shopify 商品轮播 |
| `whats-app` | WhatsApp（中间是连字符） |
| `email` | 邮箱 |
| `telephone` | 电话 |
| `widget` | 微信 / IG / Facebook / Telegram / LinkedIn / X / Line |
| `super-action` | 片尾 Super Action |
| `branding-logo` | 品牌 Logo |
| `video-info` | 标题 / 描述 / 品牌信息 |
| `process-preview` | 进度条雪碧图预览 |

不能写进这三个数组（永远主包）：

`switch-language-plugin` / `fullscreen` / `keyboard` / `error-panel` / `data-report`

## 常用配法

```ts
// 默认：表单 + WhatsApp + 分享 + 标题 + Logo + 进度预览进主包
IIFE_WIDGET_NAMES = ['inquiry-form', 'whats-app', 'social-share', 'video-info', 'branding-logo', 'process-preview']
// 字幕 / 联系放 extras
// Shopify / Super Action 放 shop
```

## 什么时候会拉 extras / shop

`widget-needed.ts` 按详情/options 判断各名单里谁被需要。extras 任一为真就拉 extras 整包；shop 任一为真就拉 shop 整包。

字幕只认真开：`isOpenSubtitle`、`srtUrls.length`、`subtitleEnabled` / `subtitleOpened`。只传 `getSubtitle` 不算开，不拉 extras。

`video-info`：不传则跟详情 SEO；显式对象且全部 `show*` 为 false 则关；任一 `show*` 为 true 则开（现已在主包，不触发 extras）。

后置 `xxxConfig` / `openXxx` 也会拉并安装对应挂件（admin 预览、`ready` 回调里设配置走这条）。

IIFE 名单里的挂件不拉 extras / shop。`ready` 时若还没 `install`，setter 会先装再调，不会改到未绑定的实例。

## 对外语义（下游不用改接入）

- `new VodPlayer(elem, options?, ready?)`、`window.VodPlayer` 不变。
- `ready` = 能播 + 壳已装，**不保证** extras / shop 挂件已挂。
- 没开的挂件不 mount；setter / `openXxx` 再挂。
- 嵌码默认跟详情标题，不再写死关掉 `videoInfo`。要关就显式传 `videoInfo: { showTitle: false, showDescription: false }`。
