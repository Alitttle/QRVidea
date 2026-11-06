/** 与管理端播放域名页 `domainNum || 5` 对齐；墨西哥套餐不再写入 ccuserjoinitem。 */
export const DEFAULT_PLAYER_DOMAIN_LIMIT = 5;

export function resolvePlayerDomainLimit(munber?: number | null): number {
  if (typeof munber === 'number' && munber > 0) {
    return munber;
  }
  return DEFAULT_PLAYER_DOMAIN_LIMIT;
}
