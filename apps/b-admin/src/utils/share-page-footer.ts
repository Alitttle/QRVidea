import type { SharePageFoolterSettingResult } from '@/types/secure-video';
import {
  BRAND_NAME,
  SUPPORT_FOOTER_TEXT,
  SUPPORT_FOOTER_URL,
} from '../constants/brand.ts';

export interface SharePageFooterView {
  visible: boolean;
  content: string;
  url: string;
}

export const DEFAULT_SHARE_PAGE_FOOTER: SharePageFooterView = {
  visible: true,
  content: SUPPORT_FOOTER_TEXT,
  url: SUPPORT_FOOTER_URL,
};

/**
 * 第三方厂商品牌黑名单：后端历史配置里可能仍带着厂商名或其域名，
 * 前端在渲染进画布 / 发布 HTML 之前统一兜底替换，避免品牌露出。
 */
const VENDOR_TEXT_PATTERN = /酷播云|酷播|cuplayer|CuPlayer|Cuplayer/g;
const VENDOR_HOST_PATTERN = /(?:https?:\/\/)?(?:www\.)?cuplayer\.com/i;

export function sanitizeSharePageFooterText(value: string): string {
  if (/^(?:技术支持[：:]?\s*|Tecnología de\s*|Powered by\s*)?(?:QR\s?Videa|QRVeo|QRveo|QRvideo)(?:二维码|提供技术支持)?$/i.test(String(value || '').trim())) return SUPPORT_FOOTER_TEXT;
  const cleaned = String(value || '').replace(VENDOR_TEXT_PATTERN, BRAND_NAME);
  return cleaned.trim() ? cleaned : SUPPORT_FOOTER_TEXT;
}

export function sanitizeSharePageFooterUrl(value: string): string {
  const url = String(value || '').trim();
  if (!url) {
    return SUPPORT_FOOTER_URL;
  }
  return VENDOR_HOST_PATTERN.test(url) ? SUPPORT_FOOTER_URL : url;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function resolveSharePageFooterFromSetting(
  setting: SharePageFoolterSettingResult
): SharePageFooterView {
  if (setting.isFreePackageUser === 'Y') {
    return { ...DEFAULT_SHARE_PAGE_FOOTER };
  }
  if (setting.sharePageFooterEnabled !== 'Y') {
    return { visible: false, content: '', url: '' };
  }
  return {
    visible: true,
    content: sanitizeSharePageFooterText(setting.sharePageFooterContent),
    url: sanitizeSharePageFooterUrl(setting.sharePageFooterUrl),
  };
}

export function buildSharePageFooterHtml(footer: SharePageFooterView): string {
  if (!footer.visible) {
    return '';
  }
  const content = escapeHtmlAttr(sanitizeSharePageFooterText(footer.content));
  const url = escapeHtmlAttr(sanitizeSharePageFooterUrl(footer.url));
  return `<footer class="c-mobile-page-footer"><a href="${url}" target="_blank" rel="noopener">${content}</a></footer>`;
}
