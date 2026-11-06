# 用户视频/专栏分类 API 说明（管理端 + 观看页只读）

面向**管理后台**前端：在账号维度下维护「分类树」，并在分类下挂载**视频**或**专栏**。其中 **分类树懒加载** 与 **分类下详细分页列表** 也会在**观看页**调用：这两个接口**不需要**管理端 token，但必须通过 Query 传入 **`polyvUserId`**（与登录态中的 **`ccUserId`** 一致，即 Polyv 分表 `cata_*` 使用的 `userid`）。

**数据源（当前实现）**

- **分类树**：Polyv 库 `cata_*` 分表（与 `GET /cata/*` 一致），`userid` 使用管理端登录用户的 **`ccUserId`**。
- **分类下条目与排序**：Cuplayer 库表 **`cata_content_item`**（`user_id` 与 `video_setting.userId` 一致）；路径参数 **`categoryId` 即 Polyv 的 `cataid`**。
- **视频在 Polyv 侧的归类**：写入/移动视频时同时更新 **`video_pool_*` 的 `cataid` / `catatree`**（与 `CataService` 行为对齐）。

历史表 `user_video_category` / `user_category_item` 首版不再参与本组接口的业务写入；与现有 `video_setting`、`video_column` 仍通过外键/校验打通。

---

## 一、业务概述

### 1.1 能力

| 能力       | 说明                                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 分类树     | 每个登录用户一套分类；支持父子结构，**最多 4 级**（level 1→2→3→4）。                                                                                       |
| 懒加载列表 | 首页只拉「根分类」；点击某节点若 `hasChildren === true`，再带 `parentId` 请求子级。**公开接口**，须带 `polyvUserId`。                                      |
| 观看页列表 | `GET .../items/detailed` 为**公开接口**，须带 `polyvUserId`；用于展示某分类下视频/专栏详情分页（与管理端同一数据源）。                                     |
| 挂视频     | 服务端先调 Polyv 侧校验视频（`getVideoPoolByPoolId`），归属当前用户后才允许关联；若 Cuplayer 中尚无 `video_setting` 行，会**自动插入**（标题取自 Polyv）。 |
| 挂专栏     | 校验专栏归属当前用户（与专栏模块 classify 一致）。                                                                                                         |
| 条目排序   | 对分类内**视频与专栏混合列表**调整顺序（`POST .../change-item-order`），与 `GET .../items` 展示顺序一致；序号从 1 起。                                     |
| 防连点     | 创建分类接口带短时 Redis 锁（同一用户重复提交会提示繁忙）。                                                                                                |

### 1.2 数据关系（概念）

- **cata\_\*（Polyv）**：分类节点；`parentid`、父子关系见 Polyv 分类设计。
- **cata_content_item（Cuplayer）**：某 `cataid` 下的一条「成员」；`item_type` 为 `video` 或 `column`。
  - 视频：`video_pool_id` → `video_setting.video_pool_id`。
  - 专栏：`column_id` → `video_column.columnId`。

### 1.3 推荐前端流程

1. 进入页面（管理端或观看页）：`GET /user-video-category/tree?polyvUserId={ccUserId}`（无 `parentId`）→ 渲染第一级。
2. 用户展开节点：`GET /user-video-category/tree?polyvUserId={ccUserId}&parentId={categoryId}` → 渲染子级。
3. 进入某分类详情/配置：
   - 轻量列表（**需管理端 token**）：`GET /user-video-category/{categoryId}/items`
   - 详细分页列表（**观看页可不调 token**）：`GET /user-video-category/{categoryId}/items/detailed?polyvUserId={ccUserId}&page=1&pageSize=10`
4. 添加视频/专栏：`POST .../item/video` 或 `POST .../item/column`。
5. 调整列表顺序（可选）：与 `GET .../items` 返回数组**下标一致**（第 1 条即数组首条），调用 `POST .../{categoryId}/change-item-order`（`currentIndex` / `newIndex`）。
6. 移除某条关联：`DELETE .../item/{relationId}`（`relationId` 来自列表接口）。

---

## 二、鉴权

