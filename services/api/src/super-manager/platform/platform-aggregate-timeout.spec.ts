import { withPlatformAggregateTimeout } from './platform-aggregate-timeout';

describe('withPlatformAggregateTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns pending message when task exceeds timeout', async () => {
    const pending = withPlatformAggregateTimeout(
      () => new Promise(() => undefined),
      '计算中',
    );
    jest.advanceTimersByTime(5000);
    const result = await pending;

    expect(result.success).toBe(true);
    expect(result.message).toBe('计算中');
    expect(result.data).toBeNull();
  });

  it('returns data when task completes in time', async () => {
    const result = await withPlatformAggregateTimeout(
      async () => ({ ok: true }),
      '计算中',
    );

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ ok: true });
  });

  it('returns pending message when lock is busy', async () => {
    const result = await withPlatformAggregateTimeout(
      async () => {
        throw new Error('操作繁忙，请稍后重试');
      },
      '计算中',
    );

    expect(result.message).toBe('计算中');
    expect(result.data).toBeNull();
  });
});
