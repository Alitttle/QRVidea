/**
 * 酷播套餐 packagetypeid → 子账号数量上限
 * @see docs/adr/0001-sub-account-package-quota.md
 */
export const SUB_ACCOUNT_QUOTA_BY_PACKAGE: Record<number, number> = {
  49: 1, // 免费版
  117: 2, // 专业版
  123: 6, // 经典版
  124: 10, // 先锋版
  125: 20, // 卓越版
  118: 30, // 企业版
};

export const SUB_ACCOUNT_QUOTA_FALLBACK = 30;

export function getSubAccountMaxByPackageTypeId(
  packagetypeid?: number | null,
): number {
  if (packagetypeid == null) {
    return SUB_ACCOUNT_QUOTA_FALLBACK;
  }
  const id = Number(packagetypeid);
  const mapped = SUB_ACCOUNT_QUOTA_BY_PACKAGE[id];
  if (mapped !== undefined) {
    return mapped;
  }
  return SUB_ACCOUNT_QUOTA_FALLBACK;
}

export function isKnownCuplayerPackageTypeId(
  packagetypeid?: number | null,
): boolean {
  if (packagetypeid == null) {
    return false;
  }
  return SUB_ACCOUNT_QUOTA_BY_PACKAGE[Number(packagetypeid)] !== undefined;
}
