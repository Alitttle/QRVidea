import { domainToASCII } from 'url';

const PLATFORM_RESERVED_HOSTS = new Set([
  'watch.52player.net',
  'pre-watch.52player.net',
  'watch.cuplayer.com',
  'test-watch.cuplayer.com',
  'qrveo-front-pre.pages.dev',
  'qrveo-front.pages.dev',
  'pre-v.qrveo.com',
  'v.qrveo.com',
  'videa.qrveo.com',
  'localhost',
  '127.0.0.1',
]);

export function normalizeHost(host: string): string {
  const trimmed = host.trim().toLowerCase().replace(/\.$/, '');
  const withoutPort = trimmed.split(':')[0] || trimmed;
  try {
    return domainToASCII(withoutPort) || withoutPort;
  } catch {
    return withoutPort;
  }
}

export function normalizeAliasName(aliasName: string): string {
  return normalizeHost(aliasName);
}

function privatePlatformHost(): string {
  if (process.env.DEPLOY_MODE !== 'private' || !process.env.WATCH_DOMAIN) return '';
  const url = new URL(process.env.WATCH_DOMAIN);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid WATCH_DOMAIN');
  return normalizeHost(url.hostname);
}

export function isPlatformDefaultHost(host: string): boolean {
  const normalized = normalizeHost(host);
  return PLATFORM_RESERVED_HOSTS.has(normalized) || normalized === privatePlatformHost();
}

export function getPlatformReservedHosts(): string[] {
  return [...new Set([...PLATFORM_RESERVED_HOSTS, privatePlatformHost()].filter(Boolean))];
}

export function validateAliasNameFormat(aliasName: string): string | null {
  const normalized = normalizeAliasName(aliasName);
  if (!normalized) {
    return '请输入有效的域名';
  }
  if (normalized.includes('*')) {
    return '不支持通配符域名';
  }
  if (isPlatformDefaultHost(normalized)) {
    return '该域名为平台保留域名，无法绑定';
  }
  const fqdnPattern =
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  if (!fqdnPattern.test(normalized)) {
    return '域名格式不正确，请输入有效的子域（如 video.example.com）';
  }
  const labels = normalized.split('.');
  if (labels.length < 3) {
    return '仅支持子域绑定，不支持根域（如 example.com）';
  }
  return null;
}

export function extractCnameHostRecord(aliasName: string): string {
  const normalized = normalizeAliasName(aliasName);
  const parts = normalized.split('.');
  if (parts.length <= 1) {
    return normalized;
  }
  return parts[0] || normalized;
}
