import config from '../../config';

/** 单套餐能力定义（与 packagetype.id 对应） */
export interface PackagetypeEntitlementConfig {
  packagetypeId: number;
  albumMaxNum: number;
  videoColumnMaxNum: number;
  videoEncryptEnabled: boolean;
  isFreeTier: boolean;
}

/** 默认/免费档能力（未匹配到具体套餐时使用） */
const DEFAULT_ENTITLEMENT: Omit<PackagetypeEntitlementConfig, 'packagetypeId'> =
  {
    albumMaxNum: 1,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: false,
    isFreeTier: true,
  };

/**
 * 套餐能力配置（墨西哥新项目：能力由套餐定义，不再读 cc_user）。
 * 与 billing/package-products.config 及历史酷播套餐 ID 对齐。
 * 墨西哥售卖档专栏上限：免费 49 → 1；标准版 124 → 30；豪华版 118 → 100。
 */
export const PACKAGETYPE_ENTITLEMENTS: PackagetypeEntitlementConfig[] = [
  {
    packagetypeId: 49,
    albumMaxNum: 1,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: false,
    isFreeTier: true,
  },
  {
    packagetypeId: 10,
    albumMaxNum: 1,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: false,
    isFreeTier: true,
  },
  {
    packagetypeId: 117,
    albumMaxNum: 10,
    videoColumnMaxNum: 2,
    videoEncryptEnabled: false,
    isFreeTier: false,
  },
  {
    packagetypeId: 123,
    albumMaxNum: 30,
    videoColumnMaxNum: 10,
    videoEncryptEnabled: false,
    isFreeTier: false,
  },
  {
    packagetypeId: 124,
    albumMaxNum: 50,
    videoColumnMaxNum: 30,
    videoEncryptEnabled: false,
    isFreeTier: false,
  },
  {
    packagetypeId: 125,
    albumMaxNum: 80,
    videoColumnMaxNum: 60,
    videoEncryptEnabled: false,
    isFreeTier: false,
  },
  {
    packagetypeId: 118,
    albumMaxNum: 200,
    videoColumnMaxNum: 100,
    videoEncryptEnabled: true,
    isFreeTier: false,
  },
  // 历史 Polyv 网站/门户版：开放视频加密
  {
    packagetypeId: 20,
    albumMaxNum: 10,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: true,
    isFreeTier: false,
  },
  {
    packagetypeId: 24,
    albumMaxNum: 10,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: true,
    isFreeTier: false,
  },
  {
    packagetypeId: 28,
    albumMaxNum: 10,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: true,
    isFreeTier: false,
  },
  {
    packagetypeId: 30,
    albumMaxNum: 10,
    videoColumnMaxNum: 1,
    videoEncryptEnabled: true,
    isFreeTier: false,
  },
  // 私有化买断（private-deploy/db/seed/default-package.sql）
  {
    packagetypeId: 9000,
    albumMaxNum: 999999,
    videoColumnMaxNum: 999999,
    videoEncryptEnabled: true,
    isFreeTier: false,
  },
];

const entitlementById = new Map(
  PACKAGETYPE_ENTITLEMENTS.map((e) => [e.packagetypeId, e]),
);

export function getEntitlementByPackagetypeId(
  packagetypeId: number,
): PackagetypeEntitlementConfig {
  const found = entitlementById.get(packagetypeId);
  if (found) {
    return found;
  }
  return {
    packagetypeId,
    ...DEFAULT_ENTITLEMENT,
  };
}

export function isFreeTierPackagetypeId(packagetypeId: number): boolean {
  // 私有化买断默认套餐不是「免费试用档」，按 entitlement 配置判断
  if (config.deployMode === 'private') {
    return getEntitlementByPackagetypeId(packagetypeId).isFreeTier;
  }
  if (packagetypeId === config.defaultPackageId) {
    return true;
  }
  return getEntitlementByPackagetypeId(packagetypeId).isFreeTier;
}
