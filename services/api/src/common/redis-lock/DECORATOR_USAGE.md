# Redis分布式锁装饰器使用指南

## 概述

Redis分布式锁装饰器提供了声明式的方式来为方法添加分布式锁功能，支持多种键名构建方式，让代码更加简洁和优雅。

## 装饰器类型

### 1. RedisLockSimple - 简单装饰器

使用参数占位符语法，适合大多数场景：

```typescript
import { RedisLockSimple } from '../common/redis-lock';

@Injectable()
export class AlbumService {
  @RedisLockSimple('album_group_rank:{albumId}', {
    ttl: 30,
    retryTimes: 0,
    retryDelay: 100,
    errorMessage: '操作繁忙，请稍后重试',
  })
  async createGroup(options: { userId: string, albumId: string, title?: string }): Promise<number> {
    // 方法实现
  }
}
```

### 2. RedisLockAdvanced - 高级装饰器

支持自定义键名构建函数，适合复杂场景：

```typescript
import { RedisLockAdvanced } from '../common/redis-lock';

@Injectable()
export class UserService {
  @RedisLockAdvanced({
    keyBuilder: (args) => {
      const { userId, operation } = args;
      return `user_operation:${userId}:${operation}`;
    },
    ttl: 60,
    retryTimes: 3,
    retryDelay: 200,
  })
  async performUserOperation(userId: string, operation: string): Promise<any> {
    // 方法实现
  }
}
```

### 3. RedisLock - 基础装饰器

最基础的装饰器，需要手动构建键名：

```typescript
import { RedisLock } from '../common/redis-lock';

@Injectable()
export class OrderService {
  @RedisLock({
    key: 'order_processing',
    ttl: 30,
  })
  async processOrder(): Promise<any> {
    // 方法实现
  }
}
```

## 参数说明

### 通用参数

- `ttl`: 锁的过期时间（秒），默认30秒
- `retryTimes`: 重试次数，默认0（不重试）
- `retryDelay`: 重试间隔（毫秒），默认100ms
- `errorMessage`: 锁获取失败时的错误消息，默认'操作繁忙，请稍后重试'

### 键名构建

#### 1. 参数占位符语法

```typescript
// 使用 {参数名} 占位符
@RedisLockSimple('user:{userId}')
async getUser(userId: string) { }

@RedisLockSimple('album_group_rank:{albumId}')
async createGroup(options: { albumId: string }) { }

// 支持多个参数
@RedisLockSimple('user:{userId}:operation:{operation}')
async performOperation(userId: string, operation: string) { }
```

#### 2. 自定义键名构建函数

```typescript
@RedisLockAdvanced({
  keyBuilder: (args) => {
    // 从请求参数中提取值
    const { userId, albumId, type } = args;
    
    // 可以添加复杂的逻辑
    if (type === 'admin') {
      return `admin_operation:${userId}:${albumId}`;
    }
    
    return `user_operation:${userId}:${albumId}`;
  }
})
async complexOperation(userId: string, albumId: string, type: string) { }
```

## 使用场景示例

### 1. 专辑分组创建

```typescript
@Injectable()
export class AlbumService {
  @RedisLockSimple('album_group_rank:{albumId}')
  async createGroup(options: { albumId: string, title?: string }): Promise<number> {
    // 确保同一专辑下的分组创建操作串行化
    const currentMaxRank = await this.getCurrentMaxRank(options.albumId);
    // ... 创建分组逻辑
  }
}
```

### 2. 用户操作限制

```typescript
@Injectable()
export class UserService {
  @RedisLockSimple('user_operation:{userId}', {
    ttl: 10000, // 10秒锁
    retryTimes: 2,
    retryDelay: 500,
  })
  async updateUserProfile(userId: string, profile: any): Promise<void> {
    // 防止同一用户同时修改个人资料
  }
}
```

### 3. 订单处理

```typescript
@Injectable()
export class OrderService {
  @RedisLockAdvanced({
    keyBuilder: (args) => {
      const { orderId, action } = args;
      return `order_${action}:${orderId}`;
    },
    ttl: 60, // 1分钟锁
    errorMessage: '订单正在处理中，请稍后重试',
  })
  async processOrder(orderId: string, action: string): Promise<void> {
    // 确保同一订单的同一操作不会并发执行
  }
}
```

### 4. 资源分配

```typescript
@Injectable()
export class ResourceService {
  @RedisLockSimple('resource_allocation:{resourceType}:{resourceId}')
  async allocateResource(resourceType: string, resourceId: string): Promise<void> {
    // 确保资源分配的原子性
  }
}
```

## 配置拦截器

在模块中配置拦截器：

```typescript
@Module({
  providers: [
    // ... 其他服务
    {
      provide: APP_INTERCEPTOR,
      useClass: RedisLockInterceptor,
    },
  ],
})
export class SomeModule {}
```

## 错误处理

当锁获取失败时，会抛出 `HttpException` 异常：

```typescript
try {
  await albumService.createGroup({ albumId: '123', title: 'Test' });
} catch (error) {
  if (error.status === 429) {
    // 处理"操作繁忙"错误
    console.log('请稍后重试');
  }
}
```

## 注意事项

1. **参数名称**: 占位符中的参数名必须与方法参数名完全匹配
2. **参数类型**: 参数会被转换为字符串作为键名的一部分
3. **键名唯一性**: 确保不同操作使用不同的键名，避免不必要的锁竞争
4. **性能影响**: 分布式锁会降低并发性能，但确保数据一致性
5. **错误处理**: 建议在业务层处理锁获取失败的情况

## 最佳实践

1. **细粒度锁**: 使用尽可能细粒度的锁，减少锁竞争
2. **合理超时**: 设置合理的锁超时时间，避免死锁
3. **错误提示**: 提供友好的错误提示给用户
4. **监控**: 监控锁的使用情况，及时发现性能问题
5. **测试**: 编写并发测试验证锁的正确性