### 2.1 需要管理端登录的接口

与专栏管理等管理端接口一致：

| 项      | 说明                               |
| ------- | ---------------------------------- |
| Guard   | `ManageAuthGuard`                  |
| Header  | `x-auth-token`（管理端登录 token） |
| Swagger | `manage-token`                     |

未登录或 token 无效时返回 401，由全局异常处理统一包装。

**适用**：创建/更新/删除分类、挂视频/专栏、调序、移除条目、`GET .../:categoryId/items`（轻量分页列表）等。

### 2.2 公开接口（无需 `x-auth-token`）

以下接口**不**走 `ManageAuthGuard`，观看页可直接请求：

| 方法 / 路径                                           | 说明                            |
| ----------------------------------------------------- | ------------------------------- |
| `GET /user-video-category/tree`                       | 分类树懒加载                    |
| `GET /user-video-category/:categoryId/items/detailed` | 分类下视频/专栏**详细**分页列表 |

**共同要求**：Query 中必须传 **`polyvUserId`**（字符串，非空），值为该账号在 Polyv 侧的 **`userid`**，与管理端登录后 JWT 里的 **`ccUserId`** 一致。服务端用其访问 `cata_*` 分表，并作为 Cuplayer `cata_content_item.user_id` 的查询维度（当前实现下与 `video_setting.userId` 同源约定）。

**安全提示**：知道 `polyvUserId` 与 `categoryId` 即可拉取该分类下公开列表；请勿把 `polyvUserId` 暴露在可猜测的公共链接中，观看页建议由内嵌配置或受控路由下发，而非随意拼接。

---

## 三、统一响应结构（portResult）

业务接口多为下列结构（具体字段以实际返回为准）：

```json
{
  "success": true,
  "status": "success",
  "statusCode": 200,
  "message": "说明文案",
  "data": {}
}
```

失败时 `success: false`，`status` 多为 `fail` 或 `error`，`message` 为可读原因。校验类错误可能由全局 `ValidationPipe` 返回 400。

---

## 四、接口列表

基础路径：**`/user-video-category`**（若网关有统一前缀，请在前端环境配置中拼接）。

### 4.1 创建分类

- **方法 / 路径**：`POST /user-video-category/create`
- **说明**：在指定父节点下创建分类；父级为第 4 级时不能再建子级。
- **Body（JSON）**

| 字段          | 类型           | 必填 | 说明                              |
| ------------- | -------------- | ---- | --------------------------------- |
| categoryName  | string         | 是   | 名称，最长 128                    |
| parentId      | number \| null | 否   | 父分类 id；不传或 null 表示根分类 |
| sortOrder     | number         | 否   | 同级排序，默认 0                  |
| coverImageUrl | string         | 否   | 分类封面图地址，最长 500          |
| description   | string         | 否   | 分类说明，最长 5000               |

- **成功 data 示例**：`{ "category": { "categoryId", "userId", "parentId", "categoryName", "coverImageUrl", "description", "sortOrder", "level", ... } }`

---

### 4.2 更新分类

- **方法 / 路径**：`POST /user-video-category/update`
- **说明**：可改名称、排序、封面、说明、父节点；改父节点时服务端会校验不超过 4 级、且不能挂到自己子孙下。
- **Body（JSON）**

| 字段          | 类型           | 必填 | 说明                                                            |
| ------------- | -------------- | ---- | --------------------------------------------------------------- |
| categoryId    | number         | 是   | 要更新的分类 id                                                 |
| categoryName  | string         | 否   | 新名称                                                          |
| sortOrder     | number         | 否   | 新排序                                                          |
| coverImageUrl | string \| null | 否   | 封面图地址，最长 500；不传不改，`null` 或空字符串表示清空       |
| description   | string \| null | 否   | 分类说明，最长 5000；不传不改，`null` 或空字符串表示清空        |
| parentId      | number \| null | 否   | **仅当需要改父节点时传**；`null` 表示移到根；不传表示不改父节点 |

---

### 4.3 分类列表（懒加载）

- **方法 / 路径**：`GET /user-video-category/tree`
- **鉴权**：**公开**，无需 `x-auth-token`。
- **Query**

