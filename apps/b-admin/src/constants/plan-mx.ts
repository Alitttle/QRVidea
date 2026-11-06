/**
 * 套餐单一数据源（墨西哥市场）
 *
 * 设计要点
 * 1. 一档一模型：免费 + 4 个付费档共用同一份定义，首页卡片 / 方案页 / 升级页 /
 *    功能对比表全部读这里，避免出现「卖 2 档、对比表列 5 档」的口径分裂。
 * 2. 价格以计费服务为准：页面优先使用 GET /billing/packages 返回的 priceMxn，
 *    这里的数字只是离线兜底与展示口径（可用 VITE_PLAN_* 覆盖）。
 * 3. 配额沿用后端既有套餐能力（storage / traffic / 有效期），不自造权益。
 * 4. 年付 = 10 个月价（省 2 个月，约 -17%），符合拉美「2 meses sin costo」习惯。
 */

export type PlanBillingCycle = 'monthly' | 'annual';

export type PlanTierId = 'pro' | 'classic' | 'excellent' | 'enterprise';

export type PlanFeatureCell =
  | { kind: 'check' }
  | { kind: 'cross' }
  | { kind: 'text'; i18nKey: string; params?: Record<string, string | number> };

export interface PlanQuota {
  /** 存储，例如 30G */
  storage: string;
  /** 月度观看流量，例如 60G */
  trafficMonth: string;
  /** 年度流量合计展示值，null 表示免费档不叠加 */
  trafficYear: string | null;
  /** 预估月观看次数区间 */
  viewsPerMonth: string;
  /** 可创建的二维码 / 聚合页数量上限 */
  qrCodes: string;
  /** 子账号数量上限 */
  subAccounts: number;
  /** 视频播放有效期（天），null 表示跟随套餐周期 */
  videoValidityDays: number | null;
  /** 信息采集表单条数/月 */
  leadsPerMonth: string;
}

export interface PlanTierDef {
  id: PlanTierId;
  /** 计费服务 productId；免费档不可购买 */
  productId: number | null;
  /** 后端 packagetypeId，用于识别「当前套餐」 */
  packageTypeId: number | null;
  nameKey: string;
  taglineKey: string;
  badgeKey: string | null;
  /** 推荐档：视觉上高亮，转化主力 */
  recommended: boolean;
  /** MXN 价格，含 IVA 的展示口径由 billing 服务决定 */
  price: Record<PlanBillingCycle, number>;
  /** 划线原价（用于展示折扣），与 price 同周期 */
  originalPrice: Record<PlanBillingCycle, number>;
  quota: PlanQuota;
  /** 卡片上的权益摘要（i18n key，带 quota 参数） */
  highlights: string[];
  /** start_free 保留给未来免费档；当前阶梯不含免费档 */
  ctaKind: 'start_free' | 'buy' | 'talk_to_sales';
}

/**
 * 只以属性方式读取 import.meta.env，保证打包器能静态替换（整体赋值给变量会丢失替换）；
 * 可选链则让 Node 直跑单测时（无 import.meta.env）安全回落到默认价。
 */
const envNum = (key: string, fallback: number) => {
  const raw = (
    import.meta.env as unknown as Record<string, string | undefined> | undefined
  )?.[key];
  const value = Number(raw);
  return raw && Number.isFinite(value) && value > 0 ? value : fallback;
};

/** 年付 = 10 个月价 */
const annualOf = (monthly: number) => Math.round((monthly * 10) / 10) * 10;

const MONTHLY = {
  pro: envNum('VITE_PLAN_PRO_MONTHLY', 199),
  classic: envNum('VITE_PLAN_CLASSIC_MONTHLY', 399),
  excellent: envNum('VITE_PLAN_EXCELLENT_MONTHLY', 899),
  enterprise: envNum('VITE_PLAN_ENTERPRISE_MONTHLY', 1990),
};

export const PLAN_BILLING_CYCLES: PlanBillingCycle[] = ['monthly', 'annual'];

