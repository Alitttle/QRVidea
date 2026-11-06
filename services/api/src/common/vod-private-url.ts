/**
 * 私有化部署 URL 规范化工具。
 * 历史编码任务可能把 127.0.0.1 / localhost 写进 ext（封面、m3u8、mp4 链接），
 * 浏览器远程访问时这些回环地址不可达。按端口映射到配置的对外域名后返回。
 */
import config from '../config';

/** 回环主机集合 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '0.0.0.0']);

/** 按端口解析私有化对外根地址 */
function resolvePrivateBaseByPort(port: string): string | undefined {
  if (config.deployMode !== 'private') {
    return undefined;
  }
  const candidates: Array<[string[], string | undefined]> = [
    [['30090'], config.vodHlsDomain],
    [['30900', '9000'], config.rustfsConfig?.publicEndpoint],
    [['30112', '3012', '10400'], config.watchDomain],
  ];
  for (const [ports, base] of candidates) {
    if (base && ports.includes(port)) {
      return String(base).replace(/\/+$/, '');
    }
  }
  return undefined;
}

/**
 * 同主机但 scheme 不匹配的私有 URL（如历史强制 https 的 RustFS 地址）修正为运行时配置 scheme。
 * 例：https://43.159.187.46:9000/vod-material/... → http://43.159.187.46:9000/vod-material/...
 */
export function normalizePrivateScheme(url?: string | null): string {
  if (!url || config.deployMode !== 'private') {
    return url as unknown as string;
  }
  try {
    const parsed = new URL(url);
    const candidates = [
      config.rustfsConfig?.publicEndpoint,
      config.vodHlsDomain,
      config.watchDomain,
    ].filter((v): v is string => Boolean(v));
    for (const base of candidates) {
      const baseParsed = new URL(base);
      if (parsed.host === baseParsed.host) {
        if (parsed.protocol !== baseParsed.protocol) {
          return `${baseParsed.protocol}//${parsed.host}${parsed.pathname}${parsed.search}`;
        }
        return url;
      }
    }
  } catch {
    // 非法 URL 原样返回
  }
  return url;
}

/**
 * 将指向回环地址的 URL 改写为私有化对外域名；非私有化或非回环地址原样返回。
 * 例：http://127.0.0.1:30090/vod-mp4/x.mp4/thumb-1000-w608.jpg
 *   → http://49.51.190.251/vod-mp4/x.mp4/thumb-1000-w608.jpg
 */
export function rewriteLocalhostUrl(url?: string | null): string {
  if (!url) {
    return url as unknown as string;
  }
  try {
    const parsed = new URL(url);
    if (!LOOPBACK_HOSTS.has(parsed.hostname)) {
      return url;
    }
    const base = resolvePrivateBaseByPort(parsed.port);
    if (base) {
      return `${base}${parsed.pathname}${parsed.search}`;
    }
    // 无端口匹配：HLS/切片类路径按 vodHlsDomain 处理
    if (
      parsed.pathname.startsWith('/vod-') ||
      parsed.pathname.includes('/index.m3u8')
    ) {
      if (config.vodHlsDomain) {
        return `${config.vodHlsDomain.replace(/\/+$/, '')}${parsed.pathname}${parsed.search}`;
      }
    }
  } catch {
    // 非法 URL 原样返回
  }
  return url;
}

/**
 * 规范化 ext 中的媒体 URL 字段（封面 / m3u8 / mp4）。
 * 遍历常见字段，将回环地址改写为对外域名。
 */
export function normalizeExtUrls<T extends object>(
  ext: T | null | undefined,
): T | null | undefined {
  if (!ext) {
    return ext;
  }
  const FIELDS = [
    'first_image',
    'first_image_b',
    'default_hls_videolink',
    'default_videolink',
    'm3u8_link1',
    'm3u8_link2',
    'm3u8_link3',
    'mp4_link1',
    'mp4_link2',
    'mp4_link3',
    'coverimage',
    'watermarkurl1',
  ];
  const record = ext as unknown as Record<string, unknown>;
  for (const field of FIELDS) {
    const value = record[field];
    if (typeof value === 'string') {
      record[field] = normalizePrivateScheme(rewriteLocalhostUrl(value));
    }
  }
  return ext;
}
