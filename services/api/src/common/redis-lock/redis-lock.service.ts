import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Redis } from 'ioredis';

@Injectable()
export class RedisLockService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * 获取分布式锁
   * @param key 锁的键名
   * @param ttl 锁的过期时间（毫秒），默认30秒
   * @param retryTimes 重试次数，默认0（不重试）
   * @param retryDelay 重试间隔（毫秒），默认100ms
   * @returns 是否成功获取锁
   */
  async acquireLock(
    key: string,
    ttl: number = 30000,
    retryTimes: number = 0,
    retryDelay: number = 100,
  ): Promise<boolean> {
    const lockKey = `lock:${key}`;
    const lockValue = `${Date.now()}-${Math.random()}`;

    for (let i = 0; i <= retryTimes; i++) {
      // 使用SET命令的NX和EX选项实现原子性加锁
      const result = await this.redis.set(lockKey, lockValue, 'PX', ttl, 'NX');

      if (result === 'OK') {
        return true;
      }

      // 如果不是最后一次重试，等待后继续
      if (i < retryTimes) {
        await this.delay(retryDelay);
      }
    }

    return false;
  }

  /**
   * 释放分布式锁
   * @param key 锁的键名
   * @param lockValue 锁的值（用于验证锁的所有权）
   * @returns 是否成功释放锁
   */
  async releaseLock(key: string, lockValue: string): Promise<boolean> {
    const lockKey = `lock:${key}`;

    // 使用Lua脚本确保原子性释放锁
    const luaScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    const result = await this.redis.eval(luaScript, 1, lockKey, lockValue);
    return result === 1;
  }

  /**
   * 执行带锁的操作
   * @param key 锁的键名
   * @param operation 要执行的操作
   * @param ttl 锁的过期时间（毫秒）
   * @param retryTimes 重试次数
   * @param retryDelay 重试间隔（毫秒）
   * @returns 操作结果
   */
  async withLock<T>(
    key: string,
    operation: () => Promise<T>,
    ttl: number = 30000,
    retryTimes: number = 0,
    retryDelay: number = 100,
  ): Promise<T> {
    const lockKey = `lock:${key}`;
    const lockValue = `${Date.now()}-${Math.random()}`;

    // 尝试获取锁
    const acquired = await this.acquireLock(key, ttl, retryTimes, retryDelay);

    if (!acquired) {
      throw new Error('操作繁忙，请稍后重试');
    }

    try {
      // 执行操作
      return await operation();
    } finally {
      // 释放锁
      await this.releaseLock(key, lockValue);
    }
  }

  /**
   * 延迟函数
   * @param ms 延迟时间（毫秒）
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