export const PLAN_TIERS: PlanTierDef[] = [
  {
    id: 'pro',
    productId: 1,
    packageTypeId: null,
    nameKey: 'plan_pro',
    taglineKey: 'plan_pro_tagline',
    badgeKey: 'badge_recommended',
    recommended: true,
    price: {
      monthly: MONTHLY.pro,
      annual: annualOf(MONTHLY.pro),
    },
    originalPrice: {
      monthly: 0,
      annual: annualOf(MONTHLY.pro) + MONTHLY.pro * 2,
    },
    quota: {
      storage: '30G',
      trafficMonth: '60G',
      trafficYear: '720G',
      viewsPerMonth: '1,860-2,300',
      qrCodes: '100',
      subAccounts: 2,
      videoValidityDays: null,
      leadsPerMonth: '1,000',
    },
    highlights: ['hl_qr', 'hl_uhd', 'hl_custom_footer', 'hl_no_expiry'],
    ctaKind: 'buy',
  },
  {
    id: 'classic',
    productId: 2,
    packageTypeId: null,
    nameKey: 'plan_classic',
    taglineKey: 'plan_classic_tagline',
    badgeKey: 'badge_best_deal',
    recommended: false,
    price: {
      monthly: MONTHLY.classic,
      annual: annualOf(MONTHLY.classic),
    },
    originalPrice: {
      monthly: 0,
      annual: annualOf(MONTHLY.classic) + MONTHLY.classic * 2,
    },
    quota: {
      storage: '40G',
      trafficMonth: '100G',
      trafficYear: '1,200G',
      viewsPerMonth: '3,310-5,900',
      qrCodes: '300',
      subAccounts: 5,
      videoValidityDays: null,
      leadsPerMonth: '5,000',
    },
    highlights: ['hl_columns', 'hl_albums', 'hl_categories', 'hl_custom_footer'],
    ctaKind: 'buy',
  },
  {
    id: 'excellent',
    productId: 4,
    packageTypeId: null,
    nameKey: 'plan_excellent',
    taglineKey: 'plan_excellent_tagline',
    badgeKey: null,
    recommended: false,
    price: {
      monthly: MONTHLY.excellent,
      annual: annualOf(MONTHLY.excellent),
    },
    originalPrice: {
      monthly: 0,
      annual: annualOf(MONTHLY.excellent) + MONTHLY.excellent * 2,
    },
    quota: {
      storage: '150G',
      trafficMonth: '300G',
      trafficYear: '3,600G',
      viewsPerMonth: '9,300-16,000',
      qrCodes: '1,000',
      subAccounts: 10,
      videoValidityDays: null,
      leadsPerMonth: '20,000',
    },
    highlights: ['hl_users', 'hl_leads', 'hl_tags', 'hl_multi_page', 'hl_priority_support'],
    ctaKind: 'buy',
  },
  {
    id: 'enterprise',
    productId: 5,
    packageTypeId: null,
    nameKey: 'plan_enterprise',
    taglineKey: 'plan_enterprise_tagline',
    badgeKey: null,
    recommended: false,
    price: {
      monthly: MONTHLY.enterprise,
      annual: annualOf(MONTHLY.enterprise),
    },
    originalPrice: {
      monthly: 0,
      annual: annualOf(MONTHLY.enterprise) + MONTHLY.enterprise * 2,
    },
    quota: {
      storage: '500G',
      trafficMonth: '1T',
      trafficYear: '12T',
      viewsPerMonth: 'unlimited',
      qrCodes: 'unlimited',
      subAccounts: 25,
      videoValidityDays: null,
      leadsPerMonth: 'unlimited',
    },
    highlights: ['hl_api', 'hl_sso_roles', 'hl_sla', 'hl_account_manager'],
    ctaKind: 'talk_to_sales',
  },
];

export const PLAN_TIER_BY_ID: Record<PlanTierId, PlanTierDef> = PLAN_TIERS.reduce(
  (acc, tier) => {
    acc[tier.id] = tier;
    return acc;
  },
  {} as Record<PlanTierId, PlanTierDef>
);

export const PLAN_TIER_BY_PRODUCT_ID: Record<number, PlanTierDef> = PLAN_TIERS.filter(
  (tier) => tier.productId !== null
).reduce(
  (acc, tier) => {
    acc[tier.productId as number] = tier;
    return acc;
  },
  {} as Record<number, PlanTierDef>
);

