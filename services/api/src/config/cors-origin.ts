import { isPrivateDeploy } from './deploy-mode';
import { CORS_ALLOWED_ORIGIN_PATTERN } from '../common/cors-origin';

const PRIVATE_LOCAL_ORIGIN =
  /^https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|\[::1\]|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(?::\d+)?$/;

function parseAllowedOrigins(raw: string): string[] {
  const entries = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (!entries.length) {
    throw new Error('CORS_ALLOWED_ORIGINS must contain at least one origin');
  }
  const origins = entries.map((entry) => {
    if (entry === '*') {
      throw new Error('CORS_ALLOWED_ORIGINS must not contain "*"');
    }
    let parsed: URL;
    try {
      parsed = new URL(entry);
    } catch {
      throw new Error(`Invalid CORS origin: ${entry}`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Unsupported CORS origin protocol: ${entry}`);
    }
    return parsed.origin;
  });
  return [...new Set(origins)];
}

/**
 * Nest enableCors 的 origin 配置。
 * 显式 CORS_ALLOWED_ORIGINS 始终优先。
 * 私有化未配置时只允许本机/局域网调试地址。
 * 云端未配置时沿用现有业务域名白名单。
 */
export function resolveCorsOriginOption(
  env: NodeJS.ProcessEnv = process.env,
): string[] | RegExp {
  const configured = String(env.CORS_ALLOWED_ORIGINS || '').trim();
  if (configured) {
    return parseAllowedOrigins(configured);
  }
  if (isPrivateDeploy(env)) {
    return PRIVATE_LOCAL_ORIGIN;
  }
  return CORS_ALLOWED_ORIGIN_PATTERN;
}
