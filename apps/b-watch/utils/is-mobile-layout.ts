/** Phone/tablet UA, including common in-app browsers. */
export function isPortableUserAgent(userAgent: string): boolean {
  if (!userAgent) {
    return false;
  }

  const isIOS = /\b(iPad|iPhone|iPod)\b/i.test(userAgent);
  const isAndroid = /\bAndroid\b/i.test(userAgent);
  const isTablet =
    /\bTablet\b/i.test(userAgent) || (isAndroid && !/\bMobile\b/i.test(userAgent));

  if (isIOS || isAndroid || isTablet) {
    return true;
  }

  if (/\(X11[;)]|\b(Windows\sNT|Macintosh)\b/i.test(userAgent)) {
    return false;
  }

  return /\b(mobile|android)\b/i.test(userAgent);
}

/** Match layout mini: phone-sized viewport should use mobile watch layout. */
export const MOBILE_LAYOUT_MAX_WIDTH = 749;

export function isMobileViewport(width: number): boolean {
  return width > 0 && width <= MOBILE_LAYOUT_MAX_WIDTH;
}

/**
 * Watch-page mobile: portable UA, or a phone-sized viewport (covers
 * “Request Desktop Website” / missing SSR UA).
 */
export function resolveIsMobileLayout(options: {
  userAgent: string;
  viewportWidth?: number;
}): boolean {
  if (isPortableUserAgent(options.userAgent)) {
    return true;
  }
  if (typeof options.viewportWidth === "number") {
    return isMobileViewport(options.viewportWidth);
  }
  return false;
}
