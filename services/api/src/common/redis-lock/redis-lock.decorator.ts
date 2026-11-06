import initRedis from '../initRedis';

export const REDIS_LOCK_KEY = 'redis_lock';

export interface RedisLockOptions {
  /**
   * 锁的键名模板，支持参数占位符
   * 例如: 'user:{userId}' 或 'album_group_rank:{albumId}'
   */
  key: string;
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
   * 默认取 ttl 的三分之一，且不小于 1000ms
   */
  renewInterval?: number;
}

const LOCK_BUSY_MESSAGE = '操作繁忙，请稍后重试';
const LOCK_PREFIX = 'lock:';
const RENEW_LOCK_LUA =
  'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("pexpire", KEYS[1], ARGV[2]) else return 0 end';
const RELEASE_LOCK_LUA =
  'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveRenewInterval(ttl: number, renewInterval?: number): number {
  if (renewInterval !== undefined) {
    return Math.max(100, renewInterval);
  }
  const defaultInterval = Math.floor((ttl * 1000) / 3);
  return Math.max(1000, renewInterval ?? defaultInterval);
}

function parseMethodParamNames(fn: (...args: unknown[]) => unknown): string[] {
  const fnString = fn.toString();
  const match = fnString.match(/^[^(]*\(([^)]*)\)/);
  if (!match) {
    return [];
  }
  return match[1]
    .split(',')
    .map((name) => name.trim().replace(/=.*$/, ''))
    .filter(Boolean);
}

function buildTemplateArgs(
  method: (...args: unknown[]) => unknown,
  args: unknown[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const paramNames = parseMethodParamNames(method);

  args.forEach((arg, index) => {
    result[`arg${index}`] = arg;
    const paramName = paramNames[index];
    if (paramName) {
      result[paramName] = arg;
    }
    if (
      arg &&
      typeof arg === 'object' &&
      !Array.isArray(arg) &&
      !(arg instanceof Date)
    ) {
      Object.assign(result, arg as Record<string, unknown>);
    }
  });

  return result;
}

function buildLockKey(
  keyTemplate: string,
  templateArgs: Record<string, unknown>,
): string {
  let lockKey = keyTemplate;
  const placeholders = keyTemplate.match(/\{(\w+)\}/g);
  if (!placeholders) {
    return lockKey;
  }

  placeholders.forEach((placeholder) => {
    const paramName = placeholder.slice(1, -1);
    const paramValue = templateArgs[paramName];
    if (paramValue === undefined) {
      throw new Error(`参数 ${paramName} 未找到，无法构建锁键名`);
    }
    const stringValue =
      typeof paramValue === 'string'
        ? paramValue
        : typeof paramValue === 'number' || typeof paramValue === 'boolean'
          ? String(paramValue)
          : JSON.stringify(paramValue);
    lockKey = lockKey.replace(placeholder, stringValue);
  });

  return lockKey;
}

export async function runWithRedisLock<T>(
  key: string,
  operation: () => Promise<T>,
  options: RedisLockOptions,
): Promise<T> {
  const ttlSeconds = options.ttl ?? 30;
  const ttlMs = ttlSeconds * 1000;
  const retryTimes = options.retryTimes ?? 0;
  const retryDelay = options.retryDelay ?? 100;
  const autoRenew = options.autoRenew ?? true;
  const renewInterval = resolveRenewInterval(ttlSeconds, options.renewInterval);
  const lockKey = `${LOCK_PREFIX}${key}`;
  const lockValue = `${Date.now()}-${Math.random()}`;
  const redis = await initRedis();

  for (let i = 0; i <= retryTimes; i += 1) {
    const lockResult = await redis.set(lockKey, lockValue, 'PX', ttlMs, 'NX');
    if (lockResult === 'OK') {
      let stopped = false;
      const renewalTask = autoRenew
        ? (async () => {
            while (!stopped) {
              await delay(renewInterval);
              if (stopped) {
                break;
              }
              const renewed = await redis.eval(
                RENEW_LOCK_LUA,
                1,
                lockKey,
                lockValue,
                ttlMs,
              );
              if (renewed !== 1) {
                break;
              }
            }
          })().catch(() => undefined)
        : Promise.resolve();
      try {
        return await operation();
      } finally {
        stopped = true;
        await redis.eval(RELEASE_LOCK_LUA, 1, lockKey, lockValue);
      }
    }
    if (i < retryTimes) {
      await delay(retryDelay);
    }
  }

  throw new Error(options.errorMessage ?? LOCK_BUSY_MESSAGE);
}

/**
 * Redis分布式锁装饰器
 * 仅用于 Service 方法，不依赖 Controller 拦截器。
 * @param options 锁配置选项
 */
export function RedisLock(options: RedisLockOptions) {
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
      const lockKey = buildLockKey(options.key, templateArgs);

      return runWithRedisLock<unknown>(
        lockKey,
        async () => Promise.resolve(originalMethod.call(this, ...args)),
        options,
      );
    };

    return descriptor;
  };
}

export { buildLockKey, buildTemplateArgs };
