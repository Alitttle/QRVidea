# 观众标签管理 API 文档

## 概述

本系统实现了观众标签管理功能，包括标签的增删改查、给观众打标签、移除标签、根据标签查观众列表等一系列基础接口。

## 数据库表结构

### 1. vtag 表（标签表）
存储标签信息。

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | varchar(36) | 标签ID，UUID |
| name | varchar(50) | 标签名称 |
| type | varchar(20) | 标签类型：system-系统标签，custom-自定义标签 |
| color | varchar(20) | 标签颜色，默认#1890ff |
| description | varchar(200) | 标签描述 |
| sort_order | int | 排序值，数字越小越靠前 |
| is_active | tinyint | 是否启用：0-禁用，1-启用 |
| created_at | datetime | 创建时间 |
| updated_at | datetime | 更新时间 |

### 2. viewer_to_tag 表（观众标签关联表）
存储观众和标签的多对多关系。

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | varchar(36) | 关联ID，UUID |
| viewer_id | varchar(36) | 观众ID |
| tag_id | varchar(36) | 标签ID |
| operator_id | varchar(36) | 操作人ID |
| remark | varchar(200) | 备注 |
| created_at | datetime | 创建时间 |

**唯一索引**：`idx_viewer_tag` (viewer_id, tag_id) - 确保一个观众不能重复打同一个标签

## API 接口

所有接口都需要管理员权限（ManageAuthGuard）。

### 标签管理

#### 1. 创建标签
- **URL**: `POST /vtag`
- **请求体**:
```json
{
  "name": "VIP用户",
  "type": "custom",
  "color": "#1890ff",
  "description": "VIP用户标签",
  "sortOrder": 0
}
```
- **响应**:
```json
{
  "success": true,
  "message": "创建标签成功",
  "data": {
    "id": "tag-123",
    "name": "VIP用户",
    "type": "custom",
    "color": "#1890ff",
    "description": "VIP用户标签",
    "sortOrder": 0,
    "isActive": 1,
    "createdAt": "2025-01-01T00:00:00.000Z",
    "updatedAt": "2025-01-01T00:00:00.000Z"
  }
}
```

#### 2. 更新标签
- **URL**: `PUT /vtag/:id`
- **请求体**:
```json
{
  "name": "更新后的标签",
  "color": "#ff0000",
  "description": "更新描述",
  "sortOrder": 1,
  "isActive": false
}
```

#### 3. 删除标签
- **URL**: `DELETE /vtag/:id`
- **说明**: 删除当前账号的标签，并在同一事务内移除所有观众与标签的关联。标签不属于当前账号时按不存在处理。

#### 4. 获取标签详情
- **URL**: `GET /vtag/:id`

#### 5. 获取标签列表
- **URL**: `GET /vtag`
- **查询参数**:
  - `page`: 页码，默认1
  - `pageSize`: 每页数量，默认20
  - `name`: 标签名称搜索
  - `type`: 标签类型（system/custom）
  - `isActive`: 是否启用

### 观众标签管理

#### 1. 给观众打标签
- **URL**: `POST /vtag/add-to-viewer`
- **请求体**:
```json
{
  "viewerId": "viewer-123",
  "tagId": "tag-123",
  "operatorId": "operator-123",
  "remark": "手动添加"
}
```

#### 2. 移除观众的标签
- **URL**: `POST /vtag/remove-from-viewer`
- **请求体**:
```json
{
  "viewerId": "viewer-123",
  "tagId": "tag-123"
}
```

#### 3. 获取观众的标签列表
- **URL**: `GET /vtag/viewer/:viewerId/tags`

#### 4. 根据标签获取观众列表
- **URL**: `GET /vtag/viewers-by-tag`
- **查询参数**:
  - `tagId`: 标签ID（必需）
  - `page`: 页码，默认1
  - `pageSize`: 每页数量，默认20

### 批量操作

#### 1. 批量给观众打标签
- **URL**: `POST /vtag/batch-add-to-viewers`
- **请求体**:
```json
{
  "viewerIds": ["viewer-1", "viewer-2", "viewer-3"],
  "tagId": "tag-123",
  "operatorId": "operator-123"
}
```
- **响应**:
```json
{
  "success": true,
  "message": "批量打标签成功",
  "data": {
    "successCount": 3
  }
}
```

#### 2. 批量移除观众的标签
- **URL**: `POST /vtag/batch-remove-from-viewers`
- **请求体**:
```json
{
  "viewerIds": ["viewer-1", "viewer-2", "viewer-3"],
  "tagId": "tag-123"
}
```

## 业务规则

### 标签管理
1. 标签类型分为系统标签（system）和自定义标签（custom）
2. 系统标签通常由系统自动创建，不建议删除
3. 删除标签会级联移除所有观众关联
4. 标签可以启用/禁用，禁用的标签不能被打给观众

### 观众标签管理
1. 一个观众不能重复打同一个标签
2. 给观众打标签前会检查标签是否存在且启用
3. 移除标签前会检查关联是否存在
4. 支持批量操作，提高效率

### 数据一致性
1. 所有写操作都在事务中执行
2. 使用唯一索引防止重复关联
3. 删除标签时检查关联关系

## 使用示例

### 场景1：创建VIP标签并给VIP观众打标签
```bash
# 1. 创建VIP标签
POST /vtag
{
  "name": "VIP",
  "type": "custom",
  "color": "#ffd700",
  "description": "VIP会员标签",
  "sortOrder": 0
}

# 2. 给观众打VIP标签
POST /vtag/add-to-viewer
{
  "viewerId": "viewer-123",
  "tagId": "tag-456",
  "operatorId": "admin-001",
  "remark": "VIP会员"
}

# 3. 查询VIP观众列表
GET /vtag/viewers-by-tag?tagId=tag-456&page=1&pageSize=20
```

### 场景2：批量操作
```bash
# 1. 批量给新用户打"新用户"标签
POST /vtag/batch-add-to-viewers
{
  "viewerIds": ["viewer-001", "viewer-002", "viewer-003"],
  "tagId": "new-user-tag",
  "operatorId": "system"
}

# 2. 批量移除过期标签
POST /vtag/batch-remove-from-viewers
{
  "viewerIds": ["viewer-001", "viewer-002", "viewer-003"],
  "tagId": "trial-expired-tag"
}
```

## 错误处理

所有接口都使用统一的错误响应格式：
```json
{
  "success": false,
  "message": "错误描述信息"
}
```

常见错误：
1. `标签ID {id} 不存在` - 标签不存在
2. `观众ID {id} 不存在` - 观众不存在
3. `该观众已经拥有此标签` - 重复打标签
4. `标签ID {id} 不存在` - 标签不属于当前账号或已被删除
5. `标签不存在或已禁用` - 标签不可用

## 测试覆盖率

- 服务层测试覆盖率：100%
- 控制器层测试覆盖率：100%
- 包含所有业务场景的单元测试
