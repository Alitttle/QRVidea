# `@kingsway/player`

## 启动

```bash
# 启动开发环境（本仓库无全局 pnpm 时用包内 npm run）
npm run dev
# 生产环境打包
npm run build:prod
# 规范检查（包括 lint:script，lint:style）
npm run lint
# ts类型检查
npm run tsc
# 自动修复规范问题（包含 lint-fix:script，lint-fix:style）
npm run lint-fix
# 格式化所有文件
npm run format
```

## 目录

```
|- example                 例子
|- src
|  |- kingsway-player.ts   对外门面
|  |- hls-satellite.ts     HLS 卫星入口
|  |- components           Message / Toast
|  |- css
|  |- template             App 壳 + popover
|  |- types
|  |- utils
|  |- core
|     |- codec             original / hls / registry / 卫星加载
|     |- commands          微命令（浏览器差异，不涉及业务）
|     |- event-listener    video 事件
|     |- event-types
|     |- options
|     |- player-core
|     |- plugins
|     |- processor
|     |- store
|     |- video-elem-store  video 元素池
|     |- utils             m3u8 / ABR 判定
```

> **注意事项**❗
> 
> 状态的修改建议优先考虑在 `event-listener`中修改 → `processor`中修改 → 业务中修改 → `commands`中修改。
>
> 事件分发建议优先考虑在 `event-listener`中分发 → `processor`中分发 → 业务中分发 → 入口文件分发（不允许在微命令中分发）。


## 📓 开发者日志

*记录项目中存在的问题或临时解决方案*

1. 因为 `stylelint` 防止自定义字体不存在，隐藏需要在自定义字体后添加一个通用字体做后备，如 `font-family: iconfont sans-serif;`；如果不想这么做的话，则修改规则忽略检查自定义字体。[issue](https://github.com/stylelint/stylelint/issues/3848)

```json
"font-family-no-missing-generic-family-keyword": [
	true,
	{
		"ignoreFontFamilies": ["iconfont"]
	}
]
```

2. vite 默认使用 `esbuild` 来解析 typescript，无论是开发环境还是构建环境，因此不支持 `emitDecoratorMetadata`，目前已知的处理方式禁用 esbuild 改为使用 `swc` 来解析，或者使用 `rollup-plugin-typescript` 解析。

3. `stylelint` scss，`import` 默认规则是不指定后缀，否则会提示 ` Unexpected extension ".scss" in @import  scss/at-import-partial-extension`，解决方案两种，第一种关闭这个规则，第二种 vite `resolve.extensions` 添加 `scss` 后缀省略（目前采用方案）
但同时在 scss 使用路径别名，资源引入没问题，但 ts 类型会报错，还未解决。

---


## 📽️ 使用 KPlayer

```js
const player = new KPlayer('#video', options, readyCallback)
```

> `readyCallback` 播放器初始化完毕回调

### 选项

| 选项 | 类型 | 默认值 | 描述 |
| --- | --- | --- | --- |
| `autoplay` | Boolean | `false` | 加载时自动播放媒体。 |
| `controls` | Array | `['play', 'progress', 'currentTime', 'volume', 'fullscreen']` | 设置控件的元素。目前支持的值有 `play`、`progress`、`currentTime`、`volume`、`playrate`、`fullscreen`、`pictureInPicture`。 |
| `height` | String or NUmber | `360` | 设置视频高度，与宽度同理。 |
| `loop` | Boolean | `false` | 设置是否循环播放。 |
| `muted` | Boolean | `false` | 是否开始静音播放。 |
| `source` | String | - | 设置视频播放地址。 |
| `poster` | String | - | 设置播放器封面。 |
| `preload` | String | `''` | 设置或返回视频的预加载。目前仅 video 支持的格式支持预加载，但具体实现情况依旧根据浏览器情况而定。支持传入 `''`、`none`、`metadata`、`auto`。 |
| `volume` | Number | `1` | 设置播放器初始音量（`0-1`） |
| `width` | String or NUmber | `640` | 设置视频宽度，当传入为 `Number` 时默认为 `px`，或传入字符串时定义单位，例如 `100%`、`100vw` 等。 |

### 属性

| 属性名 | Getter | Setter | 描述 |
| --- | --- | --- | --- |
| autoplay | ✓ | ✓ | 设置或返回是否在就绪（加载完成）后随即播放视频。 |
| currentTime | ✓ | ✓ | 设置或返回视频中的当前播放位置（以秒计）。 |
| controls | ✓ | ✓ | 设置或返回已开启的视频控制栏元素。 |
| duration | ✓ | - | 返回视频的长度（以秒计）。 |
| ended | ✓ | - | 返回视频的播放是否已结束。 |
| loop | ✓ | ✓ | 设置或返回视频是否应在结束时再次播放。 |
| muted | ✓ | ✓ | 设置或返回是否关闭声音。 |
| paused | ✓ | - | 返回一个布尔值，指示当前播放器是否暂停。 |
| playrate | ✓ | ✓ | 设置或返回播放速率。 |
| poster | ✓ | ✓ | 设置或返回视频的封面图。 |
| preload | ✓ | ✓ | 设置或返回视频的预加载。 |
| source | ✓ | ✓ | 设置或返回视频的 src 属性的值。 |
| volume | ✓ | ✓ | 设置或返回视频的音量。 |

### 方法

| 方法 | 参数类型 | 描述 |
| --- | --- | --- |
| exitFullscreen() | - | 退出全屏模式。 |
| exitPictureInPicture() | - | 退出画中画模式。 |
| getRootElement() | - | 获取根元素。 |
| getVideoElement() | - | 获取当前的视频元素。（不建议直接操作，可能导致视频状态与sdk状态不同步） |
| exitPictureInPicture() | - | 退出画中画模式。 |
| play() | - | 开始播放视频。|
| pause() | - | 暂停当前视频播放。 |
| restart() | - | 重新开始播放。 |
| requestFullscreen() | - | 进去全屏模式。 |
| requestPictureInPicture | - | 进入画中画模式。 |
| showMessage(options) | object | 显示message。参数 `{ duration: number, content: string, onClose: Function }`，默认3s，如果设置为0，则不会自动移除；返回当前 message 唯一key，可以通过 `message.destroy(key)` 进行手动移除。 |
| showToast(options) | object | 显示toast，同上。 |
| on(event, handler) | string、function | 为指定事件添加事件监听器。 |
| off(event, handler) | string、function | 删除指定事件的事件侦听器。 |
| destroy() | - | 销毁播放器。 |

### 事件

| 事件类型 | 描述 |
| --- | --- |
| canplay | 浏览器可以播放媒体文件了，但估计没有足够的数据来支撑播放到结束，不必停下来进一步缓冲内容。 |
| canplaythrough | 浏览器估计它可以在不停止内容缓冲的情况下播放媒体直到结束。 |
| fullscreenchange | 在全屏模式发生改变时触发，返回 `true/false`，`true` 表示处于全屏模式。 |
| ended | 在媒体播放结束时触发。 |
| error | 在媒体播放错误时触发。 |
| loadeddata | 媒体中的首帧已经完成加载. |
| loadedmetadata | 已加载元数据。 |
| play | 在媒体开始播放时触发。 |
| pause | 在媒体开始暂停时触发。 |
| ratechange | 在播放速率发生改变时触发。 |
| seeked | 跳帧操作结束时触发 |
| seeking | 跳帧操作开始时触发。 |
| timeupdate | 在当前的播放位置发送改变时触发。 |
| volumechange | 在音量发生改变时触发。 |
| waiting | 由于暂时缺少数据，播放已停止. |
