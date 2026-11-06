下面是可直接转给前端的接口说明（路径以项目未配置 `globalPrefix` 为前提，若你们环境有统一前缀，请在前面补上）。

---

## 获取专栏视频列表

### 基本信息

| 项       | 说明                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **方法** | `GET`                                                                                                                          |
| **路径** | `/video-column/:rid/videos`                                                                                                    |
| **说明** | 按专栏 **8 位字符串 ID（rid）** 分页拉取该专栏下的视频；服务端会校验专栏 **已上架**（`shelfStatus === 1`），未上架会拒绝访问。 |
| **鉴权** | 控制器上 **未** 挂管理端/观众 Token 守卫，按当前实现视为 **公开接口**（仍受「专栏须已上架」限制）。                            |

### 路径参数

| 参数  | 类型     | 必填 | 说明                                                       |
| ----- | -------- | ---- | ---------------------------------------------------------- |
| `rid` | `string` | 是   | 专栏 8 位字符串 ID，例如 `a1b2c3d4`（长度 8，会 `trim`）。 |

### 查询参数（Query）

| 参数       | 类型     | 必填 | 默认值 | 说明                                                                                                                                                            |
| ---------- | -------- | ---- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page`     | `number` | 否   | `1`    | 页码，整数且 ≥ 1。                                                                                                                                              |
| `pageSize` | `number` | 否   | `10`   | 每页条数，整数且 ≥ 1。                                                                                                                                          |
| `keyword`  | `string` | 否   | —      | **在本接口实际行为**：按 **视频标题** 模糊匹配（`LIKE %keyword%`），不是专栏名称/简介搜索。与 `QueryVideoColumnDto` 在 Swagger 里的文案不一致时，以本行为为准。 |

### 成功响应包装（`portResult`）

HTTP 200 时， body 为统一结构：

```ts
{
  status: 'success',
  message: '获取专栏视频列表成功',
  statusCode: 200,
  success: true,
  data: {
    list: VideoItem[],  // 见下
    total: number,      // 符合条件的总条数（分页用）
    page: number,
    pageSize: number,
  }
}
```

### `data.list` 单项字段（实际运行结果）

每条在 **视频基础信息** 上，还会带上专栏关联与统计字段。与 Swagger 里 `VideoColumnVideoListResponseDto` 相比，**真实返回更完整**，建议前端按下列字段对接（或自己收窄类型）。

**来自视频基础信息（`VideoBasicInfoDto` 一类）的常见字段：**

- `videoPoolId`：视频 ID
- `title`：标题
- `describ`：描述（可选）
- `coverImage` / `coverImageBig`：封面
- `duration` / `durationFormatted`：时长
- `playCount`：播放次数
- `status`：视频状态

**专栏内排序与关联：**

- `updateTime`：关联记录更新时间
- `order`：专栏内排序（升序）
- `relationId`：分类/专栏与视频的关联 ID（实现里会返回，Swagger 未单独标出）
- `totalLikeCount`：点赞数（实现里从 `videoSetting` 带出，Swagger 未标出）

**本接口在 `getVideosByRid` 链路里额外合并的统计：**

- `viewCount`：该视频在该专栏维度下的浏览总数
- `viewerCount`：该视频在该专栏维度下去重访客数

> **提示**：OpenAPI 上若仍写的是 `VideoColumnVideoListResponseDto`，可能 **未包含** `viewCount`、`viewerCount`、`relationId`、`totalLikeCount`；联调请以实际响应为准或让后端同步改 Swagger 为 `VideoColumnVideoListWithViewerCountResponseDto` 并补全扩展字段。

### 错误情况（常见）

| HTTP  | 场景                                           |
| ----- | ---------------------------------------------- |
| `404` | 专栏不存在（`rid` 查不到）                     |
| `403` | 专栏未上架（`shelfStatus !== 1`）              |
| `400` | 查询参数校验失败（如 `page`、`pageSize` 非法） |
| `500` | 服务内部错误                                   |

Nest 会把 `HttpException` 转成对应状态码；具体 `message` 以接口返回为准。

### 请求示例

```http
GET /video-column/a1b2c3d4/videos?page=1&pageSize=10&keyword=入门
```

### 前端对接建议

1. 分页使用 `data.total`、`data.page`、`data.pageSize`；列表用 `data.list`。
2. TypeScript 类型建议单独定义「专栏视频项」，至少包含 `viewCount`、`viewerCount`，避免只按 Swagger 旧 DTO 导致缺字段。
3. 搜索文案若产品要写「搜标题」，与实现一致；不要照抄「搜专栏名称」的通用 DTO 描述。

---

如果你希望这份说明落在仓库里（例如 `docs/api/video-column.md`），可以说一下路径我可以按你们规范整理成文件。
