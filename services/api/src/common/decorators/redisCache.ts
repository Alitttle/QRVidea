import { isObject, getMD5String, parseJson } from '../utils';
import initRedis from '../initRedis';
import { outputLogger } from '../initLogger';
import stringify from 'json-stable-stringify';

const CACHE_HIT_FLAG = 'cached';

interface CacheEnvelope {
  [CACHE_HIT_FLAG]: true;
  result: unknown;
}

interface CacheOptions {
  /**
   * 缓存过期时间（秒）
   */
  ttl?: number;
  /**
   * 用于生成缓存key的参数名称数组
   * 如果不指定，则使用所有参数
   * 如果指定，则只使用这些参数来生成key
   * 支持嵌套属性，如 ['userId', 'params.id']
   */
  keys?: string[];
  /**
   * 缓存key的前缀，默认为方法名
   */
  prefix?: string;
}

/**
 * 生成缓存key
 * @param propertyKey 方法名
 * @param args 方法参数
 * @param options 缓存选项
 * @returns 生成的缓存key
 */
function generateCacheKey(
  propertyKey: string,
  args: unknown[],
  options: { keys?: string[]; prefix?: string },
): string {
  const { keys, prefix } = options;

  if (keys && keys.length > 0) {
    // 如果指定了keys，使用指定的参数来生成key
    // 优先从第一个参数（对象）中提取，类似 methodLock 的实现
    const firstVal = args[0] as Record<string, unknown>;
    if (!isObject(firstVal)) {
      throw new Error('使用RedisCache的keys选项时，第一个参数必须为对象');
    }

    const keyParts = keys.map((key) => {
      const keySeg = key.split('.');
      if (keySeg.length === 1) {
        return String(firstVal[key]);
      } else {
        // 支持嵌套属性，如 'params.id'
        return String(keySeg.reduce((acc, curr) => acc[curr], firstVal));
      }
    });

    const keyPrefix = prefix || propertyKey;
    return `${keyPrefix}:${keyParts.join('_')}`;
  } else {
    // 如果没有指定keys，使用所有参数来生成key
    const argsStr = args
      .map((arg) => {
        if (arg === null || arg === undefined) {
          return 'null';
        }
        if (
          typeof arg === 'string' ||
          typeof arg === 'number' ||
          typeof arg === 'boolean'
        ) {
          return String(arg);
        }
        // 对于对象，使用稳定的JSON序列化
        return stringify(arg);
      })
      .join('_');

    const keyPrefix = prefix || propertyKey;
    // 如果key太长，使用MD5摘要
    const fullKey = `${keyPrefix}:${argsStr}`;
    if (fullKey.length > 250) {
      const hash = getMD5String(fullKey);
      return `${keyPrefix}:${hash}`;
    } else {
      return fullKey;
    }
  }
}

function isCacheHit(cached: unknown): cached is CacheEnvelope {
  return isObject(cached) && cached[CACHE_HIT_FLAG] === true;
}

function buildCacheEnvelope(result: unknown): string {
  const envelope: CacheEnvelope = {
    [CACHE_HIT_FLAG]: true,
    result,
  };
  return JSON.stringify(envelope);
}

const CACHE_MISS = Symbol('CACHE_MISS');

function resolveCachedValue(
  cached: { [key: string]: unknown } | null,
): unknown {
  if (isCacheHit(cached)) {
    return cached.result;
  }
  if (cached && 'result' in cached) {
    return cached.result;
  }
  return CACHE_MISS;
}

/**
 * Redis缓存装饰器
 * 默认使用函数方法名和参数拼接成字符串作为缓存key
 * @param options 缓存配置选项
 * @returns 装饰器函数
 * @example
 * ```typescript
 * // 示例1: 使用指定参数生成key（第一个参数必须是对象）
 * class UserService {
 *   @RedisCache({ ttl: 3600, keys: ['userId'] })
 *   async getUserInfo(params: { userId: string }) {
 *     // 缓存key: getUserInfo:123
 *   }
 *
 *   // 示例2: 支持嵌套属性
 *   @RedisCache({ ttl: 1800, keys: ['userId', 'params.id'] })
 *   async getVideoInfo(params: { userId: string; params: { id: string } }) {
 *     // 缓存key: getVideoInfo:123_456
 *   }
 *
 *   // 示例3: 使用所有参数生成key（不需要第一个参数是对象）
 *   @RedisCache({ ttl: 3600 })
 *   async getUserById(userId: string, type: string) {
 *     // 缓存key: getUserById:123_type1
 *   }
 *
 *   // 示例4: 自定义前缀
 *   @RedisCache({ ttl: 3600, prefix: 'user_cache', keys: ['userId'] })
 *   async getUser(params: { userId: string }) {
 *     // 缓存key: user_cache:123
 *   }
 *
 *   // 删除缓存示例
 *   async updateUser(params: { userId: string }) {
 *     // 更新用户信息后，删除缓存
 *     await deleteRedisCache('getUserInfo', [params], {
 *       keys: ['userId'],
 *     });
 *   }
 * }
 * ```
 */
