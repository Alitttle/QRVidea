# 开始总结字幕大纲接口文档（CuPlayer / 自定义回调）

## 接口概述

该接口在「视频剪辑」字幕总结能力基础上，要求调用方传入 **`portKey`** 与 **`apiUrl`**：任务在后台异步处理过程中及结束后，服务端会向 **`apiUrl`** 发起 HTTP 回调，通知学习状态与最终结果（含大纲列表、简介等）。

与仅入队、无回调地址的 **`POST /v1/video-clip/summary/start`** 相比，本接口适用于 **CuPlayer 等需要服务端主动推送状态与结果** 的集成场景。

## 请求信息

| 项 | 值 |
|----|-----|
| **URL** | `http://api-internal.polyv.net/ai/v1/video-clip/summary/cuplayer/start` |
| **方法** | `POST` |
| **Content-Type** | `application/json` |

说明：路径为 `/v1/video-clip/summary/cuplayer/start`（`ai` 与 `v1` 之间仅一个 `/`）。

## 请求体参数

### 业务与字幕参数

| 参数名 | 必填 | 类型 | 说明 | 校验与说明 |
|--------|------|------|------|----------------|
| id | 是 | string | 任务 ID | 长度 1～100 |
| vid | 是 | string | 视频 ID | 长度 0～100 |
| srt | 是 | string | SRT 字幕文件可访问 URL | 需为合法 URI |
| hasPunctuation | 是 | string | 字幕是否已含标点 | 仅允许 `Y` / `N` |
| isVip | 否 | string | 是否 VIP 用户 | `Y` / `N`；影响入队优先级 |
| accountId | 否 | string | 账号 ID | 长度 1～100；不传时服务端可能根据 `vid` 解析 |
| name | 是 | string | 视频名称 | 长度 1～500 |
| isGenerateAnswer | 否 | string | 是否生成答题 | `Y` / `N` |
| playTime | 否 | number | 视频时长（毫秒） | 若传则 1～604800000 |
| source | 否 | string | 视频来源 | `live` / `vod` / `playback` |
| channelId | 否 | string | 频道 ID | 长度 0～100 |
| fileId | 否 | string | 文件 ID | 长度 0～100 |

### 回调与鉴权相关（本接口新增）

| 参数名 | 必填 | 类型 | 说明 |
|--------|------|------|------|
| portKey | 是 | string | 回调验签密钥，长度 1～100。服务端用其生成回调相关签名（与默认内置密钥二选一逻辑见实现）。 |
| apiUrl | 是 | string | 回调地址，须为合法 URI。非 `local` 环境下，状态与结果将 **POST** 到该地址（见下文「回调说明」）。 |
| timestamp | 是 | number | 时间戳，参与**本接口请求体**签名校验 |
| sign | 是 | string | **本接口请求体**签名，见「请求签名规则」 |

### 请求签名规则（调用本接口时）

与项目内其他 AI 接口一致，使用固定密钥 **`polyvAISign`**：

1. 取请求体中**除 `sign` 外**的全部字段（含 **`portKey`、`apiUrl`**）。
2. 将字段名按**字典序**排序。
3. 按 `key + value` 依次拼接；若 `value` 为对象，则使用 `JSON.stringify` 后的字符串。
4. 在拼接串**首尾**各加一段 `polyvAISign`。
5. 对整串做 **MD5**，结果转为**大写**十六进制，即为 `sign`。

**注意**：不要把 `sign` 字段参与拼接。

## 本接口同步响应

与入队接口相同：成功时返回任务已写入队列等业务结果；HTTP 状态码与 `status` / `code` / `message` 含义与 **`/summary/start`** 一致（如「添加成功」「重复添加」「任务正在运行」等）。具体字段见实现 `portResult` / `EmbeddingBase.add()`。

---

## 回调说明（总结过程与完成时）

以下行为在服务端 **`APP_ENV !== 'local'`** 时生效；本地环境通常仅打日志，不发起 HTTP 回调。

### 请求方式

- **方法**：`POST`
- **地址**：请求体中的 **`apiUrl`**（完整 URL，**不再追加**路径或查询参数；即自定义回调时 URL 与入参一致）。
- **Content-Type**：`application/json`（与 `axios` 默认序列化一致）。

