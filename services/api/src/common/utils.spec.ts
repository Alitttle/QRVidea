import { mapWithConcurrency } from './utils';

describe('mapWithConcurrency', () => {
  it('空数组直接返回空结果，不调用 worker', async () => {
    const worker = jest.fn();
    await expect(mapWithConcurrency([], 5, worker)).resolves.toEqual([]);
    expect(worker).not.toHaveBeenCalled();
  });

  it('保持输入顺序，结果与逐项执行一致', async () => {
    const results = await mapWithConcurrency([3, 1, 2], 2, async (n) => {
      await new Promise((resolve) => setTimeout(resolve, n));
      return n * 10;
    });
    expect(results).toEqual([30, 10, 20]);
  });

  it('并发数受 limit 限制且确实 >1（非串行）', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    await mapWithConcurrency([1, 2, 3, 4, 5, 6, 7, 8], 3, async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return undefined;
    });
    expect(maxInFlight).toBe(3);
  });

  it('非法 limit（0/负数/NaN）退化为串行，不丢项', async () => {
    for (const limit of [0, -1, Number.NaN]) {
      let inFlight = 0;
      let maxInFlight = 0;
      const results = await mapWithConcurrency([1, 2, 3], limit, async (n) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 1));
        inFlight -= 1;
        return n;
      });
      expect(results).toEqual([1, 2, 3]);
      expect(maxInFlight).toBe(1);
    }
  });

  it('worker 抛错时整体 reject', async () => {
    await expect(
      mapWithConcurrency([1, 2, 3], 2, async (n) => {
        if (n === 2) {
          throw new Error('boom');
        }
        return n;
      }),
    ).rejects.toThrow('boom');
  });
});