| 参数        | 类型   | 必填   | 说明                                                                  |
| ----------- | ------ | ------ | --------------------------------------------------------------------- |
| polyvUserId | string | **是** | Polyv / CC 用户 id（`cata_*` 的 `userid`，与 `ccUserId` 一致）        |
| parentId    | number | 否     | 不传：只返回**第一级（根）**；传某分类 id：返回该分类的**直接子分类** |

- **成功 data**：数组，每项：

| 字段          | 类型           | 说明                             |
| ------------- | -------------- | -------------------------------- |
| categoryId    | number         | 分类 id                          |
| parentId      | number \| null | 父 id，根为 null                 |
| categoryName  | string         | 名称                             |
| coverImageUrl | string \| null | 封面图地址，未设置时为 null      |
| description   | string \| null | 分类说明，未设置时为 null        |
| sortOrder     | number         | 排序                             |
| level         | number         | 1～4                             |
| hasChildren   | boolean        | 是否还有下级（用于是否展示展开） |

---

### 4.4 删除分类

- **方法 / 路径**：`DELETE /user-video-category/:categoryId`
- **说明**：删除该节点；子分类随数据库外键 **CASCADE** 一并删除（请先在前端做二次确认）。

---

### 4.5 向分类添加视频（支持批量）

- **方法 / 路径**：`POST /user-video-category/item/video`
- **说明**：
  - 使用传入的 `videoPoolIds`（每项可为带 `_p` 等后缀的 vid，服务端会规范化，例如 `p7db5b91c383450285aec580425c5f12_p`）请求 Polyv 分表；**不存在或非当前用户**的条目记入 `failed`，不阻断其余成功项。
  - 若 Cuplayer `video_setting` 中尚无该视频，会**插入**一行（标题来自 Polyv）。
  - 同一分类下同一视频不可重复添加（重复项记入 `failed`）。
  - 分类内 **`sortOrder` 由服务端生成**：当前该分类下条目 `sort_order` 的最大值 + 固定间隔（与专栏 classify 新增视频一致），多条按请求顺序依次排在**列表末尾**。
- **Body（JSON）**

| 字段         | 类型     | 必填 | 说明                                                                              |
| ------------ | -------- | ---- | --------------------------------------------------------------------------------- |
| categoryId   | number   | 是   | 目标分类 id                                                                       |
| videoPoolIds | string[] | 是   | 视频池 id 列表，每项最长 64 字符（与 `video_setting.video_pool_id` / 上传侧一致） |

- **成功 data 示例**：`{ "items": [{ "relationId": 1, "videoPoolId": "规范化后的池id" }], "failed": [{ "videoPoolId": "...", "message": "..." }] }`（无失败项时可省略 `failed`）

---

### 4.6 向分类添加专栏（支持批量）

- **方法 / 路径**：`POST /user-video-category/item/column`
- **说明**：专栏须属于当前用户；同一分类下同一专栏不可重复（重复记入 `failed`）。
  - **`sortOrder` 由服务端生成**（与添加视频相同规则），多条按请求顺序依次排在列表末尾。
- **Body（JSON）**

| 字段       | 类型     | 必填 | 说明                                           |
| ---------- | -------- | ---- | ---------------------------------------------- |
| categoryId | number   | 是   | 目标分类 id                                    |
| columnIds  | number[] | 是   | `video_column.columnId` 列表（去重后依次处理） |

- **成功 data 示例**：`{ "items": [{ "relationId": 1, "columnId": 10 }], "failed": [...] }`（无失败项时可省略 `failed`）

---

### 4.7 调整分类内条目顺序（视频 + 专栏）

- **方法 / 路径**：`POST /user-video-category/:categoryId/change-item-order`
- **说明**：
  - 作用于该分类下 **全部成员**（视频与专栏），顺序与 **`GET .../items` 返回数组完全一致**：`sortOrder` 升序，同分则 `relationId` 升序；**序号 1 = 列表第 1 条**（与前端展示顺序对齐）。
  - 请求体字段与专栏「调整专栏视频顺序」相同（`currentIndex` / `newIndex`，从 1 开始），仅语义上此处为**混合列表**。
