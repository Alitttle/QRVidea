import type { SharePageFoolterSettingResult } from '@/types/secure-video';

export interface SharePageFooterView {
  visible: boolean;
  content: string;
  url: string;
}

export const DEFAULT_SHARE_PAGE_FOOTER: SharePageFooterView = {
  visible: true,
  content: '- 酷播云提供技术支持 -',
  url: 'https://www.cuplayer.com'
};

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
    content:
      setting.sharePageFooterContent.trim() ||
      DEFAULT_SHARE_PAGE_FOOTER.content,
    url: setting.sharePageFooterUrl.trim() || DEFAULT_SHARE_PAGE_FOOTER.url
  };
}

export function buildSharePageFooterHtml(footer: SharePageFooterView): string {
  if (!footer.visible) {
    return '';
  }
  const content = escapeHtmlAttr(footer.content);
  const url = escapeHtmlAttr(footer.url);
  return `<footer class="c-mobile-page-footer"><a href="${url}" target="_blank" rel="noopener">${content}</a></footer>`;
}
