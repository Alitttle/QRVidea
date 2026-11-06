import config, { env } from '../../config';
import type { StripePriceConfig } from '../../config/integration';

/**
 * 套餐商品配置：productId 与前端 upgrade 页一致，packagetypeId 对应 polyv packagetype 表。
 * 预发标准版用 Mexico-Test（1 MXN）测支付，其它环境仍为 1399 MXN 标准版。
 */
export interface PackageProductConfig {
  productId: number;
  packagetypeId: number;
  nameKey: string;
  priceMxn: number;
  originalPriceMxn: number;
  /** 对应 config.payConfig.stripePrices 的键 */
  stripePriceKey: keyof StripePriceConfig;
}

const isPreReleaseStandardTest = env === 'preRelease';

export const PACKAGE_PRODUCTS: PackageProductConfig[] = [
  {
    productId: 1,
    packagetypeId: 124,
    nameKey: isPreReleaseStandardTest
      ? 'account_upgrade.plan_mexico_test'
      : 'account_upgrade.plan_standard',
    priceMxn: isPreReleaseStandardTest ? 1 : 1399,
    originalPriceMxn: isPreReleaseStandardTest ? 1 : 1699,
    stripePriceKey: 'standard',
  },
  {
    productId: 2,
    packagetypeId: 118,
    nameKey: 'account_upgrade.plan_premium',
    priceMxn: 3999,
    originalPriceMxn: 4599,
    stripePriceKey: 'premium',
  },
];

export function getPackageProductByProductId(
  productId: number,
): PackageProductConfig | undefined {
  return PACKAGE_PRODUCTS.find((p) => p.productId === productId);
}

export function resolveStripePriceId(product: PackageProductConfig): string {
  const id = config.payConfig.stripePrices[product.stripePriceKey]?.trim();
  if (!id) {
    throw new Error(
      `Missing Stripe price for ${product.stripePriceKey} (product ${product.productId})`,
    );
  }
  return id;
}
