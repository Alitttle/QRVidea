import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { RedisLockService } from './redis-lock.service';
import { REDIS_LOCK_KEY, RedisLockOptions } from './redis-lock.decorator';
import {
  REDIS_LOCK_ADVANCED_KEY,
  RedisLockAdvancedOptions,
} from './redis-lock-advanced.decorator';

@Injectable()
export class RedisLockInterceptor implements NestInterceptor {
  constructor(
    private readonly redisLockService: RedisLockService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    // 检查简单装饰器
    const lockOptions = this.reflector.get<RedisLockOptions>(
      REDIS_LOCK_KEY,
      context.getHandler(),
    );

    // 检查高级装饰器
    const advancedLockOptions = this.reflector.get<RedisLockAdvancedOptions>(
      REDIS_LOCK_ADVANCED_KEY,
      context.getHandler(),
    );

    if (!lockOptions && !advancedLockOptions) {
      return next.handle();
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const request = context.switchToHttp().getRequest();
    const requestBody = (request as { body?: Record<string, unknown> }).body;
    const requestQuery = (request as { query?: Record<string, unknown> }).query;
    const requestParams = (request as { params?: Record<string, unknown> })
      .params;
    const args: Record<string, unknown> =
      requestBody || requestQuery || requestParams || {};

    let lockKey: string;
    let options: RedisLockOptions | RedisLockAdvancedOptions;

    if (advancedLockOptions) {
      // 使用高级装饰器
      lockKey = advancedLockOptions.keyBuilder(args);
      options = advancedLockOptions;
    } else {
      // 使用简单装饰器
      lockKey = this.buildLockKey(lockOptions.key, args);
      options = lockOptions;
    }

    try {
      const lockTtlMs = (options.ttl ?? 30) * 1000;
      // 使用分布式锁执行方法
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return await this.redisLockService.withLock(
        lockKey,
        async () => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return next.handle().toPromise();
        },
        lockTtlMs,
        options.retryTimes || 0,
        options.retryDelay || 100,
      );
    } catch (error) {
      if (error instanceof Error && error.message === '操作繁忙，请稍后重试') {
        const errorMessage = options.errorMessage || '操作繁忙，请稍后重试';
        throw new HttpException(errorMessage, HttpStatus.TOO_MANY_REQUESTS);
      }
      throw error;
    }
  }

  /**
   * 构建锁的键名
   * @param keyTemplate 键名模板，如 'user:{userId}' 或 'album_group_rank:{albumId}'
   * @param args 方法参数
   * @returns 实际的锁键名
   */
  private buildLockKey(
    keyTemplate: string,
    args: Record<string, unknown>,
  ): string {
    let lockKey = keyTemplate;

    // 替换模板中的占位符
    const placeholders = keyTemplate.match(/\{(\w+)\}/g);
    if (placeholders) {
      placeholders.forEach((placeholder) => {
        const paramName = placeholder.slice(1, -1); // 去掉 { 和 }
        const paramValue = args[paramName];

        if (paramValue !== undefined) {
          // 确保参数值可以安全地转换为字符串
          const stringValue =
            typeof paramValue === 'string'
              ? paramValue
              : typeof paramValue === 'number' ||
                  typeof paramValue === 'boolean'
                ? String(paramValue)
                : JSON.stringify(paramValue);
          lockKey = lockKey.replace(placeholder, stringValue);
        } else {
          throw new Error(`参数 ${paramName} 未找到，无法构建锁键名`);
        }
      });
    }

    return lockKey;
  }
}
