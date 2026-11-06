import type { IncomingHttpHeaders, IncomingMessage } from 'http';

/**
 * CORS allowed Origin pattern for cuplayer-mexico API.
 * Subdomains of the same registrable domain are still different Origins.
 * Authenticated admin routes keep this allowlist. credentials is on, so
 * Access-Control-Allow-Origin must never be "*".
 */
export const CORS_ALLOWED_ORIGIN_PATTERN =
  /^https?:\/\/(.*\.)?(cuplayer\.com|52player\.net|kingswayvideo\.com|kingswayvideo\.net|qrveo\.com|pages\.dev|localhost|127\.0\.0\.1|172\.18\.144\.54|ngrok-free\.dev)(:\d+)?$/;

const CORS_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'];
const CORS_ALLOWED_HEADERS = ['Content-Type', 'Authorization', 'x-auth-token'];

/**
 * Public player video JSON. The embed page fetches this from its own origin,
 * including a third-party site and a file:// test (Origin is the string "null").
 * /vod/video-no-cache is the same document after a local password check.
 */
const PUBLIC_PLAYER_VIDEO_JSON_PATH =
  /^\/vod\/video\/(?:v2\/[^/]+\/)?[^/]+(?:\/[^/]+)?\.json$/;
const PUBLIC_PLAYER_VIDEO_NO_CACHE_PATH =
  /^\/vod\/video-no-cache\/[^/]+(?:\.json|\/[^/]+(?:\.json)?)?$/;

export interface CuplayerCorsOptions {
  origin: RegExp | string;
  credentials: true;
  methods: string[];
  allowedHeaders: string[];
}

export function isCorsAllowedOrigin(
  origin: string | undefined | null,
): boolean {
  if (!origin) {
    return false;
  }
  return CORS_ALLOWED_ORIGIN_PATTERN.test(origin);
}

export function isPublicPlayerVideoRead(method: string, path: string): boolean {
  const normalizedMethod = (method || '').toUpperCase();
  if (
    normalizedMethod !== 'GET' &&
    normalizedMethod !== 'HEAD' &&
    normalizedMethod !== 'OPTIONS'
  ) {
    return false;
  }
  const pathname = (path || '').split('?')[0];
  return (
    PUBLIC_PLAYER_VIDEO_JSON_PATH.test(pathname) ||
    PUBLIC_PLAYER_VIDEO_NO_CACHE_PATH.test(pathname)
  );
}

function headerOrigin(origin: unknown): string | undefined {
  if (typeof origin === 'string') {
    return origin;
  }
  if (!Array.isArray(origin)) {
    return undefined;
  }
  const first: unknown = origin[0];
  return typeof first === 'string' ? first : undefined;
}

/**
 * Public video JSON echoes the request Origin (including "null").
 * Every other route stays on the allowlist.
 */
export function buildCuplayerCorsOptions(req: {
  method?: string;
  path?: string;
  url?: string;
  headers?: IncomingHttpHeaders;
}): CuplayerCorsOptions {
  const base = {
    credentials: true as const,
    methods: CORS_METHODS,
    allowedHeaders: CORS_ALLOWED_HEADERS,
  };
  const path = req.path || (req.url || '').split('?')[0];
  const headers: unknown = req.headers;
  const origin = headerOrigin(
    headers && typeof headers === 'object' && 'origin' in headers
      ? headers.origin
      : undefined,
  );
  if (origin && isPublicPlayerVideoRead(req.method || 'GET', path)) {
    return { ...base, origin };
  }
  return { ...base, origin: CORS_ALLOWED_ORIGIN_PATTERN };
}

export function cuplayerCorsOptionsDelegate(
  req: IncomingMessage & { path?: string },
  callback: (err: Error | null, options: CuplayerCorsOptions) => void,
): void {
  callback(null, buildCuplayerCorsOptions(req));
}
