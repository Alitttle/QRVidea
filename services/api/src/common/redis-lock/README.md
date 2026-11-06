# Redis分布式锁服务

## 概述

RedisLockService 是一个基于Redis的分布式锁服务，提供了两种使用方式：
1. **服务方式**: 直接调用RedisLockService的方法
2. **装饰器方式**: 使用装饰器声明式地添加分布式锁功能

用于解决并发操作时的数据一致性问题，特别是在创建专辑分组时，确保rank字段的原子性操作。

## 功能特性

- **原子性加锁**: 使用Redis的SET命令配合NX和EX选项实现原子性加锁
- **自动释放**: 支持锁的自动过期释放，防止死锁
- **重试机制**: 支持可配置的重试次数和重试间隔
- **锁验证**: 释放锁时验证锁的所有权，防止误释放
- **异常处理**: 提供友好的错误信息
- **装饰器支持**: 提供声明式的分布式锁装饰器
- **灵活键名**: 支持参数占位符和自定义键名构建

## 使用方法

### 方式一：装饰器方式（推荐）

#### 简单装饰器

```typescript
import { RedisLockSimple } from './redis-lock-advanced.decorator';

@Injectable()
export class AlbumService {
  @RedisLockSimple('album_group_rank:{albumId}', {
    ttl: 30,
    retryTimes: 0,
    errorMessage: '操作繁忙，请稍后重试',
  })
  async createGroup(options: { albumId: string, title?: string }): Promise<number> {
    // 方法实现，自动加锁
  }
}
```

#### 高级装饰器

```typescript
import { RedisLockAdvanced } from './redis-lock-advanced.decorator';

@Injectable()
export class UserService {
  @RedisLockAdvanced({
    keyBuilder: (args) => `user_operation:${args.userId}:${args.operation}`,
    ttl: 60,
    retryTimes: 3,
    retryDelay: 200,
  })
  async performOperation(userId: string, operation: string): Promise<void> {
    // 方法实现，自动加锁
  }
}
```

### 方式二：服务方式

```typescript
import { RedisLockService } from './redis-lock.service';

@Injectable()
export class SomeService {
  constructor(private redisLockService: RedisLockService) {}

  async someOperation() {
    try {
      const result = await this.redisLockService.withLock(
        'operation_key',
        async () => {
          // 需要原子性执行的操作
          return await this.doSomething();
        },
        30000, // 30秒锁超时
        0,     // 不重试
        100    // 重试间隔100ms
      );
      return result;
    } catch (error) {
      if (error.message === '操作繁忙，请稍后重试') {
        // 处理锁获取失败的情况
        throw new HttpException('操作繁忙，请稍后重试', HttpStatus.TOO_MANY_REQUESTS);
      }
      throw error;
    }
  }
}
```

### 手动加锁/释放锁

```typescript
async manualLockExample() {
  const lockKey = 'manual_lock_key';
  const acquired = await this.redisLockService.acquireLock(lockKey, 30000);
  
  if (acquired) {
    try {
      // 执行需要加锁的操作
      await this.doSomething();
    } finally {
      // 手动释放锁
      await this.redisLockService.releaseLock(lockKey, lockValue);
    }
  } else {
    throw new Error('获取锁失败');
  }
}
```

## 参数说明

### withLock方法参数

- `key: string` - 锁的唯一标识符
- `operation: () => Promise<T>` - 需要原子性执行的操作函数
- `ttl: number` - 锁的过期时间（秒），默认30秒
- `retryTimes: number` - 重试次数，默认0（不重试）
- `retryDelay: number` - 重试间隔（秒），默认100ms

### acquireLock方法参数

- `key: string` - 锁的键名
- `ttl: number` - 锁的过期时间（秒），默认30秒
- `retryTimes: number` - 重试次数，默认0（不重试）
- `retryDelay: number` - 重试间隔（秒），默认100ms

## 实现原理

### 加锁机制

使用Redis的SET命令配合以下选项：
- `NX`: 只有当key不存在时才设置
- `PX`: 设置过期时间（秒）

```lua
SET lock_key lock_value PX ttl NX
```

### 释放锁机制

使用Lua脚本确保原子性释放锁：

```lua
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
```

## 注意事项

1. **锁的粒度**: 锁的粒度应该尽可能小，避免影响系统性能
2. **超时时间**: 设置合理的锁超时时间，避免死锁
3. **错误处理**: 正确处理锁获取失败的情况
4. **资源清理**: 确保在异常情况下也能正确释放锁

## 在专辑分组中的应用

在创建专辑分组时，使用分布式锁确保rank字段的原子性：

```typescript
async createGroup(options: { userId: string, albumId: string, title?: string }): Promise<number> {
  try {
    const result = await this.redisLockService.withLock(
      `album_group_rank:${albumId}`,
      async () => {
        const currentMaxRank = await this.getCurrentMaxRank(albumId);
        // 创建分组，rank = currentMaxRank + 1
        return await this.albumGroupRepository.save({...});
      },
      30000, // 30秒锁超时
      0,     // 不重试
      100    // 重试间隔100ms
    );
    return result;
  } catch (error) {
    if (error.message === '操作繁忙，请稍后重试') {
      throw new HttpException('操作繁忙，请稍后重试', HttpStatus.TOO_MANY_REQUESTS);
    }
    throw error;
  }
}
```

这样可以确保即使在高并发情况下，每个专辑分组的rank值都是唯一的且递增的。
