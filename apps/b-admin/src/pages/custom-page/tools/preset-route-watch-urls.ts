/**
 * 自定义页「导航预设」跳转链接：仅允许视频播放页、专栏页。
 * 与分类预设运行时一致（plugins/category.ts 中 PLAYER_WATCH_DOMAIN / WATCH_DOMAIN）。
 * 私有化：window.__VOD_PRIVATE__.watchDomain 优先（含协议）。
 * 云端：enabled 自定义域时 Host 自动换域，否则回退构建期观看域。
 * 注意：保持相对导入，tests/preset-route-watch-urls.test.js 直接以 strip-types 运行本文件。
 * 自定义域不静态 import（@/ 与 pinia 会让 strip-types 测试加载失败）。
 * 浏览器里读 custom-domain store 写到 window 的已启用别名。
 */
import { getVodPrivateRuntimeField } from '../../../utils/vod-private-runtime.ts';

const viteEnv = (
  import.meta as ImportMeta & {
    env?: {
      VITE_PLAYER_WATCH_DOMAIN?: string;
      VITE_WATCH_DOMAIN?: string;
      WATCH_DOMAIN?: string;
    };
  }
).env;

function privateWatchOrigin(): string {
  return (getVodPrivateRuntimeField('watchDomain') || '').replace(/\/$/, '');
}

function cloudPlayerHost(): string {
  return viteEnv?.VITE_PLAYER_WATCH_DOMAIN || 'develop-3-my.polyv.net';
}

function cloudWatchBase(): string {
  return String(
    viteEnv?.VITE_WATCH_DOMAIN ||
      viteEnv?.WATCH_DOMAIN ||
      'https://test-watch.cuplayer.com'
  ).replace(/\/$/, '');
}

function readEnabledCustomDomainAlias(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const alias = (
    window as Window & { __CUPLAYER_ENABLED_CUSTOM_DOMAIN_ALIAS__?: string }
  ).__CUPLAYER_ENABLED_CUSTOM_DOMAIN_ALIAS__;
  return alias ? alias.replace(/\/$/, '') : null;
}

function resolveWatchBaseForPreset(): string {
  const runtime = privateWatchOrigin();
  if (runtime) {
    return runtime;
  }
  const alias = readEnabledCustomDomainAlias();
  if (alias) {
    return `https://${alias}`;
  }
  return cloudWatchBase();
}

function resolvePlayerHostForPreset(): string {
  const runtime = privateWatchOrigin();
  if (runtime) {
    return runtime.replace(/^https?:\/\//, '');
  }
  return readEnabledCustomDomainAlias() || cloudPlayerHost();
}

export function buildPresetRouteVideoWatchUrl(vid: string) {
  const runtime = privateWatchOrigin();
  if (runtime) {
    return `${runtime}/front/video/view?vid=${encodeURIComponent(vid)}`;
  }
  const host = resolvePlayerHostForPreset();
  return `https://${host}/front/video/view?vid=${encodeURIComponent(vid)}`;
}

export function buildPresetRouteColumnWatchUrl(rid: string | number) {
  const base = resolveWatchBaseForPreset().replace(/\/$/, '');
  return `${base}/column/${rid}`;
}

/** @deprecated 保留兼容；新代码请用 buildPresetRoute* */
export const PRESET_ROUTE_PLAYER_WATCH_DOMAIN = cloudPlayerHost();
export const PRESET_ROUTE_WATCH_DOMAIN = cloudWatchBase();
