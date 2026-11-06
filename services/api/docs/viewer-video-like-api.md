## 观众视频点赞 API 文档

### 概述

本模块提供观众在观看页对视频进行点赞的能力，包括：

- **单个视频点赞接口**：`POST /viewer/like`
- **观众点赞过的视频列表接口**：`GET /viewer/liked-videos`

点赞行为为**可重复点赞、次数累加**，并通过 Redis 队列与定时任务异步落库，保证高性能。

### 数据库表结构

#### 1. `viewer_video_like` 表（观众视频点赞表）

存储观众对视频的点赞次数，(viewer_id, video_pool_id) 维度唯一。

| 字段名       | 类型        | 说明                                                 |
| ------------ | ----------- | ---------------------------------------------------- |
| id           | char(36)    | 主键ID，UUID                                        |
| viewer_id    | char(36)    | 观众ID                                              |
| video_pool_id| varchar(32) | 视频ID（`video_setting.video_pool_id`）             |
| like_count   | int unsigned| 该观众对该视频的点赞次数（可多次点赞累加）          |
| created_at   | datetime(6) | 创建时间                                            |
| updated_at   | datetime(6) | 更新时间                                            |

**索引与约束：**

- 主键：`PRIMARY KEY (id)`
- 唯一索引：`uk_viewer_video (viewer_id, video_pool_id)`
- 普通索引：`idx_viewer_id (viewer_id)`、`idx_video_pool_id (video_pool_id)`
- 外键：
  - `viewer_id` → `viewer(id)`（级联删除）
  - `video_pool_id` → `video_setting(video_pool_id)`（级联删除）

#### 2. `video_setting` 表扩展字段

为便于快速查询视频总点赞数，在 `video_setting` 表中新增：

| 字段名           | 类型        | 说明                                           |
| ---------------- | ----------- | ---------------------------------------------- |
| total_like_count | int unsigned| 该视频总点赞数（冗余，与 `viewer_video_like` 汇总一致） |

### 鉴权说明（观看页）

观看页相关接口统一使用 **观众 Token** 进行鉴权：

- **HTTP Header**：`x-auth-token`
- **说明**：与 `ViewerAuthGuard` 中读取的 Header 一致
- **Swagger Security 名称**：`viewer-token`

调用下面两个接口时，都必须在请求头中携带有效的 `x-auth-token`。

---

### 接口一：观众点赞视频

- **URL**：`POST /viewer/like`
- **鉴权**：`ViewerAuthGuard`（Header: `x-auth-token`）
- **说明**：
  - 观众对指定视频进行点赞
  - **同一观众可以对同一视频多次点赞**，点赞次数在后台累加
  - 接口返回的是 Redis 中的点赞总数（**近似实时值**），定时任务每 5 分钟将点赞队列批量落库并与 DB 对齐

#### 请求体（JSON）

```json
{
  "video_pool_id": "abc123video",
  "count": 10
}
```

字段说明：

- `video_pool_id`：视频池 ID，对应 `video_setting.video_pool_id`，必填，最长 32 字符。
- `count`：本次累加的点赞次数，**可选**，默认 `1`，最大 `100`。观看页可在前端将用户连续点击次数聚合后，一次性上报。

#### 响应体示例

成功示例：

```json
{
  "success": true,
  "message": "点赞成功",
  "data": {
    "videoPoolId": "abc123video",
    "totalLikeCount": 12
  }
}
```

失败示例（视频不存在）：

```json
{
  "success": false,
  "message": "视频不存在"
}
```

字段说明：

- `data.videoPoolId`：本次点赞的视频 ID
- `data.totalLikeCount`：当前视频的总点赞数（来自 Redis，稍后会与 DB 最终一致）

#### 业务规则

1. **多次点赞累加**：同一观众对同一视频的多次点击都会累加到 `like_count` 中。
2. **高性能设计**：
   - 每次点赞会：
     - 先确保从 DB 初始化 Redis 中的视频总点赞数缓存；
     - 在 Redis 中自增 `VIDEO_LIKE_COUNT_PREFIX + video_pool_id`；
     - 将 `{ viewerId, videoPoolId }` 追加到 `VIEWER_VIDEO_LIKE_QUEUE` 队列；
   - 后台定时任务每 5 分钟消费队列，批量更新 `viewer_video_like` 和 `video_setting.total_like_count`。
