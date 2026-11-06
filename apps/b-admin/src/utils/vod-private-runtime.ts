/** 私有化运行时配置（由 docker-entrypoint 注入到 index.html） */
export type VodPrivateRuntime = {
  apiHost?: string;
  playerScriptUrl?: string;
  watchDomain?: string;
  adminDomain?: string;
  vodHlsDomain?: string;
  rustfsPublicEndpoint?: string;
  authCookieDomain?: string;
  authCookieSameSite?: string;
  officialSiteUrl?: string;
};

declare global {
  interface Window {
    __VOD_PRIVATE__?: VodPrivateRuntime;
  }
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/** 防御性读取构建期 env（Node 直接运行 strip-types 测试时 import.meta.env 不存在）。
 * 必须直接写 import.meta.env.XXX：web-cli 的 DefinePlugin 才会替换；
 * 用 env[key] 动态下标会被替换成空对象，导致本地 API_HOST 丢失。 */
function getBuildEnv(key: string): string {
  try {
    const env: Record<string, unknown> = {
      API_HOST: import.meta.env.API_HOST,
      VITE_PLAYER_SCRIPT_URL: import.meta.env.VITE_PLAYER_SCRIPT_URL,
      VITE_WATCH_DOMAIN: import.meta.env.VITE_WATCH_DOMAIN,
      WATCH_DOMAIN: import.meta.env.WATCH_DOMAIN,
      VITE_PLAYER_WATCH_DOMAIN: import.meta.env.VITE_PLAYER_WATCH_DOMAIN,
      VITE_OFFICIAL_SITE_URL: import.meta.env.VITE_OFFICIAL_SITE_URL
    };
    const value = env[key];
    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}

/** 读取 window.__VOD_PRIVATE__ 中的非空字符串字段 */
export function getVodPrivateRuntimeField(
  key: keyof VodPrivateRuntime
): string | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const runtime = window.__VOD_PRIVATE__;
  if (!runtime || typeof runtime !== 'object') {
    return undefined;
  }
  const value = runtime[key];
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed ? trimSlash(trimmed) : undefined;
}

/** API 根地址：运行时优先，其次构建期 env，最后 fallback */
export function resolveApiHost(fallback?: string): string {
  return (
    getVodPrivateRuntimeField('apiHost') ||
    trimSlash(getBuildEnv('API_HOST')) ||
    trimSlash(String(fallback || ''))
  );
}

/**
 * 回环地址（127.0.0.1 / localhost）→ 运行时配置的对外域名。
 * 私有化部署编码期可能把 127.0.0.1 写入 ext（封面 / m3u8），浏览器远程访问时按端口映射到真实域名。
 */
export function rewriteLocalhostUrl(url: string): string {
  if (!url || typeof window === 'undefined') {
    return url;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const host = parsed.hostname;
  if (!['127.0.0.1', 'localhost', '0.0.0.0'].includes(host)) {
    return url;
  }
  const base = resolvePrivateBaseByPort(parsed.port);
  if (base) {
    return `${base}${parsed.pathname}${parsed.search}`;
  }
  return url;
}

/**
 * 同主机但 scheme/端口不匹配的私有 URL（如历史强制 https 的 RustFS 地址）修正为运行时配置。
 * 例：https://43.159.187.46:9000/vod-material/... → http://43.159.187.46:9000/vod-material/...
 */
export function normalizePrivateImageUrl(url: string): string {
  if (!url || typeof window === 'undefined') {
    return url;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const candidates = [
    getVodPrivateRuntimeField('rustfsPublicEndpoint'),
    getVodPrivateRuntimeField('vodHlsDomain'),
    getVodPrivateRuntimeField('apiHost'),
    getVodPrivateRuntimeField('watchDomain')
  ].filter((v): v is string => Boolean(v));
  for (const base of candidates) {
    try {
      const baseParsed = new URL(base);
      if (parsed.host === baseParsed.host) {
        // host:port 一致：仅修正 scheme；端口不同则整体换成运行时端点
        if (parsed.protocol !== baseParsed.protocol) {
          return `${baseParsed.protocol}//${parsed.host}${parsed.pathname}${parsed.search}`;
        }
        return url;
      }
    } catch {
      // ignore invalid base
    }
  }
  return rewriteLocalhostUrl(url);
}

/** 按端口映射回环地址到私有化运行时对外端点 */
function resolvePrivateBaseByPort(port: string): string | undefined {
  const candidates: Array<[string[], string | undefined]> = [
    [['30090'], getVodPrivateRuntimeField('vodHlsDomain')],
    [['30900', '9000'], getVodPrivateRuntimeField('rustfsPublicEndpoint')],
    [['30015'], getVodPrivateRuntimeField('apiHost')],
    [['30112', '3012', '10400'], getVodPrivateRuntimeField('watchDomain')]
  ];
  for (const [ports, base] of candidates) {
    if (base && ports.includes(port)) {
      return trimSlash(base);
    }
  }
  return undefined;
}

/** 播放器脚本 URL */
export function resolvePlayerScriptUrl(fallback?: string): string {
  return (
    getVodPrivateRuntimeField('playerScriptUrl') ||
    trimSlash(getBuildEnv('VITE_PLAYER_SCRIPT_URL')) ||
    trimSlash(
      String(
        fallback ||
          'https://test-m-assets.kingswayvideo.com/cuplayer-vod-player/cu-dev/vod-player.min.js'
      )
    )
  );
}

/** 观看页完整 origin（含协议） */
export function resolveWatchDomain(fallback?: string): string {
  const fromRuntime = getVodPrivateRuntimeField('watchDomain');
  if (fromRuntime) {
    return fromRuntime;
  }
  const built =
    fallback ||
    getBuildEnv('VITE_WATCH_DOMAIN') ||
    getBuildEnv('WATCH_DOMAIN') ||
    '';
  if (built) {
    return trimSlash(String(built));
  }
  const host = String(
    getBuildEnv('VITE_PLAYER_WATCH_DOMAIN') || 'test-m.kingswayvideo.com'
  )
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  return `https://${host}`;
}

/** 自有官网地址：运行时优先，其次构建环境，最后使用传入的本地回退值。 */
export function resolveOfficialSiteUrl(fallback?: string): string {
  const candidate = String(
    getVodPrivateRuntimeField('officialSiteUrl') ||
      getBuildEnv('VITE_OFFICIAL_SITE_URL') ||
      fallback ||
      ''
  ).trim();
  if (!candidate) {
    return '';
  }
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol)) {
      return '';
    }
    return url.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}
