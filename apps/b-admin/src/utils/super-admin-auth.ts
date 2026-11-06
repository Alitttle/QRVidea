export const SUPER_ADMIN_TOKEN_KEY = 'qrveo-super-admin-token';
export const SUPER_ADMIN_NAME_KEY = 'qrveo-super-admin-name';

export function getSuperAdminToken(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(SUPER_ADMIN_TOKEN_KEY)?.trim() || '';
}

export function persistSuperAdminSession(
  token: string,
  username: string
): void {
  if (typeof window === 'undefined' || !token) return;
  window.localStorage.setItem(SUPER_ADMIN_TOKEN_KEY, token);
  window.localStorage.setItem(SUPER_ADMIN_NAME_KEY, username);
}

export function clearSuperAdminSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SUPER_ADMIN_TOKEN_KEY);
  window.localStorage.removeItem(SUPER_ADMIN_NAME_KEY);
}

export function getSuperAdminName(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(SUPER_ADMIN_NAME_KEY)?.trim() || '';
}
