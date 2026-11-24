import type { Request } from 'express';
import { isPublicPlayerVideoRead } from '../common/cors-origin';

/** Sandboxed published HTML has an opaque origin. Only credential-free player routes opt in. */
export function publicPlayerCorsOptions(req: Pick<Request, 'path' | 'method'>) {
  const path = req.path.replace(/^\/backend-api(?=\/)/, '');
  const method = req.method.toUpperCase();
  const read =
    ['GET', 'HEAD', 'OPTIONS'].includes(method) &&
    (isPublicPlayerVideoRead(method, path) ||
      /^\/vod\/player\/(?:related\/[^/]+|more-all-related-videos|more-related-classify)$/.test(
        path,
      ) ||
      /^\/media\/stream\/[^/]+\/.+/.test(path));
  const verify =
    ['POST', 'OPTIONS'].includes(method) &&
    path === '/vod/video/verify-password';
  if (!read && !verify) return null;
  return {
    origin: '*',
    credentials: false,
    methods: verify ? ['POST', 'OPTIONS'] : ['GET', 'HEAD', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Range'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges'],
  };
}
