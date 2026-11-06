/**
 * main-info 口径的「已开通待生效套餐」（pendingPackage）判定（D16）。
 *
 * 口径与 master `space-check.controller.ts` main-info 里的内联逻辑**等价**，只是抽成函数，
 * 让到期/流量提醒扫描（`notification.service.hasPendingPackage`）与用量页共用同一份判断：
 * 先筛 `startDate && packageName` → 取 `startDate` 最早的一条 → 这条**必须自己有 `endDate`**，
 * 否则视为「无待生效套餐」（返回 null）。
 *
 * 与 PC 支付页（`package-service-context.service`，PQYO-20211）无关：那边沿用既有的
 * `pending-package.util.ts`，本文件不改动它，支付相关代码保持原样。
 */

/** PCS 待开通记录（只取本判定需要的字段，与 `PCSApiClient.getCoolPackageWaitOpenRecords` 返回兼容） */
export type MainInfoWaitOpenRecord = {
  startDate?: string;
  endDate?: string;
  packageName?: string;
};

/** 与 main-info DTO 的 `pendingPackage` 一致 */
export type MainInfoPendingPackage = {
  startDate: string;
  endDate: string;
  packageName: string;
};

/**
 * 解析 main-info 口径的待生效套餐。
 *
 * @param records PCS `getCoolPackageWaitOpenRecords` 的返回；非数组（含 null / undefined）当作空数组处理
 * @returns 待生效套餐；无符合条件的记录（或 startDate 最早的那条没有 endDate）时返回 null
 */
export function resolveMainInfoPendingPackage(
  records: MainInfoWaitOpenRecord[],
): MainInfoPendingPackage | null {
  // 提醒扫描是无人值守的批量任务：PCS 返回非数组 / 数组里有 null 元素时，
  // 一律按「无待生效套餐」处理，不能让一条脏数据抛 TypeError 中断整轮扫描。
  const list = Array.isArray(records) ? records : [];

  const earliestRecord = list
    .filter((record) => record && record.startDate && record.packageName)
    .sort(
      (a, b) =>
        new Date(a.startDate as string).getTime() -
        new Date(b.startDate as string).getTime(),
    )[0];

  if (earliestRecord?.startDate && earliestRecord?.endDate) {
    return {
      startDate: earliestRecord.startDate,
      endDate: earliestRecord.endDate,
      packageName: earliestRecord.packageName as string,
    };
  }

  return null;
}
