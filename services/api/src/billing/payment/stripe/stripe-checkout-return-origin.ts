/**
 * Stripe success/cancel URL 的前端 origin。
 * 本地 webpack 端口不固定，不能写死 frontEndUrl。
 */
export function resolveCheckoutFrontEndBase(options: {
  returnOrigin?: string;
  allowReferer: string[];
  fallback: string;
  allowLocalLoopbackPorts?: boolean;
}): string {
  const fallback = options.fallback.replace(/\/$/, '');
  const origin = options.returnOrigin?.trim().replace(/\/$/, '');
  if (!origin) {
    return fallback;
  }
  if (options.allowReferer.includes(origin)) {
    return origin;
  }
  if (
    options.allowLocalLoopbackPorts &&
    /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
  ) {
    return origin;
  }
  return fallback;
}
