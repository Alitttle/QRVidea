# 超级管理员 - 自定义页面 API 文档

## 概述

本文档面向前端，说明超级管理员端新增的两个自定义页面接口：

1. 分页获取全平台自定义页面列表  
2. 删除指定自定义页面

两个接口都仅支持超级管理员访问。

## 认证方式

所有接口需在请求头中携带超级管理员 token：

| Header 名 | 必填 | 说明 |
|---|---|---|
| `x-auth-token` | 是 | 超级管理员登录后返回的 accessToken |

未携带或 token 无效/过期时，返回 `401 Unauthorized`。

---

## 统一响应格式

接口均使用项目统一 `portResult` 结构，示例：

```json
{
  "status": "success",
  "message": "",
  "statusCode": 200,
  "success": true,
  "data": {}
}
```

---

## 接口一：分页获取全平台自定义页面列表

### 业务说明

- 超级管理员可查看所有用户的自定义页面（不按 `userid` 限制）。
- 支持页码、每页条数、按页面名称关键字模糊搜索。
- 列表按 `updatedAt`（后端字段 `lmodify`）倒序返回。

### 请求

- **方法**：`GET`
- **路径**：`/super-manager/custom-page/list`
- **Header**：`x-auth-token: <超级管理员 token>`
- **Query 参数**：

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `page` | number | 否 | 1 | 页码，从 1 开始 |
| `pageSize` | number | 否 | 20 | 每页条数 |
| `keyword` | string | 否 | - | 按 `pageName` 模糊搜索 |

### 响应 data 结构

| 字段 | 类型 | 说明 |
|---|---|---|
| `list` | array | 当前页数据 |
| `total` | number | 总条数 |

`list` 单项字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 自定义页面 ID |
| `pageName` | string | 页面名称 |
| `description` | string \| undefined | 页面描述 |
| `status` | string | 页面状态（`draft` / `published`） |
| `htmlUrl` | string \| undefined | 草稿 HTML 地址（鉴权签名后） |
| `cssUrl` | string \| undefined | 草稿 CSS 地址（鉴权签名后） |
| `jsUrl` | string \| undefined | 草稿 JS 地址（鉴权签名后） |
| `previewUrl` | string \| undefined | 预览页地址 |
| `fullHtmlUrl` | string \| undefined | 发布后完整页面地址 |
| `fullHtmlHash` | string \| undefined | 发布页面 hash |
| `createdAt` | string \| Date | 创建时间 |
| `updatedAt` | string \| Date | 更新时间 |

### 响应示例（成功）

```json
{
  "status": "success",
  "message": "",
  "statusCode": 200,
  "success": true,
  "data": {
    "list": [
      {
        "id": "cp_1001",
        "pageName": "首页模板A",
        "description": "活动页模板",
        "status": "draft",
        "previewUrl": "https://xxx/custom-page/uid/uploadmaterial/...",
        "createdAt": "2026-04-14T09:00:00.000Z",
        "updatedAt": "2026-04-14T10:00:00.000Z"
      }
    ],
    "total": 1
  }
}
```

---

## 接口二：删除指定自定义页面

### 业务说明

- 超级管理员可按页面 ID 删除任意用户的自定义页面。
- 若页面存在已发布的 `fullHtmlUrl`，后端会先执行 OSS 文件删除与 CDN 刷新，再删除数据库记录。

### 请求

- **方法**：`POST`
- **路径**：`/super-manager/custom-page/:id/delete`
- **Header**：`x-auth-token: <超级管理员 token>`
- **路径参数**：

| 参数 | 类型 | 说明 |
|---|---|---|
| `id` | string | 自定义页面 ID |

### 响应示例（成功）

```json
{
  "status": "success",
  "message": "",
  "statusCode": 200,
  "success": true
}
```

### 响应示例（页面不存在）

```json
{
  "status": "fail",
  "message": "自定义页面不存在",
  "statusCode": 400,
  "success": false
}
```

---

## 前端接入建议

- 删除前建议二次确认，避免误删。
- 删除成功后，前端可直接刷新当前列表页；若当前页已空，可回退到上一页再请求。
- 当返回 `自定义页面不存在` 时，前端可提示“页面已被删除或不存在”，并刷新列表。