3. **视频合法性**：
   - 接口本身为了性能**不做强校验**，无效 `video_pool_id` 会在队列消费时被过滤。
   - 若后续逻辑增加视频存在性检查，视频不存在时会返回 `success: false`、`message: "视频不存在"`。

---

### 接口二：观众点赞过的视频列表

- **URL**：`GET /viewer/liked-videos`
- **鉴权**：`ViewerAuthGuard`（Header: `x-auth-token`）
- **说明**：分页返回当前观众点赞过的视频列表（按最近更新时间倒序）。

#### 查询参数

- `page`：页码，默认 1
- `pageSize`：每页数量，默认 10

示例：

```bash
GET /viewer/liked-videos?page=1&pageSize=10
```

#### 响应体示例

```json
{
  "success": true,
  "message": "获取点赞视频列表成功",
  "data": {
    "list": [
      {
        "video_pool_id": "abc123video",
        "title": "示例视频标题",
        "like_count": 5,
        "updated_at": "2025-01-01T12:00:00.000Z"
      }
    ],
    "total": 1,
    "page": 1,
    "pageSize": 10
  }
}
```

字段说明：

- `list[].video_pool_id`：视频池 ID
- `list[].title`：视频标题（来自 `video_setting`）
- `list[].like_count`：该观众对该视频的点赞次数
- `list[].updated_at`：该观众最近一次对该视频的点赞时间

---

### 观看页前端调用示例（代码参考）

以下是观看页中调用点赞接口的示例代码（以浏览器原生 `fetch` 为例，可根据实际框架封装到请求工具中使用）。

#### 1. 点赞按钮点击事件

```ts
async function likeVideoOnPlayer(options: {
  apiBaseUrl: string;      // 如 https://api.example.com
  viewerToken: string;     // 观众 x-auth-token
  videoPoolId: string;     // 当前播放视频的 video_pool_id
  onCountUpdate?: (count: number) => void; // 更新 UI 中的点赞数
}) {
  const { apiBaseUrl, viewerToken, videoPoolId, onCountUpdate } = options;

  const resp = await fetch(`${apiBaseUrl}/viewer/like`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-auth-token': viewerToken
    },
    body: JSON.stringify({
      video_pool_id: videoPoolId,
      // 可选：将短时间内连续点击次数聚合后一次性上报
      count: 10
    })
  });

  const result = await resp.json();

  if (!result.success) {
    // 可以根据实际 UI 提示失败原因
    console.warn('点赞失败：', result.message);
    return;
  }

  const totalLikeCount = result.data?.totalLikeCount ?? 0;
  onCountUpdate?.(totalLikeCount);
}
```

#### 2. 观看页集成思路

1. 播放器就绪时，从后端/路由中获取当前视频的 `video_pool_id`。
2. 观众登录或鉴权成功后，拿到观众的 `x-auth-token` 并缓存在前端（例如内存、`localStorage` 或全局状态）。
3. 点赞按钮点击时调用 `likeVideoOnPlayer`：
   - 传入 `apiBaseUrl`、`viewerToken`、`videoPoolId`；
   - 在 `onCountUpdate` 中更新本地显示的点赞数字（如按钮右侧的数字）。
4. 如需展示「我点赞过的视频」列表，可在「个人中心 / 历史记录」页面中调用 `GET /viewer/liked-videos` 接口，并渲染返回的 `list`。

---

### 错误处理规范

所有接口都使用统一的返回格式：

```json
{
  "success": false,
  "message": "错误描述信息"
}
```

观看页前端在处理接口返回时，建议遵循：

1. 先判断 `success` 字段；
2. 失败时使用 `message` 做为用户提示文案或日志文本；
3. 根据业务需求选择是否进行重试、回退 UI 状态等操作。

