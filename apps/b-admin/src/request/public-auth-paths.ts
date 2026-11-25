/** Auth endpoints that must work without a logged-in session. */
export const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/login-captcha',
  '/auth/register',
  '/auth/register/email',
  '/auth/reg-sign',
  '/auth/send-code',
  '/auth/send-email-code',
  '/auth/send-reset-password-email',
  '/auth/reset-password',
  '/auth/validate-email'
] as const;

export function isPublicAuthPath(requestUrl?: string): boolean {
  if (!requestUrl) {
    return false;
  }
  const path = requestUrl.replace(/^https?:\/\/[^/]+/i, '').split('?')[0];
  return PUBLIC_AUTH_PATHS.some(
    (publicPath) => path === publicPath || path.startsWith(`${publicPath}/`)
  );
}