- **Body（JSON）**

| 字段         | 类型   | 必填 | 说明                                            |
| ------------ | ------ | ---- | ----------------------------------------------- |
| currentIndex | number | 是   | 当前条目在**与 items 一致**的列表中的序号（≥1） |
| newIndex     | number | 是   | 目标序号（≥1）                                  |

- **成功**：`message` 一般为「调整顺序成功」；`currentIndex === newIndex` 时可能返回「顺序未变化」。分类下无任何条目时失败（如「该分类下暂无内容」）。

---

### 4.8 移除分类下的视频或专栏

- **方法 / 路径**：`DELETE /user-video-category/item/:relationId`
- **说明**：只删中间表记录，不删 `video_setting` / 专栏本身。
- **路径参数**：`relationId` = `cata_content_item.relation_id`（来自下列表接口）。

---

### 4.9 分类下的视频与专栏列表

- **方法 / 路径**：`GET /user-video-category/:categoryId/items`
- **说明**：
  - 仅返回**当前登录用户**名下该 `categoryId` 的分类；无权限或不存在时失败（如「分类不存在」）。
  - 列表顺序与 **`POST .../change-item-order`** 一致：`sortOrder` 升序，同分则 `relationId` 升序。
  - **分页**：先按上述顺序排好整表，再对结果切片；`total` 为分类下条目总数（不分页）。
  - 每条在基础字段外带 **`detail`**：
    - **视频**：与后台 `GET /video/get-video-info`（`vid` = `videoPoolId`、`userid` = CC 用户 id）返回的 **data** 一致，由 `videoService.getVideoInfo` 生成；视频池不存在等失败时 `detail` 为 `null`。
    - **专栏**：与 `GET /video-column/:rid`（`:rid` 可为专栏 `rid` 或 **`columnId` 数字字符串**）返回的 **data** 一致，由 `videoColumnService.findOne` 生成；专栏不存在或异常时 `detail` 为 `null`。

- **Query**

| 参数     | 类型   | 必填 | 默认值 | 说明            |
| -------- | ------ | ---- | ------ | --------------- |
| page     | number | 否   | 1      | 页码，从 1 开始 |
| pageSize | number | 否   | 10     | 每页条数        |

- **成功 data 结构**

| 字段     | 类型   | 说明             |
| -------- | ------ | ---------------- |
| list     | array  | 当前页条目       |
| total    | number | 该分类下条目总数 |
| page     | number | 当前页码         |
| pageSize | number | 当前每页条数     |

- **`list` 单项（视频，`itemType === "video"`）**

| 字段        | 类型           | 说明                             |
| ----------- | -------------- | -------------------------------- |
| relationId  | number         | 中间表 id，删除时用              |
| itemType    | string         | `video`                          |
| sortOrder   | number         | 排序                             |
| videoPoolId | string         | 视频池 id（`vid`）               |
| detail      | object \| null | 与 `get-video-info` 的 data 一致 |

- **`list` 单项（专栏，`itemType === "column"`）**

| 字段       | 类型           | 说明                                                           |
| ---------- | -------------- | -------------------------------------------------------------- |
| relationId | number         | 中间表 id                                                      |
| itemType   | string         | `column`                                                       |
| sortOrder  | number         | 排序                                                           |
| columnId   | number         | 专栏 id                                                        |
| detail     | object \| null | 与 `GET /video-column/:rid` 的 data 一致（含 `videoCount` 等） |

---

### 4.10 分类下的视频与专栏**详细分页**列表

