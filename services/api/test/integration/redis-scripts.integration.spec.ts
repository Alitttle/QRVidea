import { Redis } from 'ioredis';
import { RedisScriptManager } from '../../src/common/redis-scripts/script-manager';

describe('RedisScriptManager', () => {
  let redis: Redis;
  let scriptManager: RedisScriptManager;

  beforeAll(async () => {
    // 创建 Redis 客户端实例
    redis = new Redis({
      host: 'localhost',
      port: 6379,
      connectTimeout: 10000,
      lazyConnect: true,
    });

    // 创建 RedisScriptManager 实例
    scriptManager = new RedisScriptManager();

    try {
      // 尝试连接 Redis
      await redis.ping();
      // 加载脚本
      await scriptManager.loadScripts(redis);
    } catch (error) {
      console.warn('Redis not available, skipping integration tests');
      await redis.quit();
      return;
    }
  });

  afterAll(async () => {
    if (redis && redis.status === 'ready') {
      // 清理测试数据
      await redis.flushall();
      // 关闭 Redis 连接
      await redis.quit();
      // 等待连接完全关闭
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  });

  beforeEach(async () => {
    if (redis && redis.status === 'ready') {
      // 清理测试数据
      await redis.flushall();
    }
  });

  describe('incrementWithExpiry', () => {
    it('should increment counter and set expiry when key does not exist', async () => {
      if (!redis || redis.status !== 'ready') {
        console.warn('Skipping test: Redis not available');
        return;
      }

      const key = 'test:counter';
      const expirySeconds = 60;

      // 第一次调用，应该返回 1 并设置过期时间
      const result1 = await redis.incrementWithExpiry(key, expirySeconds);
      expect(result1).toBe(1);

      // 验证过期时间是否设置
      const ttl = await redis.ttl(key);
      expect(ttl).toBeLessThanOrEqual(expirySeconds);
      expect(ttl).toBeGreaterThan(0);

      // 第二次调用，应该返回 2
      const result2 = await redis.incrementWithExpiry(key, expirySeconds * 2);
      expect(result2).toBe(2);
      // 验证第二次调用后的过期时间
      const ttl2 = await redis.ttl(key);
      expect(ttl2).toBeLessThanOrEqual(ttl);
    });

    it('should handle multiple keys independently', async () => {
      if (!redis || redis.status !== 'ready') {
        console.warn('Skipping test: Redis not available');
        return;
      }

      const key1 = 'test:counter1';
      const key2 = 'test:counter2';
      const expirySeconds = 60;

      // 对第一个键进行操作
      const result1 = await redis.incrementWithExpiry(key1, expirySeconds);
      expect(result1).toBe(1);

      // 对第二个键进行操作
      const result2 = await redis.incrementWithExpiry(key2, expirySeconds);
      expect(result2).toBe(1);

      // 再次对第一个键进行操作
      const result3 = await redis.incrementWithExpiry(key1, expirySeconds);
      expect(result3).toBe(2);
    });
  });
});
