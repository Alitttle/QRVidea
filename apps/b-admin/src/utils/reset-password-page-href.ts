/**
 * 解析重置密码页 hash 地址（邮件链接使用）。
 */
export function resolveResetPasswordPageHref(params: {
  webDomain: string;
  email: string;
  lip: string;
  ts: string | number;
}): string {
  const base = params.webDomain.trim().replace(/\/$/, '');
  const query = new URLSearchParams({
    user: params.email,
    lip: params.lip,
    ts: String(params.ts)
  });
  return `${base}/#/reset-password?${query.toString()}`;
}
