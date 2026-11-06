# 设置视频大纲开关并按需生成（前端接入）

## 接口说明

用于设置指定视频的「章节大纲开关」，并在开启时按需发起大纲生成。  
该接口为异步任务入口，前端调用后可再通过查询接口获取最终结果。

- Controller: `POST /video/outline/start`
- 鉴权: `manage-token`（请求头 `x-auth-token`）

---

## 请求信息

| 项           | 值                     |
| ------------ | ---------------------- |
| URL          | `/video/outline/start` |
| Method       | `POST`                 |
| Content-Type | `application/json`     |

### 请求体参数

| 字段           | 类型   | 必填 | 说明                                                                         |
| -------------- | ------ | ---- | ---------------------------------------------------------------------------- |
| vid            | string | 是   | 视频 ID（支持传 `vid` 或 `video_pool_id`，服务端会自动提取 `video_pool_id`） |
| outlineEnabled | string | 是   | 大纲开关：`Y` 开启，`N` 关闭                                                 |

### 请求示例

```json
{
  "vid": "1f2e3d4c5b_xxx",
  "outlineEnabled": "Y"
}
```

---

## 响应结构

统一使用 `portResult`：

```json
{
  "status": "success|fail|error|404",
  "message": "说明文本",
  "statusCode": 200,
  "data": {},
  "success": true
}
```

---

## data 字段说明

| 字段           | 类型   | 说明                                 |
| -------------- | ------ | ------------------------------------ |
| videoPoolId    | string | 标准化后的视频 ID（`video_pool_id`） |
| outlineEnabled | string | 当前保存的大纲开关：`Y`/`N`          |
| status         | string | 当前任务状态                         |

`status` 可能值：

- `disabled`：已关闭大纲开关，不触发生成
- `success`：开启状态下，该视频已有大纲，可直接展示
- `processing`：开启状态下，已发起大纲任务，等待回调完成
- `waiting_srt`：开启状态下，当前无字幕，已创建字幕任务并进入轮询队列

---

## 响应示例

### 1) 关闭大纲开关

```json
{
  "status": "success",
  "message": "已关闭视频大纲",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "outlineEnabled": "N",
    "status": "disabled"
  },
  "success": true
}
```

### 2) 开启后已存在大纲（可直接展示）

```json
{
  "status": "success",
  "message": "章节大纲已存在",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "outlineEnabled": "Y",
    "status": "success"
  },
  "success": true
}
```

### 3) 开启后已开始生成大纲

```json
{
  "status": "success",
  "message": "章节大纲任务已开始",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "outlineEnabled": "Y",
    "status": "processing"
  },
  "success": true
}
```

### 4) 开启后字幕不存在，已创建字幕任务

```json
{
  "status": "success",
  "message": "字幕生成任务已创建，等待处理中",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "outlineEnabled": "Y",
    "status": "waiting_srt"
  },
  "success": true
}
```

---

## 前端调用建议

1. 用户在视频详情页切换开关时调用本接口（幂等可重复调用）。
2. 当开关关闭（`status=disabled`）时，前端可直接隐藏大纲区域。
3. 当开关开启且返回 `status=success`，立刻调用大纲查询接口渲染。
4. 当返回 `processing` 或 `waiting_srt`，每 5~10 秒轮询查询接口，直到结果可展示。
5. 轮询超时（例如 3~5 分钟）可提示用户稍后重试。

---

## 配套查询接口

### 接口信息

| 项     | 值                                                        |
| ------ | --------------------------------------------------------- |
| URL    | `/video/viewer/outline`                                   |
| Method | `GET`                                                     |
| 鉴权   | `viewer-token` 或 `manage-token`（请求头 `x-auth-token`） |

### 请求参数（Query）

| 字段        | 类型   | 必填 | 说明                                                                         |
| ----------- | ------ | ---- | ---------------------------------------------------------------------------- |
| videoPoolId | string | 是   | 视频 ID（支持传 `vid` 或 `video_pool_id`，服务端会自动提取 `video_pool_id`） |

### 请求示例

```http
GET /video/viewer/outline?videoPoolId=1f2e3d4c5b_xxx
```

---

### data 字段说明

> 统一返回 `portResult`，以下为 `data` 的业务字段。

| 字段           | 类型   | 说明                                 |
| -------------- | ------ | ------------------------------------ |
| videoPoolId    | string | 标准化后的视频 ID（`video_pool_id`） |
| status         | string | 当前大纲状态                         |
| introduction   | string | 大纲简介                             |
| outline        | array  | 章节大纲数组                         |
| lastError      | string | 失败原因（仅失败或异常场景可能有值） |
| srtUrl         | string | 字幕地址（已拿到字幕时返回）         |
| outlineEnabled | string | 仅在关闭场景返回，值为 `N`           |

`status` 可能值：

- `disabled`：视频已关闭大纲功能，不返回大纲内容
- `pending`：尚未生成（当前没有大纲记录）
- `processing`：大纲生成中
- `waiting_srt`：等待字幕生成中
- `success`：大纲生成完成
- `failed`：大纲生成失败

---

### 响应示例

#### 1) 开关关闭（不返回大纲）

```json
{
  "status": "success",
  "message": "",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "outlineEnabled": "N",
    "status": "disabled",
    "introduction": "",
    "outline": []
  },
  "success": true
}
```

#### 2) 尚未生成

```json
{
  "status": "success",
  "message": "",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "status": "pending",
    "introduction": "",
    "outline": []
  },
  "success": true
}
```

#### 3) 已生成成功

```json
{
  "status": "success",
  "message": "",
  "statusCode": 200,
  "data": {
    "videoPoolId": "1f2e3d4c5b",
    "status": "success",
    "introduction": "视频简介文案",
    "outline": [
      {
        "id": 1, // 总结id
        "title": "第一节", // 当前章节名称
        "startTime": "00:00:00", // 当前章节位于视频的开始时间，用户可以修改开始时间，做调整
        "endTime": "00:05:00", // 当前章节位于视频的结束时间，用户可以修改结束时间，做调整
        "startIndex": 0, // 章节对应的开始字幕位于srt字幕文件的序号
        "endIndex": 10, // 章节对应的结束字幕位于srt字幕文件的序号
        "summary": ["要点一", "要点二"], // 当前章节的要点
        "keyword": ["关键词"] // 当前章节的关键词
      }
    ],
    "lastError": "",
    "srtUrl": "https://xx/xx.srt" // 视频字幕地址
  },
  "success": true
}
```

---

### 与回调数据关系

- AI 回调 `data` 在 `JSON.parse` 后的 `summary` -> 对应此接口 `outline`
- AI 回调 `data` 的 `introduction` -> 对应此接口 `introduction`
