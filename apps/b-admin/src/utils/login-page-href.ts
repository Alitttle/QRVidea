/**
 * 解析登录页 hash 地址。
 * 本地开发（isDev）时用当前访问的 origin，避免 .env 里 WEB_DOMAIN 端口与 dev server 不一致时跳到错误端口。
 */
function resolveHashPageHref(params: {
  webDomain: string;
  isDev: boolean;
  windowOrigin?: string;
  hashPath: string;
}): string {
  const base = params.webDomain.trim().replace(/\/$/, '');
  const origin = params.windowOrigin?.trim().replace(/\/$/, '');
  if (params.isDev && origin) {
    return `${origin}/#${params.hashPath}`;
  }
  return `${base}/#${params.hashPath}`;
}

export function resolveLoginPageHref(params: {
  webDomain: string;
  isDev: boolean;
  windowOrigin?: string;
}): string {
  return resolveHashPageHref({ ...params, hashPath: '/login' });
}

/** 分享页页脚默认注册链接：与登录页相同规则，指向本项目 `/#/register`。 */
export function resolveRegisterPageHref(params: {
  webDomain: string;
  isDev: boolean;
  windowOrigin?: string;
}): string {
  return resolveHashPageHref({ ...params, hashPath: '/register' });
}

/** 鉴权失败整页跳转目标：dev 走 dev-login.html，否则走本项目 hash 登录页。 */
export function resolveRedirectToLoginHref(params: {
  isDev: boolean;
  webDomain: string;
  windowOrigin?: string;
  url?: string;
}): string {
  if (params.isDev) {
    return '/dev-login.html';
  }
  return (
    params.url ??
    resolveLoginPageHref({
      webDomain: params.webDomain,
      isDev: false,
      windowOrigin: params.windowOrigin
    })
  );
}
