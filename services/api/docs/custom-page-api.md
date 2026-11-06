## 自定义页面接口设计说明（后端实现参考）

本文档基于前端实现（`src/apis/custom-page.ts`、`src/pages/custom-page/editor.vue`）整理，作为服务端实现自定义页面相关接口的规范说明。

---

### 1. 领域模型

#### 1.1 `CustomPageItem`

单个自定义页面的字段定义：

```ts
interface CustomPageItem {
  id: string;
  pageName: string;
  description?: string;
  status: 'draft' | 'published';

  // 草稿/编辑资源：供前端 GrapesJS 恢复编辑使用
  htmlUrl?: string;      // 草稿 HTML 片段地址
  cssUrl?: string;       // 草稿 CSS 地址
  jsUrl?: string;        // 草稿 JS 地址（目前前端未使用，可预留）

  // 发布入口：合并后的完整 HTML 页地址（<html>...包含 CSS/JS 的成品，观看域）
  fullHtmlUrl?: string;

  createdAt?: string;    // 创建时间（ISO 字符串或后端统一格式）
  updatedAt?: string;    // 最近更新时间
}
```

---

### 2. 列表接口

#### 2.1 获取自定义页面列表

- **URL**: `GET /custom-page/list`
- **Query 参数（前端使用模型）：**

```ts
interface CustomPageListParams {
  page?: number;      // 页码，从 1 开始；前端会传
  pageSize?: number;  // 每页条数；前端会传
  keyword?: string;   // 按名称模糊搜索（pageName）
}
```

- **响应体：**

```ts
interface CustomPageListRes {
  list: CustomPageItem[]; // 当前页数据
  total: number;          // 总条数（用于分页）
}
```

- **行为约定：**
  - 支持按 `keyword` 对 `pageName` 进行模糊查询。
  - 分页逻辑后端自行实现（page/pageSize → limit/offset）。
  - 排序推荐：按 `createdAt` 或 `updatedAt` 倒序。

---

### 3. 单条数据接口

#### 3.1 获取自定义页面详情

- **URL**: `GET /custom-page/:id`
- **路径参数**: `id` 为页面 ID。
- **响应体**: `CustomPageItem`

前端在进入编辑器页面时会调用此接口，用于：

- 展示基本信息（`pageName` 等）
- 读取 `htmlUrl` / `cssUrl` 并去 OSS 拉取内容恢复编辑器状态。

---

### 4. 创建与更新（保存草稿）

#### 4.1 创建自定义页面

- **URL**: `POST /custom-page/create`
- **请求体：**

```ts
interface CreateCustomPageParams {
  pageName: string;
  description?: string;
}
```

- **响应体**: `CustomPageItem`（至少包含新生成的 `id`）

- **行为建议：**
  - 初始化 `status = 'draft'`
  - `htmlUrl/cssUrl/jsUrl/fullHtmlUrl` 可为空
  - 填充 `createdAt/updatedAt`

#### 4.2 更新自定义页面（用于保存草稿）

- **URL**: `POST /custom-page/:id/update`
- **路径参数**: `id` 为页面 ID。
- **请求体：**

```ts
interface UpdateCustomPageParams {
  pageName?: string;
  description?: string;

  // 草稿资源：前端在「保存」时会传
  htmlUrl?: string;  // 草稿 HTML 片段地址
  cssUrl?: string;   // 草稿 CSS 地址
  jsUrl?: string;    // 草稿 JS 地址（当前前端未传，可预留）

  status?: 'draft' | 'published'; // 保存草稿时会传 'draft'
}
```

- **响应体**: `CustomPageItem`

前端保存流程（关键约定）：

1. 前端在点击「保存」时，会：
   - 从 GrapesJS 取出当前 `html` / `css`
   - 将 `html` / `css` 分别上传到 OSS（草稿目录）
   - 调用 `/custom-page/:id/update`，带上：
     - `pageName`
     - `status: 'draft'`
     - `htmlUrl` / `cssUrl`（草稿资源地址）
2. 新建页面时：
   - 先调用 `/custom-page/create` 获取 `id`
   - 然后同样调用 `/custom-page/:id/update` 保存草稿。

服务端需要保证：**最新一次保存的草稿资源地址** 始终保存在 `htmlUrl` / `cssUrl` 字段中，供后续编辑器恢复使用。

---

### 5. 删除

#### 5.1 删除自定义页面

- **URL**: `POST /custom-page/:id/delete`
- **路径参数**: `id` 为页面 ID。
- **请求体**: 无
- **响应体**: 无（或按项目统一响应格式封装）

是否级联删除 OSS 上的资源由后端自行决定；前端不依赖。

---

### 6. 发布接口

#### 6.1 发布自定义页面

- **URL**: `POST /custom-page/:id/publish`
- **路径参数**: `id` 为页面 ID。

- **请求体（前端已定）：**

```ts
interface PublishCustomPageParams {
  /** 合并后的完整 HTML 页面地址（发布用入口，<html>... 包含 CSS 和 JS） */
  fullHtmlUrl: string;
}
```

- **响应体**: `CustomPageItem`

前端发布流程（完整时序）：

1. 用户点击「发布」。
2. 前端先调用 `handleSave()`：
   - 生成当前 `html` / `css`
   - 将 `html` / `css` 分别上传到 OSS（草稿目录）
   - 调用 `/custom-page/:id/update` 写入：
     - `pageName`
     - `status: 'draft'`
     - `htmlUrl` / `cssUrl`
3. 保存成功后，前端生成「合并后的完整 HTML 页面」：
   - 将 `html`、`css`、`js` 合并为一个完整 `fullHtml` 字符串（带 `<html>...</html>`）
4. 前端上传 `fullHtml` 到 OSS，生成 `fullHtmlUrl`。
5. 前端调用 `POST /custom-page/:id/publish`，请求体为：

```json
{
  "fullHtmlUrl": "https://your-oss-domain/custom-page/{id}/{timestamp}.html"
}
```

6. 服务端处理建议：
   - 将该记录的：
     - `fullHtmlUrl` 更新为传入的地址；
     - 同时可将 `status` 更新为 `'published'`；
     - 更新 `updatedAt`。
   - 返回更新后的 `CustomPageItem`。

> 关键点：**发布接口不再需要单独的 `htmlUrl/cssUrl/jsUrl`**，这些字段由「保存草稿」阶段负责维护；发布只关心「最终可访问的整页 HTML 入口」。

---

### 7. 错误与状态约定（建议）

- 常规错误：
  - `404`：`id` 不存在。
  - `400`：参数不合法（缺少必填字段、URL 格式不正确等）。
  - `500`：服务端内部错误。
- 业务约定（可选）：
  - 发布时如果页面没有草稿资源（`htmlUrl` / `cssUrl` 为空），可拒绝发布或允许仅根据当次 `fullHtmlUrl` 发布，这取决于后端业务需求。

---

### 8. 数据表结构建议（示例）

后端可按下列字段设计数据表（仅示例）：

```sql
CREATE TABLE custom_page (
  id            VARCHAR(64)  PRIMARY KEY,
  page_name     VARCHAR(255) NOT NULL,
  description   TEXT         NULL,
  status        VARCHAR(16)  NOT NULL, -- 'draft' / 'published'

  html_url      TEXT NULL,
  css_url       TEXT NULL,
  js_url        TEXT NULL,
  full_html_url TEXT NULL,

  created_at    TIMESTAMP NOT NULL,
  updated_at    TIMESTAMP NOT NULL
);
```

前端只依赖字段语义，不依赖具体表名和字段名，后端可根据技术栈自由调整。

