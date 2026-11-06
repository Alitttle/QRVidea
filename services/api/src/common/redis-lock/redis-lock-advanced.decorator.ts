import {
  RedisLockOptions,
  buildTemplateArgs,
  runWithRedisLock,
} from './redis-lock.decorator';

export const REDIS_LOCK_ADVANCED_KEY = 'redis_lock_advanced';

export interface RedisLockAdvancedOptions {
  /**
   * 锁的键名构建函数
   * @param args 方法参数
   * @returns 锁的键名
   */
  keyBuilder: (args: Record<string, unknown>) => string;
  /**
   * 锁的过期时间（秒），默认30秒
   */
  ttl?: number;
  /**
   * 重试次数，默认0（不重试）
   */
  retryTimes?: number;
  /**
   * 重试间隔（毫秒），默认100ms
   */
  retryDelay?: number;
  /**
   * 锁获取失败时的错误消息，默认'操作繁忙，请稍后重试'
   */
  errorMessage?: string;
  /**
   * 是否开启自动续期，看门狗模式，默认true
   */
  autoRenew?: boolean;
  /**
   * 自动续期间隔（毫秒）
   */
  renewInterval?: number;
}

/**
 * 高级Redis分布式锁装饰器
 * 支持自定义键名构建函数
 * @param options 锁配置选项
 */
export function RedisLockAdvanced(options: RedisLockAdvancedOptions) {
  return function (
    _target: object,
    _propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value as
      | ((...args: unknown[]) => unknown)
      | undefined;
    if (!originalMethod) {
      return descriptor;
    }

    descriptor.value = async function (...args: unknown[]) {
      const templateArgs = buildTemplateArgs(originalMethod, args);
      const lockKey = options.keyBuilder(templateArgs);
      const lockOptions: RedisLockOptions = {
        key: lockKey,
        ttl: options.ttl,
        retryTimes: options.retryTimes,
        retryDelay: options.retryDelay,
        errorMessage: options.errorMessage,
        autoRenew: options.autoRenew,
        renewInterval: options.renewInterval,
      };
      return runWithRedisLock<unknown>(
        lockKey,
        async () => Promise.resolve(originalMethod.call(this, ...args)),
        lockOptions,
      );
    };

    return descriptor;
  };
}

/**
 * 简化的Redis分布式锁装饰器
 * 支持参数占位符语法
 * @param keyTemplate 键名模板，如 'user:{userId}' 或 'album_group_rank:{albumId}'
 * @param options 其他配置选项
 */
export function RedisLockSimple(
  keyTemplate: string,
  options?: Omit<RedisLockAdvancedOptions, 'keyBuilder'>,
) {
  return RedisLockAdvanced({
    keyBuilder: (args) => {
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
    },
    ...options,
  });
}