export const RedisCache = (options: CacheOptions = {}) => {
  return (
    target: unknown,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) => {
    const { ttl = 3600, keys, prefix } = options;
    const originalMethod = descriptor.value as (
      ...args: unknown[]
    ) => Promise<unknown>;

    if (typeof originalMethod !== 'function') {
      throw new Error('RedisCache decorator can only be applied to methods');
    }

    descriptor.value = async function (...args: unknown[]): Promise<unknown> {
      const redis = await initRedis();
      // 生成缓存key
      const cacheKey = generateCacheKey(propertyKey, args, { keys, prefix });

      try {
        // 尝试从缓存中获取
        const cached = parseJson(await redis.get(cacheKey));
        const cachedValue = resolveCachedValue(cached);
        if (cachedValue !== CACHE_MISS) {
          return cachedValue;
        }

        // 缓存未命中，执行原方法
        const result: unknown = await originalMethod.apply(this, args);

        // 将结果存入缓存（null / undefined 同样缓存，避免穿透）
        await redis.setex(cacheKey, ttl, buildCacheEnvelope(result));

        return result;
      } catch (error: unknown) {
        outputLogger.info({
          type: 'redisCache',
          error,
          propertyKey,
          cacheKey,
        });
        throw error;
      }
    };

    return descriptor;
  };
};

/**
 * 删除Redis缓存
 * 根据相同的key生成规则删除对应的缓存
 * @param propertyKey 方法名（或自定义前缀）
 * @param args 方法参数（用于生成key）
 * @param options 缓存选项（必须与装饰器使用相同的配置）
 * @returns 删除的key数量
 * @example
 * ```typescript
 * // 删除指定用户的缓存
 * await deleteRedisCache('getUserInfo', [{ userId: '123' }], {
 *   keys: ['userId'],
 *   prefix: 'getUserInfo'
 * });
 *
 * // 删除所有参数生成的缓存
 * await deleteRedisCache('getUserById', ['123', 'type1'], {});
 * ```
 */
export async function deleteRedisCache(
  propertyKey: string,
  args: unknown[],
  options: { keys?: string[]; prefix?: string } = {},
): Promise<number> {
  try {
    const cacheKey = generateCacheKey(propertyKey, args, options);
    const redis = await initRedis();
    return await redis.del(cacheKey);
  } catch (error: unknown) {
    outputLogger.error({
      type: 'redisCache',
      message: 'Failed to delete cache',
      error,
      propertyKey,
      args,
    });
    throw error;
  }
}

/**
 * 批量删除缓存（key 生成规则与 @RedisCache 完全一致，逐个精确删除，**不做前缀扫描**）。
 *
 * 适用场景：参数维度可枚举、但一次要清多个。例如观看端学习资料缓存 key 为 `前缀:rid_vid`，
 * 保存资料后需要同时清掉「该专栏每个视频」对应的缓存：先把 vid 列出来，再按精确 key 批量删。
 * @param propertyKey 方法名（需与装饰器所在方法同名）
 * @param argsList 每个待删 key 对应的参数列表（与调用被装饰方法时一致）
 * @returns 删除的 key 数量
 * @example
 * ```typescript
 * // 注意：argsList 必须与调用被装饰方法时的「实参」完全一致 —— 观看端读取会把 vid 归一为空串，
 * // 所以「无 vid」对应的是 [rid, '']（key = `前缀:rid_`），不是 [rid]（那会生成 `前缀:rid`）。
 * await deleteRedisCacheBatch('getWatchLearningMaterialsCached', [
 *   [rid, ''],
 *   [rid, vid1],
 *   [rid, vid2],
 * ], { prefix: COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE });
 * ```
 */
export async function deleteRedisCacheBatch(
  propertyKey: string,
  argsList: unknown[][],
  options: { keys?: string[]; prefix?: string } = {},
): Promise<number> {
  try {
    const cacheKeys = Array.from(
      new Set(
        argsList.map((args) => generateCacheKey(propertyKey, args, options)),
      ),
    );
    if (cacheKeys.length === 0) {
      return 0;
    }
    const redis = await initRedis();
    // DEL 是变参命令（一条命令删多个 key，复杂度 O(key 数)），无需分批
    return await redis.del(...cacheKeys);
  } catch (error: unknown) {
    outputLogger.error({
      type: 'redisCache',
      message: 'Failed to delete cache batch',
      error,
      propertyKey,
      argsList,
    });
    throw error;
  }
}
