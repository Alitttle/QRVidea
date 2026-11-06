import { isObject } from '../utils';
import initRedis from '../initRedis';
import { portResult, PortResultType } from '../common';
import { outputLogger } from '../initLogger';
import { LOCK_KEY } from '../redisStaticVal';

interface LockOptions {
  ttl: number;
  toDelete?: boolean;
  keys: string[];
}

/**
 * 方法锁修饰器
 * @param options
 * @returns
 */
export const Lock = (options: LockOptions) => {
  return (
    target: unknown,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) => {
    const { ttl, toDelete = true, keys } = options;
    const originalMethod = descriptor.value as (
      ...args: unknown[]
    ) => Promise<PortResultType<unknown>>;
    if (typeof originalMethod !== 'function') {
      throw new Error('Lock decorator can only be applied to methods');
    }

    descriptor.value = async function (
      ...args: unknown[]
    ): Promise<PortResultType<unknown>> {
      const firstVal = args[0] as Record<string, unknown>;
      if (!isObject(firstVal)) {
        throw new Error('使用Lock，第一个参数必须为对象');
      }
      const val = keys
        .map((key) => {
          const keySeg = key.split('.');
          if (keySeg.length === 1) {
            return String(firstVal[key]);
          } else {
            return String(keySeg.reduce((acc, curr) => acc[curr], firstVal));
          }
        })
        .join('_');
      const lockKey = `${LOCK_KEY}_${propertyKey}_${val}`;
      const redis = await initRedis();
      const lock = await redis.set(lockKey, 'whatever', 'EX', ttl, 'NX');
      if (lock !== 'OK') {
        return portResult.fail('系统繁忙');
      }
      let success = false;
      try {
        const result = (await originalMethod.apply(
          this,
          args,
        )) as PortResultType<unknown>;
        success = result.status === 'success';
        return result;
      } catch (error: unknown) {
        outputLogger.error({ type: 'lock', error, propertyKey });
        throw error;
      } finally {
        if (!success || toDelete) {
          redis.del(lockKey);
        }
      }
    };

    return descriptor;
  };
};
