import { TOKEN_KEY } from './const.ts';
import { getVodPrivateRuntimeField } from './vod-private-runtime.ts';

export const AUTH_SESSION_EXPIRED_KEY = 'cuplayer-auth-session-expired';
export const AUTH_TOKEN_CHANGE_EVENT = 'qrveo:auth-token-change';

type StringStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : undefined;
}

function asToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Auth endpoints currently return either `{ token }` or `{ data: { token } }`. */
export function extractAuthToken(response: unknown): string {
  const body = asRecord(response);
  if (!body) {
    return '';
  }
  return asToken(body.token) || asToken(asRecord(body.data)?.token);
}

export function getStoredAuthToken(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  return window.localStorage.getItem(TOKEN_KEY)?.trim() || '';
}

export function persistAuthToken(token: string): void {
  if (typeof window === 'undefined' || !token) {
    return;
  }
  window.localStorage.setItem(TOKEN_KEY, token);
  writeSharedAuthCookie(token, 4 * 60 * 60);
  clearAuthSessionExpired();
  window.dispatchEvent(new Event(AUTH_TOKEN_CHANGE_EVENT));
}

export function clearStoredAuthToken(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.removeItem(TOKEN_KEY);
  writeSharedAuthCookie('', 0);
  window.dispatchEvent(new Event(AUTH_TOKEN_CHANGE_EVENT));
}

function normalizeCookieDomain(value: string | undefined): string {
  const domain = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^\.+/, '');
  if (
    !domain ||
    domain.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
      domain
    )
  ) {
    return '';
  }
  const host = window.location.hostname.toLowerCase();
  return host === domain || host.endsWith(`.${domain}`) ? domain : '';
}

function authCookieSameSite(): 'Lax' | 'Strict' | 'None' {
  const configured = String(
    getVodPrivateRuntimeField('authCookieSameSite') || ''
  );
  return configured === 'Strict' || configured === 'None'
    ? configured
    : 'Lax';
}

function writeSharedAuthCookie(value: string, maxAge: number): void {
  if (typeof document === 'undefined') {
    return;
  }
  const sameSite = authCookieSameSite();
  const secure =
    window.location.protocol === 'https:' || sameSite === 'None'
      ? '; Secure'
      : '';
  const domain = normalizeCookieDomain(
    getVodPrivateRuntimeField('authCookieDomain')
  );
  const cookieValue = `${encodeURIComponent(TOKEN_KEY)}=${encodeURIComponent(
    value
  )}; Path=/; SameSite=${sameSite}; Max-Age=${maxAge}${secure}`;
  if (maxAge === 0) {
    document.cookie = cookieValue;
    if (domain) {
      document.cookie = `${cookieValue}; Domain=${domain}`;
    }
    return;
  }
  document.cookie = domain
    ? `${cookieValue}; Domain=${domain}`
    : cookieValue;
}

export function markAuthSessionExpired(
  storage: Pick<StringStorage, 'setItem'> | undefined = typeof window !==
  'undefined'
    ? window.sessionStorage
    : undefined,
  token?: string
): void {
  let isTrial = false;
  try {
    const claims = token?.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    isTrial = Boolean(claims && JSON.parse(atob(claims)).isTrial === true);
  } catch {
    // An unknown session must be reauthenticated as a normal account.
  }
  storage?.setItem(AUTH_SESSION_EXPIRED_KEY, isTrial ? 'trial' : '1');
}

export function consumeAuthSessionExpired(
  storage:
    | Pick<StringStorage, 'getItem' | 'removeItem'>
    | undefined = typeof window !== 'undefined'
    ? window.sessionStorage
    : undefined
): boolean {
  if (!storage?.getItem(AUTH_SESSION_EXPIRED_KEY)) {
    return false;
  }
  storage.removeItem(AUTH_SESSION_EXPIRED_KEY);
  return true;
}

export function hasAuthSessionExpired(
  storage: Pick<StringStorage, 'getItem'> | undefined = typeof window !==
  'undefined'
    ? window.sessionStorage
    : undefined
): boolean {
  return Boolean(storage?.getItem(AUTH_SESSION_EXPIRED_KEY));
}

export function hasTrialAuthSessionExpired(
  storage: Pick<StringStorage, 'getItem'> | undefined = typeof window !==
  'undefined'
    ? window.sessionStorage
    : undefined
): boolean {
  return storage?.getItem(AUTH_SESSION_EXPIRED_KEY) === 'trial';
}

export function clearAuthSessionExpired(
  storage: Pick<StringStorage, 'removeItem'> | undefined = typeof window !==
  'undefined'
    ? window.sessionStorage
    : undefined
): void {
  storage?.removeItem(AUTH_SESSION_EXPIRED_KEY);
}

function numericCode(value: unknown): number | undefined {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Handles response envelopes, Axios errors and nested HTTP response payloads.
 * 403 is intentionally excluded: it usually means "no permission", not
 * "the current session is invalid".
 */
export function getAuthFailureCode(value: unknown): number | undefined {
  const root = asRecord(value);
  if (!root) {
    return undefined;
  }

  const response = asRecord(root.response);
  const responseData = asRecord(response?.data);
  const rootData = asRecord(root.data);
  const candidates = [
    root.code,
    root.statusCode,
    response?.status,
    responseData?.code,
    responseData?.statusCode,
    rootData?.code,
    rootData?.statusCode
  ];
  for (const candidate of candidates) {
    const code = numericCode(candidate);
    if (code !== undefined) {
      return code;
    }
  }
  return undefined;
}

export function isAuthFailureCode(code: number | undefined): boolean {
  return code === 401 || code === 11;
}

/**
 * 后端 ManageAuthGuard 在令牌缺失或失效时返回通用 403 文案。
 * 只识别该守卫级文案，避免把真正的资源权限不足误判为会话过期。
 */
export function isForbiddenManageSession(value: unknown): boolean {
  if (getAuthFailureCode(value) !== 403) {
    return false;
  }
  const root = asRecord(value);
  const response = asRecord(root?.response);
  const responseData = asRecord(response?.data);
  const rootData = asRecord(root?.data);
  const message =
    asRecord(rootData?.data)?.message ??
    rootData?.message ??
    responseData?.message ??
    root?.message;
  return (
    typeof message === 'string' &&
    message.trim().toLowerCase() === 'forbidden resource'
  );
}

export function isAuthEntryLocation(hash: string): boolean {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const path = raw.split('?')[0].replace(/\/+$/, '') || '/';
  return [
    '/',
    '/login',
    '/register',
    '/forget',
    '/reset-password',
    '/resetPassword'
  ].includes(path);
}
