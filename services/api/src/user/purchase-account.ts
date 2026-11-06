/**
 * 支付页「该账号暂不支持购买商品（#001）」看的是 cuplayerRegisterUser。
 * 主账号允许购买；子账号是独立业务限制，保持 false。
 */
export function resolveCuplayerRegisterUser(
  childUserId?: string | null,
): boolean {
  return !childUserId;
}
