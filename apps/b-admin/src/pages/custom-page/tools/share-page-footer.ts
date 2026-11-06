/**
 * 图文编辑画布 / 发布 HTML 页脚：与后端 SharePageFooterService.resolveForWatch 对齐。
 */
import type { SharePageFoolterSettingResult } from '@/types/secure-video';

export type SharePageFooterView = {
  visible: boolean;
  content: string;
  url: string;
};

/** 默认值统一来自品牌常量，避免两处配置漂移 */
import {
  SUPPORT_FOOTER_TEXT as DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
  SUPPORT_FOOTER_URL as DEFAULT_SHARE_PAGE_FOOTER_URL,
} from '../../../constants/brand.ts';

export {
  DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
  DEFAULT_SHARE_PAGE_FOOTER_URL,
};

const defaultFooter = (): SharePageFooterView => ({
  visible: true,
  content: DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
  url: DEFAULT_SHARE_PAGE_FOOTER_URL
});

let currentFooter: SharePageFooterView = defaultFooter();

export function getSharePageFooterView(): SharePageFooterView {
  return currentFooter;
}

export function setSharePageFooterView(view: SharePageFooterView): void {
  currentFooter = view;
}

export function resolveSharePageFooterForEditor(
  setting: SharePageFoolterSettingResult | null | undefined
): SharePageFooterView {
  if (!setting) return defaultFooter();
  if (setting.isFreePackageUser === 'Y') return defaultFooter();
  if (setting.sharePageFooterEnabled !== 'Y') {
    return { visible: false, content: '', url: '' };
  }
  const content = String(setting.sharePageFooterContent || '').trim();
  const url = String(setting.sharePageFooterUrl || '').trim();
  return {
    visible: true,
    content: content || DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
    url: url || DEFAULT_SHARE_PAGE_FOOTER_URL
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, '&#39;');
}

/** 发布/预览完整 HTML 用的页脚片段（无则空串） */
export function buildSharePageFooterMarkup(
  view: SharePageFooterView = currentFooter
): string {
  if (!view.visible) return '';
  const href = escapeAttr(view.url || DEFAULT_SHARE_PAGE_FOOTER_URL);
  const text = escapeHtml(view.content || DEFAULT_SHARE_PAGE_FOOTER_CONTENT);
  return `<footer class="c-mobile-page-footer"><a href="${href}" target="_blank" rel="noopener">${text}</a></footer>`;
}

/** 画布 iframe 内同步页脚（id=canvas-footer，便于 GrapesJS 固定在底部） */
export function applySharePageFooterToCanvas(
  doc: Document | null | undefined
): void {
  if (!doc?.body) return;
  const view = currentFooter;
  let footer = doc.getElementById('canvas-footer') as HTMLElement | null;
  if (!view.visible) {
    footer?.remove();
    return;
  }
  if (!footer) {
    footer = doc.createElement('footer');
    footer.id = 'canvas-footer';
    footer.className = 'c-mobile-page-footer';
  }
  const href = escapeAttr(view.url || DEFAULT_SHARE_PAGE_FOOTER_URL);
  const text = escapeHtml(view.content || DEFAULT_SHARE_PAGE_FOOTER_CONTENT);
  footer.innerHTML = `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  if (doc.body.lastElementChild !== footer) {
    doc.body.appendChild(footer);
  }
}
