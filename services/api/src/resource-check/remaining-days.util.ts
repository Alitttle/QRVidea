import { ONE_DAY_MS } from '../common/utils';

/**
 * 套餐剩余天数口径的**唯一真源**（D9 第 3 条）。
 *
 * 与 Java MainSecureController 一致：到期日 **+1 天** 后与 now 取整天差。
 * 原实现内联在 `space-check.controller.ts` 的 main-info 里，抽出来给到期提醒复用，
 * 保证「用量页显示的天数」与「提醒触发日」不会差一天。
 *
 * @param expireDate 套餐到期日（`ResourceItemState.getPackageExpireDate()`）
 * @param now 基准时间，默认当前时间
 * @returns 剩余天数；无到期日时返回 0；已过期为负数
 */
export function resolveRemainingDays(
  expireDate: Date | null | undefined,
  now: Date = new Date(),
): number {
  if (!expireDate) {
    return 0;
  }
  const expirationTime = new Date(expireDate);
  if (Number.isNaN(expirationTime.getTime())) {
    return 0;
  }
  expirationTime.setDate(expirationTime.getDate() + 1); // 加一天，对应Java逻辑
  const remaining = expirationTime.getTime() - now.getTime();
  return Math.floor(remaining / ONE_DAY_MS);
}
