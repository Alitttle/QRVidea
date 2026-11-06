## createTask

> apisix-internal-test.polyv.net 测试环境域名  
  apisix-internal.polyv.net 线上环境域名

**接口说明**:createTask

**接口地址**:`/v1/smart-subtitle/create`

**请求方式**：`post`

**consumes**:`["application/json"]`

**produces**:`["*/*"]`

**请求参数**：

| 参数名称 | 说明 | in | 是否必须 | 类型 | schema |
| ------------ | -------------------------------- |-----------|--------|----|--- |
| taskCreateReq | desc: 创建智能字幕任务 | body | false | SmartSubtitleTaskCreateReq | [SmartSubtitleTaskCreateReq](#/menuLi/v1/smart-subtitle/create/_SmartSubtitleTaskCreateReq) |




**schema属性说明**

**SmartSubtitleTaskCreateReq**

| 参数名称 | 说明 | in | 是否必须 | 类型 | schema |
| ------------ | -------------------------------- |-----------|--------|----|--- |
| autoApplyEnabled | 是否自动发布字幕, 新加的参数, 默认不发布 | body | false | string |   |
| businessParamJson | 业务参数json | body | false | string |   |
| businessType | 业务类型 | body | false | string |   |
| language | 识别语言, 支持的语言可以参看 {@link SubtitleLanguageEnum SubtitleLanguageEnum} | body | false | string |   |
| priority | 优先级, 1 ~ 10, 10是最低的 | body | false | int32 |   |
| repetitionEnabled | 是否允许重复任务, 默认允许 | body | false | string |   |
| userId | 注意一下, 为了简化从header上获取签名的userId和userId的赋值和传递,
 当前类的这个userId是从header上获取出来后set进去的, 会覆盖掉参数传过来的userId(如果参数有传的话), 如果需要用到参数传过来的userId, 请勿继承本类. | body | false | string |   |
| vid | vid | body | false | string |   |
| vodChildUserId | 子账号userId | body | false | string |   |





**响应数据**:


```json
{
    "code": 0,
    "data": 0,
    "encryption": true,
    "error": {
        "code": 0,
        "desc": ""
    },
    "requestId": "",
    "status": "",
    "success": true
}
```



**响应参数说明**:

| 参数名称 | 说明 | 类型 | schema |
| ------------ | -------------------|-------|----------- |
| code | 状态码，与 http 状态码相同，用于确定基本的响应状态 | int32 |   |
| data | 成功响应的数据 | int64 |   |
| encryption | 数据是否加密 | boolean |   |
| error | 失败响应的错误信息，成功则为空 | string | [Error](#/menuLi/v1/smart-subtitle/create/_Error) |
| requestId | 请求ID，每次请求生成的唯一的 UUID，仅可用于排查、调试，不应该和业务挂上钩 | string |   |
| status | 响应结果，由业务决定，成功返回success，失败返回error | string |   |
| success |  | boolean |   |




**schema属性说明**

**Error**

| 参数名称 | 说明 | 类型 | schema |
| ------------ | ------------------|--------|----------- |
| code | 错误代码，用于确定具体的错误原因 see ErrorCode | int32 |  |
| desc | 错误描述，与 error.code 对应 | string |  |





**响应状态码说明**:

| 状态码 | 说明 | schema |
| ------------ | -------------------------------- |---------------------- |
| 200 | OK | ResponseVO«long» |
| 201 | Created |  |
| 401 | Unauthorized |  |
| 403 | Forbidden |  |
| 404 | Not Found |  |




---

## Cuplayer 章节大纲相关接口（新增）

> 以下接口为 `polyv-cuplayer-node` 服务侧接口，供前端调用。

### 1) 开始生成章节大纲

- **接口地址**: `/video/outline/start`
- **请求方式**: `POST`
- **鉴权**: `manage-token`（`x-auth-token`）

**请求参数**:

```json
{
  "vid": "视频ID(支持 vid 或 video_pool_id)"
}
```

**响应 data**:

```json
{
  "videoPoolId": "标准化后的 video_pool_id",
  "status": "success|processing|waiting_srt"
}
```

- `success`: 该字幕对应大纲已存在（命中去重）
- `processing`: 已发起大纲生成任务
- `waiting_srt`: 字幕不存在，已创建字幕任务并进入轮询

### 2) 获取章节大纲（观看页）

- **接口地址**: `/video/viewer/outline`
- **请求方式**: `GET`
- **鉴权**: `viewer-token`（`x-auth-token`）

**请求参数（query）**:

| 参数名称 | 是否必须 | 类型 | 说明 |
|---|---|---|---|
| videoPoolId | 是 | string | 视频ID（支持 vid 或 video_pool_id） |

**响应 data**:

```json
{
  "videoPoolId": "视频ID",
  "status": "pending|processing|waiting_srt|success|failed",
  "introduction": "大纲简介",
  "outline": []
}
```

### 3) 修改已生成章节大纲

- **接口地址**: `/video/outline/update`
- **请求方式**: `POST`
- **鉴权**: `manage-token`（`x-auth-token`）

**请求参数**:

`outline` 为章节数组；每项须包含 `id`、`title`、`startTime`、`endTime`、`keyword`（字符串数组）；`summary` 可选（可为字符串或其它 JSON，由上游模型决定）。

```json
{
  "videoPoolId": "视频ID(支持 vid 或 video_pool_id)",
  "introduction": "新的简介，可选",
  "outline": [
    {
      "id": 5004,
      "title": "章节标题",
      "startTime": "00:00:04,090",
      "endTime": "00:01:37,480",
      "keyword": ["关键词1", "关键词2"],
      "summary": "本段摘要"
    }
  ]
}
```

**响应说明**:

- 成功：`message = "修改成功"`
- 失败：`message = "章节大纲不存在"`

### 4) 大纲回调接口（服务间）

- **接口地址**: `/video/outline/callback`
- **请求方式**: `POST`
- **用途**: 接收 AI 服务异步回调，不由前端直接调用。