### 回调请求体（表单字段含义）

服务端构造的对象大致为：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | 与任务入参中的任务 ID 一致 |
| status | string | 状态：`learning`（学习中）、`finish`（完成）、`fail`（失败）等 |
| code | number | 业务码，与阶段对应（见下表） |
| msg | string | 文案说明，如「学习中」「完成」「发生错误…」 |
| data | **string** | **JSON 字符串**。接收方需 **`JSON.parse(data)`** 后得到对象；内部字段见下一小节 |

**注意**：`data` 在传输层是**字符串**，不是嵌套 JSON 对象，需先解析再使用。

### `data` 解析后的结构（`JSON.parse` 之后）

合并规则（实现上为「同步状态时的扩展字段」与「完成时补充的大纲结果」合并）：

- **任意一次回调**中，`data` 解析后可能包含同步逻辑传入的字段（如敏感词等，与任务类型有关）。
- **`status === 'finish'` 且 `code === 200`** 时，在剪辑/字幕总结链路下，`SummarySrt` 会在完成回调中补充：
  - **`summary`**：`array`，大纲分段列表（详见下文「`data` 解析后对象字段说明」中的表格）。
  - **`introduction`**：`string`，整段视频的简介文案。
  - 若命中敏感词检测，可能另有 **`badwords`**（`string[]`）。

失败类回调（如 `status === 'fail'`）时，`donePayload` 通常不附带大纲内容，`data` 解析后可能为空对象 `{}` 或仅含错误相关扩展字段。

### 回调 `code` / `status` 与典型 `msg`（节选）

| status | 典型 code | 典型 msg | 说明 |
|--------|-----------|----------|------|
| learning | 301 | 学习中 | 任务已开始处理 |
| finish | 200 | 完成 | 处理完成；`data` 中可含 `summary`、`introduction` 等 |
| fail | 500 | 发生错误，错误信息:… | 处理异常 |
| fail | 501 | url不存在 | 字幕地址无效或无法得到内容 |
| fail | 502 | 内容为空 | 字幕内容为空 |
| fail | 503 / 504 等 | 向量生成失败等 | 处理阶段失败 |

（具体以线上实际回调为准。）

### 回调验签与 URL 说明（实现细节）

- 服务端在发起回调前，会使用 **`portKey`**（即请求体中的 `portKey`）作为密钥，对 **`{ timestamp }`**（当前毫秒时间戳）做与 `createApiSign` 相同的签名算法，生成 `sign`。
- **默认**剪辑业务会使用带 `?timestamp=…&sign=…` 的内置回调 URL；**本接口传入自定义 `apiUrl` 时**，实现上 **POST 的目标地址即为该 `apiUrl`，不在 URL 上附加 `timestamp`、`sign`**。若接收方需验签，请与服务端约定是否增加查询参数、请求头或其它鉴权方式。

内置默认密钥参考（未传 `portKey` 时剪辑侧另有默认值；**本接口已强制传 `portKey`**，回调签名以传入的 `portKey` 为准）：实现见 `SummarySrt.javaPortKey`、`EmbeddingBase.syncStatusToJava`。

---

## 回调示例

### 1. 学习中（`data` 可能为空对象字符串）

```json
{
  "id": "clip_xxx",
  "status": "learning",
  "code": 301,
  "msg": "学习中",
  "data": "{}"
}
```

### 2. 完成（`data` 为字符串，需二次解析）

外层 HTTP 体：

```json
{
  "id": "clip_xxx",
  "status": "finish",
  "code": 200,
  "msg": "完成",
  "data": "{\"badwords\":[],\"summary\":[{\"id\":1,\"title\":\"第一节\",\"startTime\":\"00:00:00\",\"endTime\":\"00:05:00\",\"startIndex\":0,\"endIndex\":10,\"summary\":[\"要点一\",\"要点二\"],\"keyword\":[\"关键词\"]}],\"introduction\":\"视频简介文案\"}"
}
```

对 `data` 做 `JSON.parse` 后示例：

