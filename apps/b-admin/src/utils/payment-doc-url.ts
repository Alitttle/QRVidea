/** develop-3 vod console host for payment iframe (local dev + test admin). */
export const DEVELOP_3_PAYMENT_DOC_ORIGIN = 'https://develop-3-v.cuplayer.com';

const PROD_PAYMENT_DOC_ORIGIN = 'https://v.cuplayer.com';

/** @deprecated use DEVELOP_3_PAYMENT_DOC_ORIGIN */
export const LOCAL_DEV_PAYMENT_DOC_ORIGIN = DEVELOP_3_PAYMENT_DOC_ORIGIN;

/** Strip admin WEB_DOMAIN version suffix to get vod-console origin for payment pages. */
export function webDomainToPaymentDocOrigin(webDomain: string): string {
  return webDomain
    .trim()
    .replace(/\/$/, '')
    .replace(/\/v\d+$/i, '');
}

function getHostname(urlOrOrigin: string): string | null {
  try {
    const withScheme = urlOrOrigin.includes('://')
      ? urlOrOrigin
      : `http://${urlOrOrigin}`;
    return new URL(withScheme).hostname;
  } catch {
    return null;
  }
}

function isLocalDevHost(urlOrOrigin: string): boolean {
  const hostname = getHostname(urlOrOrigin);
  return hostname === '127.0.0.1' || hostname === 'localhost';
}

/** Map vod-console host to embedded payment document origin. */
export function normalizePaymentDocOrigin(origin: string): string {
  const normalized = origin.trim().replace(/\/$/, '');
  const hostname = getHostname(normalized);
  if (!hostname) {
    return DEVELOP_3_PAYMENT_DOC_ORIGIN;
  }
  if (hostname === 'v.cuplayer.com') {
    return PROD_PAYMENT_DOC_ORIGIN;
  }
  if (
    hostname === 'pre-v.cuplayer.com' ||
    /^develop-\d+-v\.cuplayer\.com$/i.test(hostname)
  ) {
    return normalized;
  }
  return DEVELOP_3_PAYMENT_DOC_ORIGIN;
}

/**
 * Resolve embedded payment document origin (vod console host, without `/v4`).
 * Local dev uses develop-3-v; pre/test/prod keep matching vod-console host.
 */
export function resolveCuplayerPaymentDocOrigin(params: {
  webDomain: string;
  isDev: boolean;
  windowOrigin?: string;
}): string {
  if (params.isDev) {
    const origin = params.windowOrigin?.trim().replace(/\/$/, '');
    if (!origin || isLocalDevHost(origin) || isLocalDevHost(params.webDomain)) {
      return DEVELOP_3_PAYMENT_DOC_ORIGIN;
    }
    return normalizePaymentDocOrigin(webDomainToPaymentDocOrigin(origin));
  }
  return normalizePaymentDocOrigin(
    webDomainToPaymentDocOrigin(params.webDomain)
  );
}

export function getCuplayerPaymentDocOrigin(): string {
  return resolveCuplayerPaymentDocOrigin({
    webDomain: String(
      import.meta.env.WEB_DOMAIN || 'https://v.cuplayer.com/v4'
    ),
    isDev: Boolean(import.meta.env.IS_DEV),
    windowOrigin:
      typeof window !== 'undefined' ? window.location.origin : undefined
  });
}

type PaymentDocQueryValue = string | number | undefined | null;

export function buildPaymentDocumentUrl(
  query: Record<string, PaymentDocQueryValue>,
  origin?: string
): string {
  const base = (origin ?? getCuplayerPaymentDocOrigin()).replace(/\/$/, '');
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return `${base}/front/cuplayer/payment/document${qs ? `?${qs}` : ''}`;
}
