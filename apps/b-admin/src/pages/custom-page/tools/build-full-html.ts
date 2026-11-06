/**
 * 合并 GrapesJS 画布 HTML/CSS，拼出可独立访问的完整页面（用于预览 / 发布）。
 *
 * 与画布 iframe 内的样式保持一致，同时追加：
 * - footer（品牌备注，可关）
 * - 底部导航运行时脚本
 * - 专栏分页运行时脚本
 * - 分类运行时脚本
 * - 路由预设运行时脚本
 */

import {
  richTextCanvasStyles,
  presetNavGridUndoGjsFixedHeight
} from '../plugins/rich-text-editor';
import { buildPresetRouteRuntimeScript } from '../plugins/preset-route-link';
import { buildColumnPaginationRuntimeScript } from '../plugins/column';
import { buildCategoryRuntimeScript } from '../plugins/category';
import { buildBottomNavRuntimeScript } from '../plugins/buttom-nav-templates';
import { buildCarouselRuntimeScript } from '../plugins/carousel';
import { buildVideoWidgetRuntimeScript } from '../plugins/video-widgets';
import {
  buildViewerFormRuntimeScript,
  VIEWER_FORM_RUNTIME_PAGE_CSS
} from '../plugins/viewer-form';
import { buildAllPresetArrays } from '../content-presets';
import { i18n } from '@/intl/i18n';
import { buildSharePageFooterMarkup } from './share-page-footer';
import { BOTTOM_NAV_LAYOUT_CSS } from './bottom-nav-layout-css';
import { useUserInfoStore } from '@/store/user-info';
import {
  resolveApiHost,
  resolveWatchDomain
} from '@/utils/vod-private-runtime';
import {
  buildSharePageFooterHtml,
  DEFAULT_SHARE_PAGE_FOOTER,
  type SharePageFooterView
} from '@/utils/share-page-footer';

export interface CanvasPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BuildFullHtmlOptions {
  editor: any;
  pageName: string;
  padding: CanvasPadding;
  hasFooter?: boolean;
  footer?: SharePageFooterView;
}

/** 生成完整 HTML（独立预览/发布页使用）。 */
export function buildFullHtml(opts: BuildFullHtmlOptions): string {
  const { editor, pageName, padding, hasFooter = true, footer } = opts;
  const resolvedFooter = footer ?? DEFAULT_SHARE_PAGE_FOOTER;
  // 去掉编辑器注入的轮播 / 故事流悬浮条 / 横滑箭头，避免进入独立预览/发布 HTML
  // （横滑箭头由 video-widgets runtime 重新注入）
  const html = String(editor.getHtml() || '')
    .replace(/<div\b[^>]*\bcp-carousel-toolbar\b[^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(/<div\b[^>]*\bcp-vw-toolbar\b[^>]*>[\s\S]*?<\/div>/gi, '')
    .replace(
      /<button\b[^>]*\bcp-vw__scroll-btn\b[^>]*>[\s\S]*?<\/button>/gi,
      ''
    );
  const css = editor.getCss();
  const presetGroups = buildAllPresetArrays(i18n.t);
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
    `  <title>${pageName}</title>`,
    '  <style>' +
      richTextCanvasStyles +
      '\n' +
      css +
      '\n' +
      presetNavGridUndoGjsFixedHeight +
      '\n' +
      'html, body { height: 100%; margin: 0; box-sizing: border-box; }' +
      `body { display: flex; flex-direction: column; min-height: 100%; padding: ${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px; }` +
      // 独立预览页：去掉画布 wrapper 的占位 flex/padding，避免与 body 纵向 flex 叠加把内容区压扁
      'body.custom-page-standalone-preview [data-gjs-type="wrapper"] { padding-bottom: 0 !important; flex: none !important; min-height: 0 !important; }' +
      // 独立预览页：当 getHtml() 未产出 gjs wrapper 时，预设块会直接成为 body 的 flex 子项。
      // 默认 flex-shrink:1 会在总内容高 > viewport 时把每块按比例压缩，叠加 overflow:hidden
      // 直接裁掉菜单分类 / 时间线 / 列表等多行内容。强制 shrink:0，让每块按自身自然撑开。
      'body.custom-page-standalone-preview > .custom-page-preset-section { flex-shrink: 0; }' +
      '.c-mobile-page-footer a { color: inherit; text-decoration: none; }' +
      // footer 背景透明，跟随 body 颜色
      '.c-mobile-page-footer { flex-shrink: 0; margin-top: auto; font-size: 12px; line-height: 1; text-align: center; padding: 16px 0; padding-bottom: calc(constant(safe-area-inset-bottom) + 16px); padding-bottom: calc(env(safe-area-inset-bottom) + 16px); background: transparent; }' +
      BOTTOM_NAV_LAYOUT_CSS +
      '\n' +
      VIEWER_FORM_RUNTIME_PAGE_CSS +
      '</style>',
    '</head>',
    '<body class="custom-page-standalone-preview">',
    html,
    buildColumnPaginationRuntimeScript(),
    buildBottomNavRuntimeScript(),
    buildCategoryRuntimeScript({
      videoPresetHtml: presetGroups.video[0]?.html,
      columnPresetHtml: presetGroups.column[0]?.html,
      videoFallbackCode: '',
      columnFallbackCode: '',
      apiHost: resolveApiHost(),
      playerWatchDomain: resolveWatchDomain(),
      watchDomain: resolveWatchDomain(),
      polyvUserId: useUserInfoStore().userInfo?.userId ?? ''
    }),
    buildViewerFormRuntimeScript({
      apiHost: resolveApiHost()
    }),
    buildCarouselRuntimeScript(),
    buildVideoWidgetRuntimeScript(),
    buildPresetRouteRuntimeScript(),
    hasFooter ? buildSharePageFooterMarkup() : '',
    hasFooter ? buildSharePageFooterHtml(resolvedFooter) : '',
    '</body>',
    '</html>'
  ].join('\n');
}