```json
{
  "badwords": [],
  "summary": [
    {
      "id": 1,
      "title": "第一节",
      "startTime": "00:00:00",
      "endTime": "00:05:00",
      "startIndex": 0,
      "endIndex": 10,
      "summary": ["要点一", "要点二"],
      "keyword": ["关键词"]
    }
  ],
  "introduction": "视频简介文案"
}
```

#### `data` 解析后对象字段说明

完成回调里，`data` 解析得到的是**普通 JSON 对象**（上例）。字段由 `syncStatusToJava` 中的扩展数据与 `SummarySrt.donePayload` 合并而来，含义如下。

**根级字段**

| 字段 | 类型 | 说明 |
|------|------|------|
| badwords | `string[]` | 内容敏感词检测结果；无命中时可能为空数组 `[]`。与任务处理阶段是否走敏感词检测有关。 |
| summary | `object[]` | **大纲分段列表**（对应实现里 `getSummary().list`）。按分段/章节组织，元素顺序一般与 `startIndex` 一致。 |
| introduction | `string` | **整段视频的简介文案**（来自缓存/生成逻辑，与「分段」无关）。 |

说明：`getSummary` 内部还会返回视频维度的 `title` 字段，**回调的 `data` 里不会带上该顶层 `title`**，仅包含上表中的 `summary` 数组与 `introduction` 等。

**`summary` 数组中每一项（一个大纲分段）**

| 字段 | 类型 | 说明 |
|------|------|------|
| id | `number` | 该分段在库中的摘要记录 ID（`summary_info.id` / `summaryId`）。 |
| title | `string` | 该分段的**标题**（如章节名）。 |
| startTime | `string` | 分段在视频时间轴上的**开始时间**，常见为 `HH:mm:ss` 或同类时间字符串（与字幕时间格式一致）。 |
| endTime | `string` | 分段**结束时间**，格式同 `startTime`。 |
| startIndex | `number` | 在字幕/分片序列中的**起始序号**（整数，与业务侧字幕索引一致）。 |
| endIndex | `number` | **结束序号**，与 `startIndex` 同体系。 |
| summary | `string[]` | 该分段下的**要点句列表**（多句概要），来自 `summary_list` 多行汇总。与根上的 `summary` 数组同名，注意区分层级。 |
| keyword | `string[]` | 该分段关联的**关键词**列表，来自 `keyword_list`。 |

**命名提示**：根对象上的 `summary` 是「分段对象数组」；分段对象里的 `summary` 是「该段下的概要字符串数组」，避免混淆。

### 3. 失败

```json
{
  "id": "clip_xxx",
  "status": "fail",
  "code": 500,
  "msg": "发生错误，错误信息:xxx",
  "data": "{}"
}
```

---

## 请求示例（调用本接口）

```http
POST http://api-internal.polyv.net/ai/v1/video-clip/summary/cuplayer/start
Content-Type: application/json

{
  "id": "task-unique-id-001",
  "vid": "your-video-id",
  "srt": "https://example.com/path/to/subtitle.srt",
  "hasPunctuation": "Y",
  "isVip": "N",
  "name": "示例视频标题",
  "playTime": 3600000,
  "source": "vod",
  "portKey": "your-callback-secret-key",
  "apiUrl": "https://your-server.com/path/to/callback",
  "timestamp": 1740996607254,
  "sign": "YOUR_UPPERCASE_MD5_SIGN_INCLUDING_PORTKEY_AND_APIURL"
}
```

---

## 其它说明

- 若**不需要**自定义回调地址，可使用 **`POST /v1/video-clip/summary/start`**（无需 `portKey`、`apiUrl`），结果仍可通过 **GET `/v1/video-clip/summary`** 等接口按现有方式获取。
- **实现参考**：`src/port/video-clip/summary.ts`（`POST /summary/cuplayer/start`）、`src/common/EmbeddingSource/SummarySrt.ts`（`portKey` / `apiUrl`、`donePayload`）、`src/common/EmbeddingSource/EmbeddingBase.ts`（`syncStatusToJava`）、`src/common/common.ts`（`createApiSign`、`getSignParams`）。