/** 展示价：月付按整月，年付折算到月便于横向比较 */
export function getPlanDisplayPrice(tier: PlanTierDef, cycle: PlanBillingCycle) {
  return tier.price[cycle];
}

export function getPlanMonthlyEquivalent(tier: PlanTierDef, cycle: PlanBillingCycle) {
  if (tier.price[cycle] === 0) {
    return 0;
  }
  return cycle === 'annual' ? Math.round(tier.price.annual / 12) : tier.price.monthly;
}

/** 年付相对「12 个月月付」省下的比例（用于「省 2 个月」角标） */
export function getPlanAnnualSavingPercent(tier: PlanTierDef) {
  if (!tier.price.monthly) {
    return 0;
  }
  return Math.round((1 - tier.price.annual / (tier.price.monthly * 12)) * 100);
}

export type PlanFeatureGroup = {
  id: string;
  titleKey: string;
  rows: Array<{
    id: string;
    labelKey: string;
    tooltipKey?: string;
    cells: Record<PlanTierId, PlanFeatureCell>;
  }>;
};

const txt = (i18nKey: string, params?: Record<string, string | number>): PlanFeatureCell => ({
  kind: 'text',
  i18nKey,
  params,
});
const yes: PlanFeatureCell = { kind: 'check' };
const no: PlanFeatureCell = { kind: 'cross' };

/**
 * 功能对比：每格都有真实取值，替代原来整表「—」占位的空壳对比。
 */
