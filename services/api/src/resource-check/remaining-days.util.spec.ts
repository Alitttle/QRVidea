/**
 * 主代理硬规则 ② —— 到期天数口径必须是「到期日 +1 天后与 now 取整天差」
 *
 * 对齐 `space-check.controller.ts` main-info 的既有算法（原 126-133 行，注释「对应 Java 逻辑」），
 * 现在抽成 `resolveRemainingDays` 作为唯一真源（D9 第 3 条）：
 * 用量页显示的天数与提醒触发日必须是同一个数，否则客户看到「剩余 30 天」却在 29 天收到提醒。
 *
 * 注：用例按 Asia/Shanghai（无夏令时）构造到期日 —— 与 worker cron 的 timeZone 一致。
 *
 * ⚠️ 时钟必须钉住（jest fake timers）：`resolveRemainingDays` 的默认 now = `new Date()`，
 * 而到期日也是用「当前时间 + n 天」构造的 —— 两次取时间只要差 1ms，`Math.floor` 口径就会差一天
 * （上一轮的结构性 flaky）。钉死系统时间后，「6 天后到期」永远等于「剩余 7 天」。
 */
import { resolveRemainingDays } from './remaining-days.util';

const NOW = new Date('2026-09-10T02:00:00.000Z');

beforeAll(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(NOW);
});

afterAll(() => {
  jest.useRealTimers();
});

/** 以 NOW 为基准，向后/向前推 n 天（同一时刻，用本地日历加法，与实现的 setDate 口径一致） */
const expireDateAfterDays = (daysFromNow: number): Date => {
  const date = new Date(NOW);
  date.setDate(date.getDate() + daysFromNow);
  return date;
};

describe('resolveRemainingDays（到期日 +1 天后与 now 取整天差）', () => {
  it('命中档：到期日在 29 天后 → 剩余 30 天', () => {
    expect(resolveRemainingDays(expireDateAfterDays(29), NOW)).toBe(30);
  });

  it('命中档：到期日在 14 天后 → 剩余 15 天', () => {
    expect(resolveRemainingDays(expireDateAfterDays(14), NOW)).toBe(15);
  });

  it('命中档：到期日在 6 天后 → 剩余 7 天', () => {
    expect(resolveRemainingDays(expireDateAfterDays(6), NOW)).toBe(7);
  });

  it('不命中档：到期日在 28 天后 → 剩余 29 天（不是 30，不能提前一天发）', () => {
    expect(resolveRemainingDays(expireDateAfterDays(28), NOW)).toBe(29);
  });

  it('不命中档：到期日在 13 天后 → 剩余 14 天', () => {
    expect(resolveRemainingDays(expireDateAfterDays(13), NOW)).toBe(14);
  });

  it('不命中档：到期日在 5 天后 → 剩余 6 天', () => {
    expect(resolveRemainingDays(expireDateAfterDays(5), NOW)).toBe(6);
  });

  it('到期日就是今天 → 剩余 1 天（+1 天口径，不是 0）', () => {
    expect(resolveRemainingDays(expireDateAfterDays(0), NOW)).toBe(1);
  });

  it('到期日是昨天 → 剩余 0 天', () => {
    expect(resolveRemainingDays(expireDateAfterDays(-1), NOW)).toBe(0);
  });

  it('已过期 → 负数（用量页三态里的 expired，D9 第 7 条）', () => {
    expect(resolveRemainingDays(expireDateAfterDays(-2), NOW)).toBe(-1);
    expect(resolveRemainingDays(expireDateAfterDays(-40), NOW)).toBe(-39);
  });

  it('没有到期日 / 非法日期 → 0，不抛异常', () => {
    expect(resolveRemainingDays(null, NOW)).toBe(0);
    expect(resolveRemainingDays(undefined, NOW)).toBe(0);
    expect(resolveRemainingDays(new Date('not-a-date'), NOW)).toBe(0);
  });

  it('不传 now 时用当前时间（默认参数）—— 时钟已钉在 NOW，结果确定', () => {
    expect(Date.now()).toBe(NOW.getTime());
    const expire = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000);

    expect(resolveRemainingDays(expire)).toBe(7);
    // 与显式传 NOW 完全一致（默认参数就是「现在」）
    expect(resolveRemainingDays(expire)).toBe(resolveRemainingDays(expire, NOW));
  });
});
