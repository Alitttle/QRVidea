# 防录屏（跑马灯/水印）接口文档

## 背景

酷播云视频防录屏：视频级跑马灯/水印配置，存于 `video_pool.ext`；播放端复用点播播放器原生跑马灯能力（player.js 内置 marquee/watermark 模块）。

激活链路：`secure/{vid}.json` 输出 `validUrl`（账户级 play_profile.ext）+ `playauth`（视频级=Y）→ 播放器创建跑马灯实例 → 请求 validUrl 接口 → 返回 marqueeData → 播放器渲染。

## 上传入队写入（推荐路径）

上传页防录屏是本批 **UploadTask** 的意图，只覆盖「已入队、Java 尚未消费」的任务，不会改已经在 `video_pool` 里的视频。

1. 管理端 `POST /video/upload`：每个 `videos[]` 项可选带 `ext`（防录屏字段）；Node 写入 `upload_video_queue.extra = { "antiRecord": { ...白名单字段 } }`（`extra` varchar 1024；跑马灯固定值最长 50）。
2. 开启防录屏时 Node 同步 `ensurePlayProfileValidUrl`（账户级 validUrl）。
3. OSS 完成后 `POST /video/upload-success` 仅改队列状态为 preprocess，**不再**调 `modify-video-base`。
4. Java（vod-core）`addSynchronizingVideoRecord` **首次 insert** `video_pool` 时，把 `extra.antiRecord` 白名单合并进 `ext`；开启时写 `playauth=Y`。行已存在则不改 ext（替换/重复消费/已编码视频不受上传页意图覆盖）。

`extra` 禁止整包拷进 `ext`（还含 keepsource / retryTimes / 官网预上传标记等）。

列表「更多」改已有视频防录屏仍走 `POST /video/modify-video-base`。

## 接口

### 1. GET /video/marquee/validate

防录屏 validUrl 验证接口（JSONP 兼容，播放器原生调用）。

**请求参数（query）**

| 参数 | 必填 | 说明 |
|---|---|---|
| vid | 是 | 视频ID（含 host 后缀，如 `xxx_v`） |
| verificationcode | 否 | 观众昵称标识（观看页约定传入 `encodeURIComponent(昵称)`） |
| code | 否 | 官方「跑马灯自定义 code 值」（PC/移动端播放器均支持、纯透传）；移动端播放器不发 verificationcode，观看页将编码昵称同样放入 code；服务端 verificationcode 优先 |
| callback | 否 | JSONP 回调函数名（存在时返回 `callback({...});`；不传时返回 JSON） |

**响应（marqueeData，与 player.js 消费字段一致）**

```jsonc
// 开启跑马灯（固定值，滚动）
{
  "show": "on",
  "status": 1,
  "setting": 1,          // 1/2 跑马灯；6/7 暗跑马灯；8 纯水印
  "username": "我的课程",
  "fontSize": 22,
  "alpha": 0.8,          // 不透明度 0-1
  "fontColor": "0x000000", // PC parseColor 走 Number(color)，必须 0xrrggbb
  "speed": 270,          // 原始档位 60–340；播放器内部会 /10 作为滚动秒数
  "lifeTime": 3,         // 仅闪烁/闪现模式
  "interval": 2          // 仅闪烁/闪现模式
}
// 关闭/无配置
{ "show": "off", "status": 1 }
```

**规则**
- 始终返回 `status: 1`（无条件放行；status≠1 播放器报 #012 不播放）
- `show: 'off'` 表示关闭效果、正常播放
- 昵称类型优先取 `verificationcode`，缺失时回退解码 `code`（移动端播放器只发 `{vid, code, t}`；见 ADR 0001）
- 昵称类型且 `verificationcode` 与 `code` 均未提供时返回 `{show:'off', status:1}`（不显示）
- setting 映射：roll→1、flicker→2、+暗跑马灯→6/7、水印→8
- PC `fontColor` 必须是 `0xrrggbb`（`#rrggbb` 会被 Number() 解析成 NaN，颜色不生效）
- `speed` 传原始档位（60=快速、340=缓慢），不要预先 /10
- 水印 fontSize 映射：small→16 / middle→24 / large→32

### 2. POST /video/marquee/report

防篡改检测上报接口：播放器 `marqueeCheck` 检测到跑马灯 DOM 被篡改时触发。

**请求体**

```jsonc
{ "vid": "xxx_v", "reason": "..." }
```

**响应**

```json
{ "statusCode": 200 }
```

**行为**：复用 `src/common/alarm.ts` 发钉钉告警（tag：酷播云-跑马灯防篡改告警）。

## 数据契约（video_pool.ext 新增字段）

```jsonc
{
  "marqueeEnabled": "Y|N",
  "marqueeType": "fixed|nickname",
  "marquee": "固定值内容",       // 最长 50
  "marqueeFontSize": 22,
  "marqueeFontColor": "#000000",
  "marqueeOpacity": 80,          // 不透明度 0-100
  "marqueeShowMode": "roll|flicker",
  "marqueeSpeed": "270",
  "marqueeDoubleEnabled": "Y|N",
  "watermarkEnabled": "Y|N",
  "watermarkType": "fixed|nickname",
  "watermarkContent": "水印内容", // 最长 20
  "watermarkFontSize": "small|middle|large",
  "watermarkOpacity": 30         // 透明度 0-100（100=全透明）
}
```

**联动**
- 开启防录屏（marqueeEnabled 或 watermarkEnabled=Y）时自动写 `playauth=Y`
- 关闭防录屏不重置 playauth（可能因观看密码开启）
- 首次开启防录屏时自动写入账户级 `play_profile.ext.validUrl`（默认 `${apiHost}/video/marquee/validate`）

## 相关改动

- vod-core `UploadQueueAntiRecordExt` + `VideoPoolManagerImpl.addSynchronizingVideoRecord`：首次 insert 合并 `extra.antiRecord` 进 ext
- vod-core `VideoJsonManagerImpl.getVideoJsonByVid()`：输出 `validUrl`/`validUrl2`（账户级，来自 play_profile.ext）
- polyv-cuplayer-node `POST /video/upload`：可选 `videos[].ext` → 队列 `extra.antiRecord`；开启时 ensurePlayProfileValidUrl
- polyv-cuplayer-node `saveVideoBase`：列表「更多」改已有视频时合并防录屏字段
- polyv-cuplayer-node `getVideosBasicInfo`：透出防录屏配置
