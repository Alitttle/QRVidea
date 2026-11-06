import { resolveRedirectToLoginHref } from '@/utils/login-page-href';

export const redirectToLogin = (url?: string) => {
  location.replace(
    resolveRedirectToLoginHref({
      isDev: Boolean(import.meta.env.IS_DEV),
      webDomain: String(import.meta.env.WEB_DOMAIN || ''),
      windowOrigin:
        typeof window !== 'undefined' ? window.location.origin : undefined,
      url
    })
  );
};
