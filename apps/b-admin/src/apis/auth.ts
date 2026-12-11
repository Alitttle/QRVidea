import { request } from '@/request';
import {
  extractAuthToken,
  getStoredAuthToken,
  persistAuthToken
} from '@/utils/auth-session';
import { resolveApiHost } from '@/utils/vod-private-runtime';

const publicAuthRequestOptions = { useToken: false };
const TRIAL_CLIENT_KEY = 'qrveo-trial-client-id';

function getTrialClientId(): string {
  let value = window.localStorage.getItem(TRIAL_CLIENT_KEY)?.trim() || '';
  if (value) return value;
  value =
    window.crypto?.randomUUID?.() ||
    `trial-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  window.localStorage.setItem(TRIAL_CLIENT_KEY, value);
  return value;
}

async function requestTrialToken(): Promise<string> {
  const response = await request.post(
    '/auth/trial',
    { clientId: getTrialClientId() },
    publicAuthRequestOptions
  );
  const token = extractAuthToken(response);
  if (!token) throw new Error('Trial session token is missing');
  return token;
}

export async function startTrialSession(): Promise<string> {
  const token = await requestTrialToken();
  persistAuthToken(token);
  return token;
}

let pendingTrialSession: Promise<string> | undefined;

export async function ensureTrialSession(): Promise<string> {
  const existing = getStoredAuthToken();
  if (existing) return existing;
  pendingTrialSession ??= requestTrialToken()
    .then((trialToken) => {
      // A sign-in completed while the trial request was in flight takes precedence.
      const signedIn = getStoredAuthToken();
      if (signedIn) return signedIn;
      persistAuthToken(trialToken);
      return trialToken;
    })
    .finally(() => { pendingTrialSession = undefined; });
  return pendingTrialSession;
}

export function getLoginCaptcha() {
  return request.get<{ captchaId: string; imgBase64: string }>(
    '/auth/login-captcha',
    {},
    publicAuthRequestOptions
  );
}

export function login(data: {
  email: string;
  password: string;
  captchaId: string;
  captchaAnswer: string;
}) {
  return request
    .post(`/auth/login`, data, publicAuthRequestOptions)
    .then((res: unknown) => {
      const token = extractAuthToken(res);
      persistAuthToken(token);
      return token;
    });
}

export function register(data: {
  mobile: string;
  code: string;
  password: string;
}) {
  return request.post(`/auth/register`, data, publicAuthRequestOptions);
}

export function registerByEmail(data: {
  email: string;
  code: string;
  password: string;
  name?: string;
}) {
  return request
    .post(`/auth/register/email`, data, publicAuthRequestOptions)
    .then((res: unknown) => {
      const response = res as { token?: string; data?: { token?: string } };
      const token = response?.token ?? response?.data?.token;
      if (token) {
        persistAuthToken(token.trim());
      }
      return res;
    });
}

export function sendEmailCode(data: { email: string; locale?: string }) {
  return request.post(`/auth/send-email-code`, data, publicAuthRequestOptions);
}

/** 浏览器级跳转：由 API 完成 Google OAuth 授权，成功后携带 token 回到当前页。 */
export function startGoogleLogin(redirectUrl: string): void {
  const apiHost = resolveApiHost();
  if (!apiHost) {
    throw new Error('API host is not configured');
  }
  if (!redirectUrl) {
    throw new Error('OAuth redirect URL is required');
  }

  const url = new URL(
    `${apiHost.replace(/\/+$/, '')}/auth/login/google`,
    window.location.origin
  );
  url.searchParams.set('redirectUrl', redirectUrl);
  window.location.assign(url.toString());
}

export function sendResetPasswordEmail(data: {
  email: string;
  locale?: string;
}) {
  return request.post(
    `/auth/send-reset-password-email`,
    data,
    publicAuthRequestOptions
  );
}

export function resetPassword(data: {
  email: string;
  lip: string;
  ts: string;
}) {
  return request.post(`/auth/reset-password`, data, publicAuthRequestOptions);
}

// 退出登录
export const logoutApi = async () => {
  return await request.post('/auth/logout');
};

// 完善用户信息
export const completeInformationApi = async (params: {
  email: string;
  name?: string;
  company?: string;
}) => {
  const requestParams = {
    email: params.email,
    name: params.name,
    company: params.company
  };
  return await request.post<undefined, typeof requestParams>(
    '/auth/complete-information',
    requestParams
  );
};