export const PLAN_FEATURE_GROUPS: PlanFeatureGroup[] = [
  {
    id: 'quota',
    titleKey: 'fg_quota',
    rows: [
      {
        id: 'storage',
        labelKey: 'row_storage',
        tooltipKey: 'tip_storage',
        cells: {
          pro: txt('val_storage', { v: '30G' }),
          classic: txt('val_storage', { v: '40G' }),
          excellent: txt('val_storage', { v: '150G' }),
          enterprise: txt('val_storage', { v: '500G' }),
        },
      },
      {
        id: 'traffic',
        labelKey: 'row_traffic',
        tooltipKey: 'tip_traffic',
        cells: {
          pro: txt('val_traffic_month', { v: '60G' }),
          classic: txt('val_traffic_month', { v: '100G' }),
          excellent: txt('val_traffic_month', { v: '300G' }),
          enterprise: txt('val_traffic_month', { v: '1T' }),
        },
      },
      {
        id: 'traffic_year',
        labelKey: 'row_traffic_year',
        cells: {
          pro: txt('val_traffic_year', { v: '720G' }),
          classic: txt('val_traffic_year', { v: '1,200G' }),
          excellent: txt('val_traffic_year', { v: '3,600G' }),
          enterprise: txt('val_traffic_year', { v: '12T' }),
        },
      },
      {
        id: 'views',
        labelKey: 'row_views',
        tooltipKey: 'tip_views',
        cells: {
          pro: txt('val_views', { v: '1,860-2,300' }),
          classic: txt('val_views', { v: '3,310-5,900' }),
          excellent: txt('val_views', { v: '9,300-16,000' }),
          enterprise: txt('val_views_unlimited'),
        },
      },
      {
        id: 'validity',
        labelKey: 'row_validity',
        tooltipKey: 'tip_validity',
        cells: {
          pro: yes,
          classic: yes,
          excellent: yes,
          enterprise: yes,
        },
      },
    ],
  },
  {
    id: 'content',
    titleKey: 'fg_content',
    rows: [
      {
        id: 'qr_codes',
        labelKey: 'row_qr_codes',
        cells: {
          pro: txt('val_qr', { v: '100' }),
          classic: txt('val_qr', { v: '300' }),
          excellent: txt('val_qr', { v: '1,000' }),
          enterprise: txt('val_unlimited'),
        },
      },
      {
        id: 'rich_qr',
        labelKey: 'row_rich_qr',
        cells: { pro: yes, classic: yes, excellent: yes, enterprise: yes },
      },
      {
        id: 'multi_page',
        labelKey: 'row_multi_page',
        cells: { pro: no, classic: yes, excellent: yes, enterprise: yes },
      },
      {
        id: 'columns',
        labelKey: 'row_columns',
        cells: { pro: yes, classic: yes, excellent: yes, enterprise: yes },
      },
      {
        id: 'albums',
        labelKey: 'row_albums',
        cells: { pro: no, classic: yes, excellent: yes, enterprise: yes },
      },
      {
        id: 'quality',
        labelKey: 'row_quality',
        tooltipKey: 'tip_quality',
        cells: {
          pro: txt('val_quality_uhd'),
          classic: txt('val_quality_uhd'),
          excellent: txt('val_quality_uhd'),
          enterprise: txt('val_quality_uhd'),
        },
      },
    ],
  },
  {
    id: 'audience',
    titleKey: 'fg_audience',
    rows: [
      {
        id: 'user_system',
        labelKey: 'row_user_system',
        cells: { pro: no, classic: yes, excellent: yes, enterprise: yes },
      },
      {
        id: 'leads',
        labelKey: 'row_leads',
        cells: {
          pro: txt('val_leads', { v: '1,000' }),
          classic: txt('val_leads', { v: '5,000' }),
          excellent: txt('val_leads', { v: '20,000' }),
          enterprise: txt('val_unlimited'),
        },
      },
      {
        id: 'tags',
        labelKey: 'row_tags',
        cells: { pro: no, classic: no, excellent: yes, enterprise: yes },
      },
      {
        id: 'analytics',
        labelKey: 'row_analytics',
        cells: {
          pro: txt('val_analytics_full'),
          classic: txt('val_analytics_full'),
          excellent: txt('val_analytics_full'),
          enterprise: txt('val_analytics_full'),
        },
      },
    ],
  },
  {
    id: 'brand_team',
    titleKey: 'fg_brand_team',
    rows: [
      {
        id: 'footer',
        labelKey: 'row_footer',
        cells: {
          pro: txt('val_custom_footer'),
          classic: txt('val_custom_footer'),
          excellent: txt('val_custom_footer'),
          enterprise: txt('val_custom_footer'),
        },
      },
      {
        id: 'sub_accounts',
        labelKey: 'row_sub_accounts',
        cells: {
          pro: txt('val_sub_accounts', { n: 2 }),
          classic: txt('val_sub_accounts', { n: 5 }),
          excellent: txt('val_sub_accounts', { n: 10 }),
          enterprise: txt('val_sub_accounts', { n: 25 }),
        },
      },
      {
        id: 'api',
        labelKey: 'row_api',
        cells: { pro: no, classic: no, excellent: yes, enterprise: yes },
      },
      {
        id: 'sla',
        labelKey: 'row_sla',
        cells: {
          pro: txt('val_support_email'),
          classic: txt('val_support_email'),
          excellent: txt('val_support_priority'),
          enterprise: txt('val_support_manager'),
        },
      },
    ],
  },
];

export interface ResourcePack {
  id: string;
  nameKey: string;
  descKey: string;
  price: number;
  unitKey: string;
  minQty: number;
  /** 与后端 resource-package 列表对齐时使用的匹配关键字 */
  matchKeyword: string;
}

/** 扩容包：与参考站「增购扩容」一致，超额先加包、不换档 */
export const RESOURCE_PACKS: ResourcePack[] = [
  {
    id: 'traffic_100g',
    nameKey: 'pack_traffic_100g_name',
    descKey: 'pack_traffic_100g_desc',
    price: 199,
    unitKey: 'pack_unit_one_time',
    minQty: 1,
    matchKeyword: '100',
  },
  {
    id: 'traffic_500g',
    nameKey: 'pack_traffic_500g_name',
    descKey: 'pack_traffic_500g_desc',
    price: 790,
    unitKey: 'pack_unit_one_time',
    minQty: 1,
    matchKeyword: '500',
  },
  {
    id: 'storage_50g',
    nameKey: 'pack_storage_50g_name',
    descKey: 'pack_storage_50g_desc',
    price: 299,
    unitKey: 'pack_unit_year',
    minQty: 1,
    matchKeyword: '50',
  },
  {
    id: 'sub_accounts_5',
    nameKey: 'pack_members_5_name',
    descKey: 'pack_members_5_desc',
    price: 399,
    unitKey: 'pack_unit_year',
    minQty: 1,
    matchKeyword: '5',
  },
];

