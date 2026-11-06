import {
  GetVideoListItem,
  VideoCategory,
  VideoCategoryTree
} from '@/types/secure-video';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import {
  getVodPrivateRuntimeField,
  normalizePrivateImageUrl,
  resolveApiHost,
  resolvePlayerScriptUrl,
  resolveWatchDomain
} from '@/utils/vod-private-runtime';
import { useCustomDomainStore } from '@/store/custom-domain';
import { getDefaultPlayerWatchHost } from '@/utils/resolveWatchShareBaseUrl';

function getEnabledCustomDomainAlias(): string | null {
  const store = useCustomDomainStore();
  if (store.current?.status === 'enabled' && store.current.aliasName) {
    return store.current.aliasName;
  }
  return null;
}

/**
 * 获取带第一个字符的视频id
 * @param videoId
 * @returns
 */
export const getVideoId = (videoId: string) => {
  if (!videoId) {
    return '';
  }
  if (videoId.includes('_')) {
    return videoId;
  }
  const firstChar = videoId.charAt(0);
  return `${videoId}_${firstChar}`;
};

export const getCoverUrl = (image: string) => {
  if (!image) {
    return image;
  }
  const normalized = normalizePrivateImageUrl(image);
  if (normalized.startsWith('http')) {
    return normalized;
  }
  return `https://img.videocc.net/uimage/${image.slice(0, 1)}/${image}`;
};

const getCoverUrlWithOSS = (image: string) => {
  try {
    const url = new URL(image);
    const ext = '?x-oss-process=image/resize,';
    if (url.search.includes(ext)) {
      return `${url.origin}${url.pathname}${ext}w_1000,h_1000`;
    }
    return image;
  } catch (error) {
    return image;
  }
};

const _getVideoCover = (video: GetVideoListItem | string | undefined) => {
  if (!video) {
    return '';
  }
  // 字符串
  if (typeof video === 'string') {
    const normalized = normalizePrivateImageUrl(video);
    return normalized.startsWith('http')
      ? normalized
      : `https://img.videocc.net/uimage/${video.slice(0, 1)}/${video}`;
  }
  // video 对象
  if (Object.keys(video).length === 0 || !video.ext) {
    return '';
  }
  // 视频第一帧
  const firstImage = video.ext.first_image
    ? getCoverUrl(video.ext.first_image)
    : '';
  return firstImage || '';
};

/**
 * 获取视频封面
 */
export const getVideoCover = (
  video: GetVideoListItem | string | undefined,
  needLarge = false
) => {
  const cover = _getVideoCover(video);

  if (!cover || !needLarge) {
    return cover;
  }
  if (typeof video === 'string') {
    return getCoverUrlWithOSS(cover);
  }

  if (!video?.ext) {
    return cover;
  }

  const targetCover = cover.includes(video.ext.first_image)
    ? cover.replace(video.ext.first_image, video.ext.first_image_b)
    : cover;
  return getCoverUrlWithOSS(targetCover);
};

/** 一级分类列表左侧小图（48px 宽）用的 OSS 处理参数 */
const OSS_CATEGORY_LIST_COVER_RESIZE = 'image/resize,w_48';

/**
 * 为分类封面 URL 追加 `x-oss-process=image/resize,w_48`（非 http(s)、data URL、或已有 x-oss-process 时原样返回）
 */
export function withCategoryListCoverOssResize(rawUrl: string): string {
  const url = (rawUrl || '').trim();
  if (!url || url.startsWith('data:') || !/^https?:\/\//i.test(url)) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.has('x-oss-process')) {
      return url;
    }
    parsed.searchParams.set('x-oss-process', OSS_CATEGORY_LIST_COVER_RESIZE);
    return parsed.toString();
  } catch {
    return url.includes('?')
      ? `${url}&x-oss-process=${encodeURIComponent(OSS_CATEGORY_LIST_COVER_RESIZE)}`
      : `${url}?x-oss-process=${encodeURIComponent(OSS_CATEGORY_LIST_COVER_RESIZE)}`;
  }
}

/**
 * 获取视频 view 预览链接（若 Pinia 已缓存 enabled 自定义域则换 Host）
 */
