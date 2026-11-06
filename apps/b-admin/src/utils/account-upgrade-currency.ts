/** Mexico branch: upgrade pricing is always MXN. */
export const ACCOUNT_UPGRADE_CURRENCY_CODE = 'MXN' as const;

/** Format upgrade card amounts with grouping; symbol comes from i18n (MX$). */
export function formatAccountUpgradeAmount(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  }).format(amount);
}
