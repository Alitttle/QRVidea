# 资源检查模块 (Resource Check Module)

## 概述
这个模块实现了完整的用户资源可用性检查功能，包括空间检查、流量检查等。基于原Java代码的 `UserResourceAvailableService` 进行了完整的NestJS迁移。

## 文件结构

### 实体类 (Entities)
- `space-stat.entity.ts` - 空间统计实体
- `flow-stat.entity.ts` - 流量统计实体

### 服务类 (Services)
- `user-resource-available-service.ts` - 核心资源可用性服务
- `space-stat-manager.service.ts` - 空间统计管理服务
- `flow-manager.service.ts` - 流量管理服务
- `pcs-api-client.service.ts` - PCS API客户端服务
- `union-user-manager.service.ts` - 联合用户管理服务
- `user-config-manager.service.ts` - 用户配置管理服务
- `apollo-config-facade.service.ts` - Apollo配置门面服务

### 控制器 (Controllers)
- `space-check.controller.ts` - 空间检查控制器

### 工具类 (Utils)
- `file-size.util.ts` - 文件大小格式化工具

### 类型定义 (Types)
- `resource.types.ts` - 资源相关类型定义
- `space-check.dto.ts` - 空间检查响应DTO

### 模块配置
- `resource-check.module.ts` - 资源检查模块配置

## 主要功能

### 1. 空间检查接口
- **路径**: `GET /secure/uploadvideo_v2/space-check`
- **参数**: `size` (视频文件大小)
- **功能**: 检查用户剩余空间是否足够上传指定大小的视频
- **返回**: 
  ```json
  {
    "code": 200,
    "data": {
      "isExceed": false,
      "residualSpaceFormat": "1.5 GB",
      "videoSizeFormat": "500 MB", 
      "residualSpace": 1610612736,
      "videoSize": 524288000
    }
  }
  ```

### 2. 资源状态管理
- 支持空间和流量资源状态检查
- 兼容PCS灰度用户和旧版用户
- 提供缓存机制优化性能
- 支持今日变动量计算

### 3. 文件大小格式化
- 支持 B, KB, MB, GB, TB 单位
- 与Java版本完全一致的格式化逻辑
- 支持最大单位限制

## 数据库表

### space_stat 表
```sql
CREATE TABLE space_stat (
  userid VARCHAR(50) NOT NULL,
  indate DATE NOT NULL,
  logintnum INT,
  videonum INT,
  lmodify DATETIME,
  status TINYINT,
  diskspace BIGINT,
  PRIMARY KEY (userid, indate)
);
```

### flow_stat 表
```sql
CREATE TABLE flow_stat (
  userid VARCHAR(50) NOT NULL,
  indate DATE NOT NULL,
  times BIGINT,
  flowsize BIGINT,
  ipnum INT,
  ip_avg_playtimes INT,
  PRIMARY KEY (userid, indate)
);
```

## 依赖关系

### 内部依赖
- `User` 实体 (需要添加 space, usedSpace, flowSize, usedFlow, expirationTime 字段)
- `CacheManagerService` (需要添加资源状态缓存方法)
- `UserService` (需要添加 isPcsGrayUser 和 getUserById 方法)

### 外部依赖
- TypeORM (数据库ORM)
- Redis (缓存)
- NestJS (框架)

## 使用方式

### 1. 在模块中导入
```typescript
import { ResourceCheckModule } from './resource-check/resource-check.module';

@Module({
  imports: [ResourceCheckModule],
})
export class AppModule {}
```

### 2. 在服务中注入
```typescript
import { UserResourceAvailableService } from './resource-check/user-resource-available-service';

@Injectable()
export class SomeService {
  constructor(
    private readonly userResourceAvailableService: UserResourceAvailableService,
  ) {}

  async checkUserSpace(user: User) {
    const spaceItemState = this.userResourceAvailableService.getSpaceItemState(user);
    return spaceItemState.isAvailable();
  }
}
```

### 3. 前端调用示例
```javascript
$.ajax({
  url: '/secure/uploadvideo_v2/space-check?size=' + fileSize,
  type: 'get',
  success: function(result) {
    if (result.code == 200 && result.data.isExceed) {
      // 显示空间不足提示
      console.log('剩余空间:', result.data.residualSpaceFormat);
      console.log('视频大小:', result.data.videoSizeFormat);
    }
  }
});
```

## 注意事项

1. **数据库字段**: 确保User实体包含必要的空间和流量相关字段
2. **Redis配置**: 确保Redis连接正常，用于缓存和锁机制
3. **PCS集成**: PCS API客户端目前返回null，需要根据实际需求实现
4. **灰度用户**: 灰度用户判断逻辑需要根据实际业务需求实现
5. **错误处理**: 所有方法都包含完整的错误处理和日志记录

## 扩展功能

### 1. 添加新的资源类型
在 `ResourceCodeConst` 枚举中添加新类型，并在相关服务中实现处理逻辑。

### 2. 自定义缓存策略
修改 `CacheManagerService` 中的缓存方法，实现自定义的缓存策略。

### 3. 集成其他计费系统
实现 `PCSApiClient` 的具体逻辑，集成其他计费系统。

## 测试

建议为以下组件编写单元测试：
- `UserResourceAvailableService`
- `SpaceStatManager`
- `FlowManager`
- `FileSizeUtil`
- `SpaceCheckController`
