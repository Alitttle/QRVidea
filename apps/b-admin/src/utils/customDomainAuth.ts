import { TOKEN_KEY } from '@/utils/const';

/** 未登录时不应请求自定义域名接口（需携带 x-auth-token） */
export function canFetchCustomDomainCurrent(): boolean {
  if (typeof localStorage === 'undefined') {
    return false;
  }
  return Boolean(localStorage.getItem(TOKEN_KEY));
}
