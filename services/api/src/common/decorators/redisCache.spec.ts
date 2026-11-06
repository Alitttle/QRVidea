import Redis from 'ioredis';
import { RedisCache, deleteRedisCacheBatch } from './redisCache';

jest.mock('../initRedis', () => {
  const store = new Map<string, string>();

  const mockRedis = {
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    setex: jest.fn(async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
      return 'OK';
    }),
    del: jest.fn(async (...keys: string[]) =>
      keys.filter((key) => store.delete(key)).length,
    ),
    __store: store,
    __reset: () => store.clear(),
  } as unknown as jest.Mocked<Redis> & {
    __store: Map<string, string>;
    __reset: () => void;
  };

  return {
    __esModule: true,
    default: jest.fn().mockResolvedValue(mockRedis),
    __mockRedis: mockRedis,
  };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const initRedisModule = require('../initRedis') as {
  __mockRedis: jest.Mocked<Redis> & {
    __store: Map<string, string>;
    __reset: () => void;
  };
};

class CacheDemoService {
  calls = 0;

  @RedisCache({ ttl: 30, prefix: 'cache_demo' })
  async resolveValue(value: string | null): Promise<string | null> {
    this.calls += 1;
    return value;
  }
}

describe('RedisCache', () => {
  let service: CacheDemoService;

  beforeEach(() => {
    initRedisModule.__mockRedis.__reset();
    jest.clearAllMocks();
    service = new CacheDemoService();
  });

  it('caches null results', async () => {
    await expect(service.resolveValue(null)).resolves.toBeNull();
    await expect(service.resolveValue(null)).resolves.toBeNull();
    expect(service.calls).toBe(1);
  });

  it('caches undefined results', async () => {
    const resolveUndefined = async () => undefined;
    class UndefinedService {
      calls = 0;

      @RedisCache({ ttl: 30, prefix: 'cache_undefined' })
      async run(): Promise<undefined> {
        this.calls += 1;
        return resolveUndefined();
      }
    }

    const undefinedService = new UndefinedService();
    await expect(undefinedService.run()).resolves.toBeUndefined();
    await expect(undefinedService.run()).resolves.toBeUndefined();
    expect(undefinedService.calls).toBe(1);
  });

  it('reads legacy cache envelope with result field', async () => {
    initRedisModule.__mockRedis.__store.set(
      'cache_demo:',
      JSON.stringify({ result: 'legacy-value' }),
    );

    class LegacyService {
      @RedisCache({ ttl: 30, prefix: 'cache_demo' })
      async readLegacy(): Promise<string> {
        return 'fresh-value';
      }
    }

    const legacyService = new LegacyService();
    await expect(legacyService.readLegacy()).resolves.toBe('legacy-value');
  });
});

describe('deleteRedisCacheBatch', () => {
  const store = initRedisModule.__mockRedis.__store;

  beforeEach(() => {
    initRedisModule.__mockRedis.__reset();
    jest.clearAllMocks();
  });

  it('删除的 key 与 @RedisCache 写入的 key 一致（含“参数缺省”形态），且不碰其它 key', async () => {
    class BatchDemoService {
      calls = 0;

      @RedisCache({ ttl: 30, prefix: 'cache_batch' })
      async resolve(rid: string, vid?: string): Promise<string> {
        this.calls += 1;
        return `${rid}:${vid ?? ''}`;
      }
    }

    const service = new BatchDemoService();
    await service.resolve('rid1', 'vid1');
    await service.resolve('rid1');
    await service.resolve('rid2', 'vid2');

    expect(store.has('cache_batch:rid1_vid1')).toBe(true);
    expect(store.has('cache_batch:rid1')).toBe(true);

    // 按「该专栏的 vid 集合」逐个精确删（不传 vid 的那把 key 也要删）
    await expect(
      deleteRedisCacheBatch(
        'resolve',
        [
          ['rid1'],
          ['rid1', 'vid1'],
          ['rid1', 'vid1'],
        ],
        { prefix: 'cache_batch' },
      ),
    ).resolves.toBe(2);

    expect(store.has('cache_batch:rid1_vid1')).toBe(false);
    expect(store.has('cache_batch:rid1')).toBe(false);
    // 其它专栏缓存不受影响
    expect(store.has('cache_batch:rid2_vid2')).toBe(true);

    // 缓存已清 → 下次调用会重新执行原方法（而不是拿旧缓存）
    await service.resolve('rid1', 'vid1');
    expect(service.calls).toBe(4);
  });

  it('空 argsList 直接返回 0，不连 Redis', async () => {
    await expect(deleteRedisCacheBatch('resolve', [])).resolves.toBe(0);
    expect(initRedisModule.__mockRedis.del).not.toHaveBeenCalled();
  });
});