export const getViewLink = (videoId: string) => {
  if (!videoId) {
    return '';
  }
  const base = resolveWatchDomain();
  const link = `${String(base).replace(/\/$/, '')}/videos/${getVideoId(videoId)}`;
  try {
    const url = new URL(link);
    const languageMap: Record<string, string> = {
      zh_CN: 'zh-CN',
      zh_TW: 'zh-TW',
      en_US: 'en-US',
      es_ES: 'es-ES',
      ja_JP: 'ja-JP',
      ko_KR: 'ko-KR'
    };
    const storedLanguage =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('cuplayer-admin-language') || ''
        : '';
    const currentLanguage =
      languageMap[storedLanguage] ||
      (typeof document !== 'undefined' && document.documentElement.lang) ||
      'es-MX';
    url.searchParams.set('lang', currentLanguage);
    return url.toString();
  } catch {
    const separator = link.includes('?') ? '&' : '?';
    return `${link}${separator}lang=es-MX`;
  }
};

/** Website iframe embed: same watch host, distinct from 在线观看 (no copyright chrome). */
export const getEmbedLink = (videoId: string) => {
  const view = getViewLink(videoId);
  if (!view) {
    return '';
  }
  return view.includes('?') ? `${view}&embed=1` : `${view}?embed=1`;
};

/** Kingsway VodPlayer 脚本 URL（与 kingsway-front NUXT_PUBLIC_PLAYER_SCRIPT_URL 对齐） */
export const getPlayerScriptUrl = () => resolvePlayerScriptUrl();

/** 观看/iframe 嵌入页域名（不含协议） */
export const getPlayerWatchHost = () => {
  const fromRuntime = getVodPrivateRuntimeField('watchDomain');
  if (fromRuntime) {
    return fromRuntime.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }
  return String(
    import.meta.env.VITE_PLAYER_WATCH_DOMAIN || 'test-m.kingswayvideo.com'
  )
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
};

/** 播放器拉取视频详情用的 API 根地址（与 API_HOST / 墨西哥环境一致） */
export const getPlayerApiDomain = () =>
  resolveApiHost('https://test-mexico.kingswayvideo.com');

/** 协议相对 URL，用于嵌入代码 script src / iframe src */
const toProtocolRelativeUrl = (url: string) => {
  const normalized = url.startsWith('//') ? url : url.replace(/^https?:/, '');
  return normalized.startsWith('//')
    ? normalized
    : `//${normalized.replace(/^\/+/, '')}`;
};

/**
 * 获取视频 preview 预览链接（已配置自定义域名时换 Host，并走 view 路径）
 * @param videoId
 * @returns
 */
export const getPreviewLink = (videoId: string) => getViewLink(videoId);

/** 素材 CDN 域名（不含协议），与 polyv-cuplayer-node materialCdnDomain 一致 */
export const getMaterialCdnDomain = () => {
  const runtimeRustfs = getVodPrivateRuntimeField('rustfsPublicEndpoint');
  if (runtimeRustfs) {
    return runtimeRustfs.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }
  return String(
    import.meta.env.VITE_MATERIAL_CDN_DOMAIN || 'static.kingswayvideo.com'
  )
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
};

/** 素材 CDN 根 URL（含协议；私有化走 RustFS 公网端点） */
export const getMaterialCdnBaseUrl = () => {
  const runtimeRustfs = getVodPrivateRuntimeField('rustfsPublicEndpoint');
  if (runtimeRustfs) {
    return runtimeRustfs.replace(/\/$/, '');
  }
  return `https://${getMaterialCdnDomain()}`;
};

const LEGACY_MATERIAL_CDN_HOSTS = new Set([
  'test-material.cuplayer.net',
  'material.cuplayer.net'
]);

/** 将 DB/接口里遗留的 cuplayer 素材域名重写为当前素材 CDN；私有化 RustFS 地址修正 scheme */
export function resolveMaterialFileUrl(url?: string | null): string {
  if (!url) return '';
  try {
    const normalized = url.startsWith('//') ? `https:${url}` : url;
    const parsed = new URL(normalized);
    if (LEGACY_MATERIAL_CDN_HOSTS.has(parsed.hostname)) {
      return `${getMaterialCdnBaseUrl()}${parsed.pathname}${parsed.search}`;
    }
    return normalizePrivateImageUrl(normalized);
  } catch {
    return url;
  }
}

/**
 * 获取多终端嵌入代码
 * @param video
 * @returns
 */
export function getMultiTerminalCode(video: GetVideoListItem) {
  if (!video) {
    return '';
  }
  const vid = getVideoId(video.video_pool_id);
  const width = video.ext.playerwidth || 600;
  const height = video.ext.playerheight || 338;
  const scriptSrc = toProtocolRelativeUrl(getPlayerScriptUrl());
  const apiDomain = getPlayerApiDomain();
  const wrapId = `plv_${vid}`;
  return [
    `<div id="${wrapId}"></div>`,
    `<script src="${scriptSrc}"></script>`,
    `<script>`,
    `new VodPlayer('#${wrapId}', {`,
    `  vid: '${vid}',`,
    `  width: '${width}',`,
    `  height: '${height}',`,
    `  apiDomain: '${apiDomain}',`,
    `  disableDataReport: true`,
    `});`,
    `</script>`
  ].join('\n');
}

