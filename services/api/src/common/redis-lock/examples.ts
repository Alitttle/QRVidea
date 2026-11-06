/**
 * Redis分布式锁装饰器使用示例
 * 这个文件展示了各种使用场景
 */

import { Injectable } from '@nestjs/common';
import {
  RedisLockSimple,
  RedisLockAdvanced,
} from './redis-lock-advanced.decorator';
import { RedisLock } from './redis-lock.decorator';

@Injectable()
export class ExampleService {
  // 示例1: 简单的参数占位符
  @RedisLockSimple('user:{userId}')
  updateUserProfile(userId: string, profile: Record<string, unknown>): void {
    // 防止同一用户同时修改个人资料
    console.log(`更新用户 ${userId} 的个人资料`);
  }

  // 示例2: 多个参数占位符
  @RedisLockSimple('album_group_rank:{albumId}', {
    ttl: 30,
    retryTimes: 0,
    errorMessage: '专辑分组创建中，请稍后重试',
  })
  createAlbumGroup(albumId: string, title: string): number {
    // 确保同一专辑下的分组创建操作串行化
    console.log(`在专辑 ${albumId} 中创建分组: ${title}`);
    return 1;
  }

  // 示例3: 复杂键名构建
  @RedisLockAdvanced({
    keyBuilder: (args: Record<string, unknown>) => {
      const { userId, resourceType, resourceId } = args as {
        userId: string;
        resourceType: string;
        resourceId: string;
      };
      return `resource_lock:${resourceType}:${resourceId}:user:${userId}`;
    },
    ttl: 60,
    retryTimes: 3,
    retryDelay: 500,
  })
  allocateResource(
    userId: string,
    resourceType: string,
    resourceId: string,
  ): void {
    // 确保资源分配的原子性
    console.log(`用户 ${userId} 分配资源 ${resourceType}:${resourceId}`);
  }

  // 示例4: 条件键名构建
  @RedisLockAdvanced({
    keyBuilder: (args: Record<string, unknown>) => {
      const { orderId, action, priority } = args as {
        orderId: string;
        action: string;
        priority: 'high' | 'normal';
      };

      if (priority === 'high') {
        return `high_priority_order:${orderId}:${action}`;
      }

      return `order:${orderId}:${action}`;
    },
    ttl: 120, // 2分钟
    errorMessage: '订单正在处理中，请稍后重试',
  })
  processOrder(
    orderId: string,
    action: string,
    priority: 'high' | 'normal' = 'normal',
  ): void {
    // 根据优先级使用不同的锁策略
    console.log(`处理订单 ${orderId} 的 ${action} 操作，优先级: ${priority}`);
  }

  // 示例5: 全局锁（无参数）
  @RedisLock({
    key: 'global_maintenance',
    ttl: 300, // 5分钟
    errorMessage: '系统维护中，请稍后重试',
  })
  performMaintenance(): void {
    // 全局维护操作，同时只能有一个实例执行
    console.log('执行系统维护操作');
  }

  // 示例6: 基于用户ID和操作类型的锁
  @RedisLockSimple('user_operation:{userId}:{operationType}', {
    ttl: 10000, // 10秒
    retryTimes: 2,
    retryDelay: 200,
  })
  performUserOperation(
    userId: string,
    operationType: string,
    data: Record<string, unknown>,
  ): void {
    // 防止同一用户同时执行相同类型的操作
    console.log(`用户 ${userId} 执行 ${operationType} 操作`);
  }

  // 示例7: 基于时间窗口的锁
  @RedisLockAdvanced({
    keyBuilder: (args: Record<string, unknown>) => {
      const { userId, action } = args as {
        userId: string;
        action: string;
      };
      const timeWindow = Math.floor(Date.now() / 60000); // 1分钟时间窗口
      return `rate_limit:${userId}:${action}:${timeWindow}`;
    },
    ttl: 60, // 1分钟
    errorMessage: '操作过于频繁，请稍后重试',
  })
  rateLimitedAction(userId: string, action: string): void {
    // 基于时间窗口的速率限制
    console.log(`用户 ${userId} 在时间窗口内执行 ${action} 操作`);
  }

  // 示例8: 基于业务逻辑的复杂锁
  @RedisLockAdvanced({
    keyBuilder: (args: Record<string, unknown>) => {
      const { businessId, operation, subOperation } = args as {
        businessId: string;
        operation: string;
        subOperation?: string;
      };

      // 根据操作类型决定锁的粒度
      if (operation === 'transfer') {
        return `transfer:${businessId}:${subOperation}`;
      } else if (operation === 'payment') {
        return `payment:${businessId}`;
      }

      return `general:${businessId}:${operation}`;
    },
    ttl: 180, // 3分钟
    retryTimes: 1,
    retryDelay: 1000,
  })
  complexBusinessOperation(
    businessId: string,
    operation: string,
    subOperation?: string,
  ): void {
    // 复杂的业务操作，根据操作类型使用不同的锁策略
    console.log(
      `执行业务操作: ${operation}${subOperation ? `:${subOperation}` : ''} 在业务 ${businessId}`,
    );
  }
}

// 使用示例
export class UsageExamples {
  constructor(private exampleService: ExampleService) {}

  demonstrateUsage() {
    try {
      // 示例1: 更新用户资料
      this.exampleService.updateUserProfile('user123', { name: 'John' });

      // 示例2: 创建专辑分组
      this.exampleService.createAlbumGroup('album456', '我的分组');

      // 示例3: 分配资源
      this.exampleService.allocateResource('user123', 'server', 'server001');

      // 示例4: 处理订单
      this.exampleService.processOrder('order789', 'payment', 'high');

      // 示例5: 执行维护
      this.exampleService.performMaintenance();

      // 示例6: 用户操作
      this.exampleService.performUserOperation('user123', 'login', {});

      // 示例7: 速率限制操作
      this.exampleService.rateLimitedAction('user123', 'api_call');

      // 示例8: 复杂业务操作
      this.exampleService.complexBusinessOperation(
        'biz001',
        'transfer',
        'money',
      );
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        (error as { status: unknown }).status === 429
      ) {
        console.log('操作繁忙，请稍后重试');
      } else {
        const errorMessage =
          error instanceof Error ? error.message : '未知错误';
        console.error('操作失败:', errorMessage);
      }
    }
  }
}
