import { delay } from 'src/common/utils';
import { portResult, PortResultType } from 'src/common/common';

export const PLATFORM_AGGREGATE_TIMEOUT_MS = 5000;
const PLATFORM_AGGREGATE_TIMEOUT_TOKEN = Symbol('platform-aggregate-timeout');

type AggregateRaceResult<T> = T | typeof PLATFORM_AGGREGATE_TIMEOUT_TOKEN;

function isPlatformAggregateTimeout<T>(
  value: AggregateRaceResult<T>,
): value is typeof PLATFORM_AGGREGATE_TIMEOUT_TOKEN {
  return value === PLATFORM_AGGREGATE_TIMEOUT_TOKEN;
}

/**
 * 全平台聚合接口统一 5 秒超时：超时或锁繁忙时返回「计算中」，后台任务可继续写入 Redis 缓存。
 */
export async function withPlatformAggregateTimeout<T>(
  run: () => Promise<T>,
  pendingMessage: string,
): Promise<PortResultType<T | null>> {
  const taskPromise: Promise<AggregateRaceResult<T>> = run().catch(
    (error: Error) => {
      if (error?.message?.includes('操作繁忙')) {
        return PLATFORM_AGGREGATE_TIMEOUT_TOKEN;
      }
      throw error;
    },
  );
  const result = await Promise.race<AggregateRaceResult<T>>([
    taskPromise,
    delay(PLATFORM_AGGREGATE_TIMEOUT_MS).then(
      (): typeof PLATFORM_AGGREGATE_TIMEOUT_TOKEN =>
        PLATFORM_AGGREGATE_TIMEOUT_TOKEN,
    ),
  ]);

  if (isPlatformAggregateTimeout(result)) {
    return portResult.success(pendingMessage, null);
  }

  return portResult.success('', result);
}