/**
 * 获取iframe嵌入代码
 * @param video
 * @returns
 */
export function getIframeCode(video: GetVideoListItem) {
  if (!video) {
    return '';
  }
  const width = video.ext.playerwidth || 600;
  const height = video.ext.playerheight || 338;
  if (getVodPrivateRuntimeField('watchDomain')) {
    const iframeSrc = toProtocolRelativeUrl(getEmbedLink(video.video_pool_id));
    return `<iframe style="width: ${width}px; height: ${height}px;" frameborder="no" allowfullscreen mozallowfullscreen webkitallowfullscreen src="${iframeSrc}"></iframe>
  `.trim();
  }
  const vid = getVideoId(video.video_pool_id);
  const alias = getEnabledCustomDomainAlias();
  const host = alias || getDefaultPlayerWatchHost();
  const path = 'preview';
  return `<iframe style="width: ${width}px; height: ${height}px;" frameborder="no" allowfullscreen mozallowfullscreen webkitallowfullscreen src="//${host}/front/video/${path}?vid=${vid}"></iframe>
  `.trim();
}

/**
 * 扁平化分类数组(子分类和默认分类同级)
 * @param videoCategory
 * @returns
 */
export function flattenCategoryTree(videoCategory: VideoCategory | null) {
  if (!videoCategory) {
    return [];
  }
  if (Number(videoCategory.cataid) !== 1) {
    return [videoCategory];
  }
  const result: VideoCategory[] = [];
  const { children, ...rest } = videoCategory;
  result.push(rest);
  if (children && children.length > 0) {
    result.push(...children);
  }
  return result;
}

export function convertCategoryToTree(
  node: VideoCategory | VideoCategory[]
): VideoCategoryTree[] {
  if (!Array.isArray(node)) {
    return [
      {
        id: String(node.cataid),
        label: node.cataname,
        articles: node.articles,
        children: node.children
          ? convertCategoryToTree(node.children)
          : undefined,
        parentid: String(node.parentid),
        cataProfile: node.cataProfile
          ? {
              ...node.cataProfile,
              ext: node.cataProfile?.ext
                ? JSON.parse(node.cataProfile.ext)
                : undefined
            }
          : undefined
      }
    ];
  } else {
    const result = node.map((item) => {
      return convertCategoryToTree(item);
    });
    return result.flat();
  }
}

/**
 * 剪贴板写入：优先异步 Clipboard API；
 * 私有化部署走 http（非安全上下文）时 navigator.clipboard 为 undefined，
 * 回退到隐藏 textarea + document.execCommand('copy')。
 */
export function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) {
    return Promise.resolve(false);
  }
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => fallbackCopyText(text)
    );
  }
  return fallbackCopyText(text);
}

/** 隐藏 textarea + execCommand 兜底（http / 旧浏览器） */
function fallbackCopyText(text: string): Promise<boolean> {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

export function copyVideoUrl(text: string, successMessage?: string) {
  return copyTextToClipboard(text).then((ok) => {
    if (ok) {
      Toast.success(successMessage || '链接已复制到剪贴板');
    }
    return ok;
  });
}

export { getVideoM3u8Link } from './video-m3u8-link';

export function toPublicImageUrl(url: string) {
  if (!url) {
    return url;
  }
  // 私有化部署的 RustFS / HLS 地址本身就是浏览器可达地址，不能强制升级 https（RustFS 常只开 http）。
  // 仅云端 OSS 内网地址才做 http→https + 公网 CDN 域名替换。
  if (url.includes('vod-img.oss-cn-shenzhen-internal.aliyuncs.com')) {
    return url
      .replace(/^http:\/\//, 'https://')
      .replace(
        'vod-img.oss-cn-shenzhen-internal.aliyuncs.com',
        'img.videocc.net'
      );
  }
  return url;
}

export function getWatermarkUrl(url: string) {
  if (!url) {
    return url;
  }
  // 私有化 RustFS 地址修正 scheme / 回环地址；http 地址统一走 toPublicImageUrl
  const normalized = normalizePrivateImageUrl(url);
  if (normalized.startsWith('http')) {
    return toPublicImageUrl(normalized);
  }
  return `https://img.videocc.net/${url}`;
}
