import { runWithRedisLock } from './redis-lock.decorator';

const mockRedis = {
  set: jest.fn(),
  eval: jest.fn(),
};

jest.mock('../initRedis', () => ({
  __esModule: true,
  default: jest.fn(async () => mockRedis),
}));

describe('runWithRedisLock auto renew', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRedis.set.mockResolvedValue('OK');
    mockRedis.eval.mockResolvedValue(1);
  });

  it('renews lock periodically while operation is running', async () => {
    await runWithRedisLock(
      'dashboard:test',
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return 'ok';
      },
      {
        key: 'dashboard:{range}',
        ttl: 1,
        autoRenew: true,
        renewInterval: 100,
      },
    );

    expect(mockRedis.set).toHaveBeenCalled();
    expect(mockRedis.eval).toHaveBeenCalled();
    expect(mockRedis.eval.mock.calls.length).toBeGreaterThan(1);
  });

  it('releases lock once operation completes', async () => {
    await runWithRedisLock(
      'dashboard:test',
      async () => 'ok',
      {
        key: 'dashboard:{range}',
        ttl: 1,
        autoRenew: false,
      },
    );

    const lastCall = mockRedis.eval.mock.calls[mockRedis.eval.mock.calls.length - 1];
    expect(lastCall[2]).toBe('lock:dashboard:test');
  });
});
