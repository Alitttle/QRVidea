# 超级管理员 - 观众管理 API 文档

## 概述

本文档面向前端，说明超级管理员端「观众管理」相关的两个接口：**获取观众列表**、**修改观众手机号**。仅超级管理员登录后可用，所有接口均需在请求头中携带超级管理员令牌。

## 认证方式

所有接口需在请求头中携带超级管理员 token：

| Header 名       | 必填 | 说明           |
|-----------------|------|----------------|
| `x-auth-token`  | 是   | 超级管理员登录后返回的 accessToken |

未携带或 token 无效/过期时，接口返回 `401 Unauthorized`。

---

## 统一响应格式

接口均使用项目约定的 `portResult` 格式：

```json
{
  "status": "success",
  "message": "操作成功说明",
  "statusCode": 200,
  "success": true,
  "data": { ... }
}
```

- `status`: `success` | `fail` | `error` | `404`
- `message`: 提示文案
- `statusCode`: 200 成功，400 参数/业务错误，500 服务端错误
- `success`: 是否成功
- `data`: 业务数据，失败时可能无或为 undefined

---

## 接口一：获取观众列表

### 业务说明

- **用途**：超级管理员查看**全平台观众**列表（不按「用户/专栏」维度过滤，与普通管理员的「我关联的观众」不同）。
- **数据范围**：所有 `viewer` 表记录，支持分页与关键词搜索。
- **列表项**：每条为观众基本信息 + 是否已激活（是否有 OAuth 绑定）。超级管理员视角下不区分「拉黑」维度，列表中的 `isBlocked` 恒为 `false`。

### 请求

- **方法**: `GET`
- **路径**: `/super-manager/viewer/list`
- **Header**: `x-auth-token: <超级管理员 token>`
- **Query 参数**:

| 参数       | 类型    | 必填 | 默认值 | 说明 |
|------------|---------|------|--------|------|
| page       | number  | 否   | 1      | 页码，从 1 开始 |
| pageSize   | number  | 否   | 20     | 每页条数，最大 100 |
| nickname   | string  | 否   | -      | 关键词，对**昵称、手机号、邮箱**做模糊匹配 |
| isActivated| string | 否   | -      | 是否激活：`Y` 仅已激活，`N` 仅未激活，不传查全部 |

说明：普通管理员的观众列表支持按 `tagIds` 筛选，本接口为超级管理员全量列表，**不使用** `tagIds` 参数。**是否激活**指该观众是否已绑定 OAuth（如微信），与列表项中的 `isActivated` 一致。

### 响应示例（成功）

```json
{
  "status": "success",
  "message": "获取观众列表成功",
  "statusCode": 200,
  "success": true,
  "data": {
    "pageSize": 20,
    "page": 1,
    "totalItems": 100,
    "totalPages": 5,
    "hasNext": true,
    "hasPrevious": false,
    "contents": [
      {
        "id": "viewer-uuid",
        "nickname": "张三",
        "avatar": "https://...",
        "email": "zhangsan@example.com",
        "phone": "13800138000",
        "created_at": "2024-01-01T00:00:00.000Z",
        "updated_at": "2024-01-01T00:00:00.000Z",
        "tags": [],
        "isBlocked": false,
        "isActivated": true
      }
    ]
  }
}
```

- `contents[].isBlocked`: 本接口恒为 `false`（超级管理员不做「拉黑」维度）。
- `contents[].isActivated`: 该观众是否已绑定 OAuth（微信等），用于区分是否「已激活」账号。
- `contents[].tags`: 超级管理员列表不按用户维度打标签，此处一般为空数组。

---

## 接口二：修改观众手机号

### 业务说明

- **用途**：超级管理员为指定观众**修改手机号**（如用户反馈手机号填错、换绑等）。
- **权限**：仅超级管理员可调用；按观众 ID 直接更新 `viewer.phone`，不校验「是否属于某用户」。
- **校验**：观众 ID 必须存在，否则返回「观众不存在」；手机号为国际号码（7–15 位数字，可带 `+` 区号），不再限制为中国大陆 11 位。

### 请求

- **方法**: `PATCH`
- **路径**: `/super-manager/viewer/:viewerId/phone`
- **Header**: `x-auth-token: <超级管理员 token>`
- **路径参数**:

| 参数      | 类型   | 说明     |
|-----------|--------|----------|
| viewerId  | string | 观众 UUID |

- **Body**（JSON）:

| 字段  | 类型   | 必填 | 说明 |
|-------|--------|------|------|
| phone | string | 是   | 新手机号，中国手机号格式 |

请求体示例：

```json
{
  "phone": "13900139000"
}
```

### 响应示例（成功）

```json
{
  "status": "success",
  "message": "修改手机号成功",
  "statusCode": 200,
  "success": true,
  "data": {
    "viewer": {
      "id": "viewer-uuid",
      "phone": "13900139000"
    }
  }
}
```

### 响应示例（观众不存在）

```json
{
  "status": "fail",
  "message": "观众不存在",
  "statusCode": 400,
  "success": false
}
```

### 前端注意

- 手机号格式错误时，校验在 Body 层会报 400，可依据校验信息提示用户。
- 若需在列表中刷新该观众信息，可用返回的 `data.viewer.id` 与 `data.viewer.phone` 更新本地列表对应项。

---

## 小结

| 能力           | 方法 | 路径                                | 说明 |
|----------------|------|-------------------------------------|------|
| 获取观众列表   | GET  | `/super-manager/viewer/list`        | 全平台观众，分页 + nickname 搜昵称/手机/邮箱 |
| 修改观众手机号 | PATCH| `/super-manager/viewer/:viewerId/phone` | Body: `{ "phone": "13900139000" }` |

两接口均需请求头 `x-auth-token`（超级管理员 token），响应格式统一为 `portResult`。