/** 14 天试用与免费档的边界说明（试用不落付费档） */
export const PLAN_TRIAL_DAYS = 14;

/**
 * 用计费服务返回的真实价格覆盖展示价，保证「看到的价 = 实际扣的价」。
 * 服务未返回的档位保留本地兜底价并标记为 fallback。
 */
export function applyBillingPackages<
  T extends { productId: number; priceMxn: number; originalPriceMxn: number; purchasable?: boolean },
>(packages: T[] | null | undefined) {
  const byProduct = new Map<number, T>();
  for (const item of packages || []) {
    byProduct.set(Number(item.productId), item);
  }
  return PLAN_TIERS.map((tier) => {
    const remote = tier.productId === null ? undefined : byProduct.get(tier.productId);
    if (!remote || !Number.isFinite(Number(remote.priceMxn)) || Number(remote.priceMxn) <= 0) {
      return { tier, priceSource: 'fallback' as const, purchasable: tier.productId !== null };
    }
    const monthly = Number(remote.priceMxn);
    return {
      tier,
      priceSource: 'billing' as const,
      purchasable: remote.purchasable !== false,
      override: {
        monthly,
        annual: annualOf(monthly),
        originalAnnual: Number(remote.originalPriceMxn) > 0
          ? Number(remote.originalPriceMxn)
          : annualOf(monthly) + monthly * 2,
      },
    };
  });
}
/**
 * 卡片摘要行：配额 + 权益要点，供方案页 / 首页卡片复用，
 * 避免各页面自己再拼一份「几 G 几 G」的文案造成口径漂移。
 */
export function formatPlanQuotaRows(
  tier: PlanTierDef,
  t: (key: string, params?: Record<string, string | number>) => string
): string[] {
  const rows = [
    t('plan_mx.row_storage') + ': ' + tier.quota.storage,
    t('plan_mx.row_traffic') + ': ' + t('plan_mx.val_traffic_month', { v: tier.quota.trafficMonth }),
    tier.quota.trafficYear
      ? t('plan_mx.row_traffic_year') + ': ' + t('plan_mx.val_traffic_year', { v: tier.quota.trafficYear })
      : null,
    tier.quota.viewsPerMonth === 'unlimited'
      ? t('plan_mx.row_views') + ': ' + t('plan_mx.val_views_unlimited')
      : t('plan_mx.row_views') + ': ' + tier.quota.viewsPerMonth,
    t('plan_mx.row_qr_codes') + ': ' + (tier.quota.qrCodes === 'unlimited'
      ? t('plan_mx.val_unlimited')
      : tier.quota.qrCodes),
    t('plan_mx.row_sub_accounts') + ': ' + tier.quota.subAccounts,
    tier.quota.videoValidityDays
      ? t('plan_mx.row_validity') + ': ' + t('plan_mx.val_validity_days', { d: tier.quota.videoValidityDays })
      : t('plan_mx.row_validity') + ': ' + t('plan_mx.hl_no_expiry'),
  ].filter(Boolean) as string[];
  const features = tier.highlights
    // 「视频长期有效」已由上方的有效期行表达，避免清单里重复出现
    .filter((key) => key !== 'hl_no_expiry')
    .map((key) => t(`plan_mx.${key}`));
  return [...rows, ...features];
}
/** 14 天免费试用只面向「专业版」这一档，其它档位不可开启 */
export const PLAN_TRIAL_TIER_ID: PlanTierId = 'pro';

export function getTrialTier(): PlanTierDef {
  const tier = PLAN_TIER_BY_ID[PLAN_TRIAL_TIER_ID];
  if (!tier) {
    throw new Error('plan-mx: trial tier definition missing');
  }
  return tier;
}

/** productId -> 档位 id，供版本判断复用 */
export function resolvePlanTierIdByProductId(
  productId: number | null | undefined,
): PlanTierId | null {
  if (productId == null) return null;
  return PLAN_TIER_BY_PRODUCT_ID[productId]?.id ?? null;
}