- **方法 / 路径**：`GET /user-video-category/:categoryId/items/detailed`
- **鉴权**：**公开**，无需 `x-auth-token`；须传 **`polyvUserId`**（含义同 **4.3**）。
- **说明**：
  - 返回分类内条目的分页结果（按 `sortOrder ASC, relationId ASC`）。
  - 与 **4.9 `.../items`** 的差异：`items` 的 `detail` 对齐 **`get-video-info` / 专栏 `findOne`**；本接口的 `detail` 为另一套聚合：
    - `itemType = video`：`detail` 与素材分组视频列表风格一致（`getVideosBasicInfo` 等，含标题、封面、时长、点赞等）。
    - `itemType = column`：`detail` 与专栏 `:id/videos-with-viewer-count` 返回结构一致（`list/total/page/pageSize`，其中 `list` 带 `viewCount/viewerCount`）。
  - 服务端会校验：该 `categoryId`（`cataid`）在 Polyv 侧属于所传 **`polyvUserId`**，且 `cata_content_item` 按同一用户维度查询；否则返回失败（如「分类不存在」）。

- **Query**

| 参数        | 类型   | 必填   | 默认值 | 说明                                  |
| ----------- | ------ | ------ | ------ | ------------------------------------- |
| polyvUserId | string | **是** | —      | Polyv / CC 用户 id（与 **4.3** 一致） |
| page        | number | 否     | 1      | 页码，从 1 开始                       |
| pageSize    | number | 否     | 10     | 每页条数                              |

- **成功 data 结构**

| 字段     | 类型   | 说明           |
| -------- | ------ | -------------- |
| list     | array  | 当前页条目列表 |
| total    | number | 条目总数       |
| page     | number | 当前页码       |
| pageSize | number | 当前每页条数   |

- **`list` 单项结构**

| 字段        | 类型           | 说明                 |
| ----------- | -------------- | -------------------- |
| relationId  | number         | 中间表 id            |
| itemType    | string         | `video` / `column`   |
| sortOrder   | number         | 排序值               |
| videoPoolId | string         | 仅视频条目返回       |
| columnId    | number         | 仅专栏条目返回       |
| detail      | object \| null | 详细数据（类型见下） |

- **video 条目示例**

```json
{
  "relationId": 1067,
  "itemType": "video",
  "sortOrder": 1000,
  "videoPoolId": "p7db5b91c383450285aec580425c5f12",
  "detail": {
    "videoPoolId": "p7db5b91c383450285aec580425c5f12",
    "title": "404_720_0",
    "coverImage": "https://img.videocc.net/uimage/p/p7db5b91c3/2/p7db5b91c383450285aec580425c5f12_0.jpg",
    "coverImageBig": "p7db5b91c3/2/p7db5b91c383450285aec580425c5f12_0_b.jpg",
    "duration": 30,
    "durationFormatted": "00:00:30",
    "playCount": 0,
    "status": 61,
    "describ": "",
    "intro": "",
    "relationId": 1067,
    "order": 1000,
    "totalLikeCount": 0,
    "viewCount": 0,
    "viewerCount": 0
  }
}
```

- **column 条目示例**

```json
{
  "relationId": 2001,
  "itemType": "column",
  "sortOrder": 2000,
  "columnId": 21,
  "detail": {
    "list": [
      {
        "videoPoolId": "p7db5b91c383450285aec580425c5f12",
        "title": "404_720_0",
        "coverImage": "https://img.videocc.net/uimage/p/p7db5b91c3/2/p7db5b91c383450285aec580425c5f12_0.jpg",
        "duration": 30,
        "durationFormatted": "00:00:30",
        "playCount": 0,
        "status": 61,
        "describ": "",
        "intro": "",
        "updateTime": "2026-03-31 16:08:59",
        "order": 1000,
        "relationId": 1067,
        "totalLikeCount": 0,
        "viewCount": 0,
        "viewerCount": 0
      }
    ],
    "total": 1,
    "page": 1,
    "pageSize": 1000
  }
}
```

---

## 五、路由顺序说明（调试参考）

`DELETE /user-video-category/item/:relationId` 注册在 `DELETE /user-video-category/:categoryId` **之前**，避免将 `item` 误解析为 `categoryId`。前端按路径调用即可，无需特殊处理。

---

## 六、数据库脚本

建表 SQL 见仓库 **`db/user-video-category.sql`**（Cuplayer 库执行）。

---

## 七、Swagger

服务启动后可在 Swagger 文档中查看「用户视频/专栏分类」分组及 Schema，与本文字段应对齐；以运行环境 Swagger 为准。
