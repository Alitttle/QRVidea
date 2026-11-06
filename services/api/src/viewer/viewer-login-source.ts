/** 观众登录来源（viewer.login_source） */
export const ViewerLoginSource = {
  /** 微信 OAuth 等第三方登录 */
  WEIXIN: 'weixin',
  /** Web 专栏游客 */
  WEB_GUEST: 'web_guest',
  /** 管理后台手动添加（手机号） */
  ADMIN: 'admin',
} as const;

export type ViewerLoginSourceType =
  (typeof ViewerLoginSource)[keyof typeof ViewerLoginSource];

export function isWebGuestLoginSource(
  value: string | null | undefined,
): boolean {
  return value === ViewerLoginSource.WEB_GUEST;
}
