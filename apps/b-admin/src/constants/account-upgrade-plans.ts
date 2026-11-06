/** Upgrade pricing cards: numeric/product ids stable; copy uses i18n keys under account_upgrade. */

/** 预发 .env.pre 可覆盖为 Mexico-Test / 1 MXN；其它环境保持标准版价 */
const STANDARD_PRICE = Number(
  import.meta.env.VITE_ACCOUNT_UPGRADE_STANDARD_PRICE || 1399
);
const STANDARD_ORIGINAL_PRICE = Number(
  import.meta.env.VITE_ACCOUNT_UPGRADE_STANDARD_ORIGINAL_PRICE || 1699
);
const STANDARD_TITLE_KEY = String(
  import.meta.env.VITE_ACCOUNT_UPGRADE_STANDARD_TITLE_KEY ||
    'account_upgrade.plan_standard'
);

export type UpgradePlanRow =
  | {
      kind: 'popover';
      popoverKey: string;
      labelKey: string;
      labelParams?: Record<string, string>;
      dataPlacement?: 'left' | 'right';
    }
  | {
      kind: 'combo';
      highlightKey: string;
      popoverKey: string;
      labelKey: string;
      labelParams?: Record<string, string>;
      dataPlacement?: 'left' | 'right';
    }
  | { kind: 'views'; range: string }
  | { kind: 'text'; labelKey: string }
  | { kind: 'bold'; labelKey: string };

export interface UpgradePlanDef {
  productId: number;
  /** locale suffix key account_upgrade.badge_* */
  badgeKey: string | null;
  titleKey: string;
  /** Premium card shows Hot pill next to title */
  titleHot?: boolean;
  price: number;
  originalPrice: number;
  rows: UpgradePlanRow[];
  compareDialogIndex: number;
}

export const ACCOUNT_UPGRADE_PLANS: UpgradePlanDef[] = [
  {
    productId: 1,
    badgeKey: 'badge_recommended',
    titleKey: STANDARD_TITLE_KEY,
    price: STANDARD_PRICE,
    originalPrice: STANDARD_ORIGINAL_PRICE,
    compareDialogIndex: 0,
    rows: [
      {
        kind: 'popover',
        popoverKey: 'pio_storage',
        labelKey: 'account_upgrade.lbl_storage',
        labelParams: { size: '60G' }
      },
      {
        kind: 'popover',
        popoverKey: 'pio_traffic_m',
        labelKey: 'account_upgrade.lbl_traffic_month',
        labelParams: { amt: '145G' }
      },
      {
        kind: 'combo',
        highlightKey: 'highlight_more_traffic',
        popoverKey: 'pio_traffic_y',
        labelKey: 'account_upgrade.lbl_traffic_year_inline',
        labelParams: { amt: '1740G' }
      },
      { kind: 'views', range: '4495-8000' },
      { kind: 'text', labelKey: 'account_upgrade.feature_playback' },
      { kind: 'text', labelKey: 'account_upgrade.feature_footer' }
    ]
  },
  {
    productId: 2,
    badgeKey: 'badge_best_deal',
    titleKey: 'account_upgrade.plan_premium',
    titleHot: true,
    price: 3999,
    originalPrice: 4599,
    compareDialogIndex: 1,
    rows: [
      {
        kind: 'popover',
        popoverKey: 'ent_storage',
        labelKey: 'account_upgrade.lbl_storage',
        labelParams: { size: '500G' },
        dataPlacement: 'left'
      },
      {
        kind: 'popover',
        popoverKey: 'ent_traffic_m',
        labelKey: 'account_upgrade.lbl_traffic_month',
        labelParams: { amt: '1T' },
        dataPlacement: 'left'
      },
      {
        kind: 'popover',
        popoverKey: 'ent_traffic_y',
        labelKey: 'account_upgrade.lbl_traffic_year_ultra',
        dataPlacement: 'left'
      },
      { kind: 'bold', labelKey: 'account_upgrade.lbl_super_views' },
      { kind: 'text', labelKey: 'account_upgrade.feature_playback' },
      { kind: 'text', labelKey: 'account_upgrade.feature_footer' }
    ]
  }
];
