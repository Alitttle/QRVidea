import type { CustomDomainCurrent } from '@/apis/custom-domain';
import { useCustomDomainStore } from '@/store/custom-domain';
import { getVodPrivateRuntimeField } from '@/utils/vod-private-runtime';

/** 私有化 window.__VOD_PRIVATE__.watchDomain。云端未注入时为空，回退自定义域。 */
function privateWatchOrigin(): string {
  return (getVodPrivateRuntimeField('watchDomain') || '').replace(/\/$/, '');
}

const FALLBACK_WATCH_BASE_URL = 'https://test-watch.cuplayer.com';

/** 专辑分享页默认域：未配自定义域名时直连 go.plvideo.cn（与改前 admin 硬编码一致） */
export const DEFAULT_ALBUM_SHARE_HOST = 'go.plvideo.cn';

export function getDefaultWatchBaseUrl(): string {
  const base =
    import.meta.env.VITE_WATCH_DOMAIN ||
    import.meta.env.WATCH_DOMAIN ||
    FALLBACK_WATCH_BASE_URL;
  return String(base).replace(/\/$/, '');
}

export function getDefaultPlayerWatchHost(): string {
  return import.meta.env.VITE_PLAYER_WATCH_DOMAIN || 'develop-3-my.polyv.net';
}

export async function resolveWatchShareBaseUrl(): Promise<string> {
  const runtime = privateWatchOrigin();
  if (runtime) return runtime;
  try {
    const store = useCustomDomainStore();
    const current = await store.ensureLoaded();
    if (current?.status === 'enabled' && current.aliasName) {
      return `https://${current.aliasName.replace(/\/$/, '')}`;
    }
  } catch {
    // 自定义域名查询失败时回退平台默认观看域
  }
  return getDefaultWatchBaseUrl();
}

export async function buildColumnShareUrl(rid: string): Promise<string> {
  const runtime = privateWatchOrigin();
  if (runtime) {
    return `${runtime}/column/${rid}`;
  }
  const base = await resolveWatchShareBaseUrl();
  return `${base.replace(/\/$/, '')}/column/${rid}`;
}

export async function buildAlbumShareUrl(albumId: string): Promise<string> {
  const runtime = privateWatchOrigin();
  if (runtime) {
    return `${runtime}/album/index.html?albumId=${encodeURIComponent(albumId)}`;
  }
  const store = useCustomDomainStore();
  const current = await store.ensureLoaded();
  if (current?.status === 'enabled' && current.aliasName) {
    return `https://${current.aliasName}/album/index.html?albumId=${encodeURIComponent(albumId)}`;
  }
  // 未配置自定义域名时保持原逻辑：直连 go.plvideo.cn（不经 watch 反代）
  return `https://${DEFAULT_ALBUM_SHARE_HOST}/album/index.html?albumId=${encodeURIComponent(albumId)}`;
}

export async function buildVideoViewShareUrl(vid: string): Promise<string> {
  const runtime = privateWatchOrigin();
  if (runtime) return `${runtime}/front/video/view?vid=${encodeURIComponent(vid)}`;
  const store = useCustomDomainStore();
  const current = await store.ensureLoaded();
  if (current?.status === 'enabled' && current.aliasName) {
    return `https://${current.aliasName}/front/video/view?vid=${encodeURIComponent(vid)}`;
  }
  return `https://${getDefaultPlayerWatchHost()}/front/video/view?vid=${encodeURIComponent(vid)}`;
}

/** 将 API 返回的观看域 URL 换为当前生效的分享 Host（路径/query/hash 不变） */
export function rewriteWatchUrlToShareHost(
  url: string,
  current: CustomDomainCurrent | null
): string {
  const trimmed = url.trim();
  if (!trimmed) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const runtime = privateWatchOrigin();
    if (runtime) {
      const base = new URL(runtime);
      const prefix = base.pathname.replace(/\/$/, '');
      const path = prefix && (parsed.pathname === prefix || parsed.pathname.startsWith(prefix + '/'))
        ? parsed.pathname.slice(prefix.length) : parsed.pathname;
      return `${runtime}${path}${parsed.search}${parsed.hash}`;
    }
    const base =
      current?.status === 'enabled' && current.aliasName
        ? `https://${current.aliasName.replace(/\/$/, '')}`
        : getDefaultWatchBaseUrl();
    return `${base.replace(/\/$/, '')}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return trimmed;
  }
}

export async function resolveCustomPageShareUrl(
  fullHtmlUrl: string
): Promise<string> {
  if (privateWatchOrigin()) {
    return fullHtmlUrl;
  }
  const store = useCustomDomainStore();
  const current = await store.ensureLoaded();
  return rewriteWatchUrlToShareHost(fullHtmlUrl, current);
}
