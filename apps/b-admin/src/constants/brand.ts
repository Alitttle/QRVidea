import { resolveOfficialSiteUrl } from '@/utils/vod-private-runtime';

export const BRAND_NAME = 'QRVeo';

export const BRAND_SLOGAN = '扫码即看·数据即见';

/** 品牌 Logo（public/images/image.png） */
export const BRAND_LOGO_URL = '/images/image.png';

export const BRAND_FOOTER_TEXT = `${BRAND_NAME} 提供技术支持`;

const officialSiteDefault =
  typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:8765/`
    : 'http://127.0.0.1:8765/';
/**
 * 自有官网：运行时 __VOD_PRIVATE__.officialSiteUrl 优先，其次构建期
 * VITE_OFFICIAL_SITE_URL，最后回退到同主机本地 A 站。
 */
export const BRAND_SITE_URL =
  resolveOfficialSiteUrl(officialSiteDefault) || officialSiteDefault.replace(/\/+$/, '');

/** 观看页 / 分享页页脚默认文案与链接 */
export const SUPPORT_FOOTER_TEXT = `${BRAND_NAME}二维码提供技术支持`;
export const SUPPORT_FOOTER_URL = BRAND_SITE_URL;

const readEnv = (key: string): string => {
  const env = import.meta.env as unknown as
    | Record<string, string | undefined>
    | undefined;
  return String(env?.[key] ?? '').trim();
};

/**
 * 自有支持渠道（工单 / 邮箱 / 客服页）。
 * 由部署方通过 VITE_SUPPORT_URL 配置；未配置时相关入口整体隐藏，
 * 绝不回退到任何第三方厂商地址。
 */
export const SUPPORT_CHANNEL_URL = readEnv('VITE_SUPPORT_URL');
export const HAS_SUPPORT_CHANNEL = /^https?:\/\//i.test(SUPPORT_CHANNEL_URL);

/** 自有文档站前缀；未配置则隐藏帮助文档外链 */
export const DOCS_BASE_URL = readEnv('VITE_DOCS_URL');
export const HAS_DOCS_SITE = /^https?:\/\//i.test(DOCS_BASE_URL);

export const docsUrl = (path: string) =>
  HAS_DOCS_SITE ? DOCS_BASE_URL.replace(/\/$/, '') + '/' + path.replace(/^\//, '') : '';
