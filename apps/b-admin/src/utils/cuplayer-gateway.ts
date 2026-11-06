import { getCuplayerPaymentDocOrigin } from './payment-doc-url.ts';

const PROD_GATEWAY_ORIGIN = 'https://my.cuplayer.com';

/**
 * Resolve my.cuplayer.com gateway origin from vod-console payment host.
 * develop-3-v.cuplayer.com -> develop-3-my.cuplayer.com
 */
export function resolveCuplayerGatewayOrigin(vodOrigin: string): string {
  let hostname: string;
  try {
    hostname = new URL(vodOrigin).hostname;
  } catch {
    return PROD_GATEWAY_ORIGIN;
  }

  if (hostname === 'v.cuplayer.com') {
    return PROD_GATEWAY_ORIGIN;
  }

  const match = hostname.match(/^develop-(\d+)-v\.cuplayer\.com$/i);
  if (match) {
    return `https://develop-${match[1]}-my.cuplayer.com`;
  }

  return PROD_GATEWAY_ORIGIN;
}

export function getCuplayerGatewayOrigin(): string {
  return resolveCuplayerGatewayOrigin(getCuplayerPaymentDocOrigin());
}
