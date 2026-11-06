# 专辑模块 (Album Module)

## 概述
专辑模块提供了视频专辑的创建和管理功能，包括专辑的CRUD操作。

## 数据库表结构
```sql
CREATE TABLE `album` (
  `albumId` varchar(50) NOT NULL COMMENT '专辑ID',
  `userId` varchar(50) NOT NULL,
  `title` varchar(100) NOT NULL,
  `status` varchar(32) DEFAULT NULL COMMENT '专辑状态，Y表示正常',
  `ext` longtext,
  `createdTime` datetime DEFAULT NULL COMMENT '创建时间',
  `lastModified` datetime DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`albumId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 ROW_FORMAT=DYNAMIC COMMENT='视频专辑表'
```

## 实体类 (Entity)
- **文件位置**: `src/album/entity/album.entity.ts`
- **类名**: `Album`
- **数据库**: `cuplayer` (default connection)

### 字段说明
- `albumId`: 专辑ID (主键)
- `userId`: 用户ID
- `title`: 专辑标题
- `status`: 专辑状态 (默认: 'Y')
- `ext`: 扩展字段 (JSON格式)
- `createdTime`: 创建时间 (自动生成)
- `lastModified`: 更新时间 (自动更新)

## API 接口

### 1. 创建专辑
- **路径**: `POST /album/create`
- **认证**: 需要管理权限
- **请求体**:
  ```json
  {
    "title": "专辑标题"
  }
  ```
- **响应**:
  ```json
  {
    "success": true,
    "message": "创建专辑成功",
    "data": {
      "album": {
        "albumId": "生成的专辑ID",
        "userId": "用户ID",
        "title": "专辑标题",
        "status": "Y",
        "createdTime": "2024-01-01T00:00:00.000Z",
        "lastModified": "2024-01-01T00:00:00.000Z"
      }
    }
  }
  ```

### 2. 获取用户专辑列表
- **路径**: `GET /album/list`
- **认证**: 需要管理权限
- **响应**:
  ```json
  {
    "success": true,
    "message": "获取专辑列表成功",
    "data": {
      "albums": [
        {
          "albumId": "专辑ID",
          "userId": "用户ID",
          "title": "专辑标题",
          "status": "Y",
          "createdTime": "2024-01-01T00:00:00.000Z",
          "lastModified": "2024-01-01T00:00:00.000Z"
        }
      ]
    }
  }
  ```

## 服务类 (Service)
- **文件位置**: `src/album/album.service.ts`
- **类名**: `AlbumService`

### 主要方法
- `createAlbum(userId: string, title: string)`: 创建专辑
- `getUserAlbums(userId: string)`: 获取用户专辑列表

## 控制器 (Controller)
- **文件位置**: `src/album/album.controller.ts`
- **类名**: `AlbumController`

## 数据传输对象 (DTO)
- **文件位置**: `src/album/dto/create-album.dto.ts`
- **类名**: `CreateAlbumDto`

### 验证规则
- `title`: 必填，字符串类型

## 配置
专辑实体已注册到 `AppModule` 中，使用 `default` 数据库连接。

## 测试
- **单元测试**: `src/album/album.service.spec.ts`
- **控制器测试**: `src/album/album.controller.spec.ts`

## 注意事项
1. 创建专辑前会检查用户是否存在和专辑数量限制
2. 专辑标题会自动进行HTML字符转义
3. 专辑ID使用随机字符串生成
4. 所有时间字段由TypeORM自动管理
