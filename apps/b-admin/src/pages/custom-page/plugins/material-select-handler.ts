/**
 * 素材选择 → 写入 GrapesJS 画布的业务逻辑。
 *
 * 覆盖五种素材类型 + 两种写入方式：
 * - pdf：多选 → 合并到单个 polyv-pdf 组件的 data-pdf-items
 * - 视频：更新 / 新建 polyv-video（会强制 view.render 以触发播放器注入）
 * - 图片：
 *     - RTE 内联插入（插入到富文本光标处）
 *     - 普通图片 / 分类图标 / 个人头像 / 二维码预设图，样式规则不同
 * - 音频：更新 / 新建 polyv-audio（包装器承接选中，避免原生 controls 抢点击）
 *
 * 由于分支多、宽高推断需要异步预加载图片，整体 cognitive complexity 较高。
 */

import { Toast } from '@polyv/polyv-ui/lib-admin';
import { i18n } from '@/intl/i18n';
import type { MaterialItem, MaterialType } from '@/types/material';
import { addWebpProcessForMobile } from '@/utils/imageUrl';
import { getCoverUrl } from '@/tools/common';
import { materialItemsToPdfCardItems, stringifyPdfItems } from './pdf-items';
import {
  audioInnerDefaults,
  audioWrapperStyle,
  audioStyle,
  isPolyvAudioComponent,
  setPolyvAudioSrc,
  wrapBareAudioComponent
} from './audio';
import { buildVideoInsertionStyle, videoStyle } from './video';
import { insertHtml as insertRteHtml } from './rich-text-editor';
import { scheduleRevealCarouselSlideContainingImage } from './carousel';
import { findClipComponentFromSelection } from './video-widgets';

function resolveAddedComponent(added: unknown): any {
  if (!added) return null;
  return Array.isArray(added) ? added[0] : added;
}

/** 插入或更新素材后选中组件；视频播放器异步注入时再补一次选区。 */
function selectEditorComponent(editor: any, component: any) {
  if (!component || !editor) return;
  editor.select(component);
  requestAnimationFrame(() => {
    if (editor.getSelected?.() !== component) {
      editor.select(component);
    }
  });
}

function findPolyvAudioChild(component: any): any | null {
  if (!component) return null;
  const children = component.components?.();
  if (!children?.length) return null;
  for (let i = 0; i < children.length; i += 1) {
    const child = children.at(i);
    if (child?.get?.('tagName') === 'audio') return child;
  }
  return null;
}

/** 预加载图片并返回原始宽高。 */
export function getImageNaturalSize(
  src: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = src;
  });
}

/** 分类列表行内图标：选素材后不能用通用图的 width:100%，否则会撑满整行。 */
export function componentHasCategoryIconClass(comp: {
  getClasses?: () => string[];
  getAttributes?: () => Record<string, string>;
}): boolean {
  const list = comp.getClasses?.();
  if (Array.isArray(list) && list.includes('cp-category-icon')) {
    return true;
  }
  const cls = comp.getAttributes?.()?.class;
  return typeof cls === 'string' && /\bcp-category-icon\b/.test(cls);
}

type GjsComponentWithParent = {
  getAttributes?: () => Record<string, string>;
  parent?: () => GjsComponentWithParent | null | undefined;
};

/**
 * 个人头部头像：父级带 .cp-profile-avatar，圆角在容器上；换素材时不要按"通栏图"
 * 写死宽高属性，否则会撑破圆形容器。
 */
export function componentIsProfileAvatarImage(comp: {
  is?: (type: string) => boolean;
  parent?: () => GjsComponentWithParent | null | undefined;
}): boolean {
  if (!comp?.is?.('image')) return false;
  let p: GjsComponentWithParent | null | undefined = comp.parent?.();
  while (p) {
    const cls = p.getAttributes?.()?.class;
    if (typeof cls === 'string' && /\bcp-profile-avatar\b/.test(cls)) {
      return true;
    }
    p = p.parent?.();
  }
  return false;
}

/** 二维码预设卡片内的图（`data-cp-qrcode-img`）：换素材时保持固定正方形，不写天然像素宽高、不用通栏 width:100%。 */
export function componentIsQrCodePresetImage(comp: {
  is?: (type: string) => boolean;
  getAttributes?: () => Record<string, string>;
}): boolean {
  if (!comp?.is?.('image')) return false;
  return comp.getAttributes?.()?.['data-cp-qrcode-img'] === '1';
}

/** 底部导航图标：位于 `data-gjs-type="bottom-nav"` 内的图片，换素材后需保持固定尺寸。 */
export function componentIsBottomNavIconImage(comp: {
  is?: (type: string) => boolean;
  parent?: () => GjsComponentWithParent | null | undefined;
}): boolean {
  if (!comp?.is?.('image')) return false;
  let p: GjsComponentWithParent | null | undefined = comp.parent?.();
  while (p) {
    const attrs = p.getAttributes?.() || {};
    if (attrs['data-gjs-type'] === 'bottom-nav') return true;
    p = p.parent?.();
  }
  return false;
}

/** 轮播 slide 内图片：换素材后保持 16:9 容器内 cover 铺满，不写天然像素宽高。 */
export function componentIsCarouselSlideImage(comp: {
  is?: (type: string) => boolean;
  parent?: () => GjsComponentWithParent | null | undefined;
  getEl?: () => HTMLElement | null;
}): boolean {
  if (!comp?.is?.('image')) return false;
  let p: GjsComponentWithParent | null | undefined = comp.parent?.();
  while (p) {
    const attrs = p.getAttributes?.() || {};
    if (attrs['data-cp-carousel'] != null) return true;
    const cls = attrs.class;
    if (typeof cls === 'string' && /\bcp-carousel\b/.test(cls)) return true;
    p = p.parent?.();
  }
  // Grapes 组件树偶发丢 data-attr 时，用画布 DOM 兜底
  const el = typeof comp.getEl === 'function' ? comp.getEl() : null;
  return !!el?.closest?.('[data-cp-carousel], .cp-carousel');
}

function parseAttrSize(v: unknown): number {
  if (v == null) return 0;
  const n = Number(String(v).trim().replace(/px$/i, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

function buildBottomNavIconLockStyles(comp: {
  getAttributes?: () => Record<string, string>;
}): Record<string, string> {
  const attrs = comp.getAttributes?.() || {};
  const size = parseAttrSize(attrs.width) || parseAttrSize(attrs.height) || 22;
  const box = `${size}px`;
  return {
    width: box,
    height: box,
    'min-width': box,
    'min-height': box,
    'max-width': box,
    'max-height': box,
    display: 'block',
    'object-fit': 'contain',
    'flex-shrink': '0'
  };
}

function parsePxLength(v: unknown): number {
  if (v == null) return 0;
  const s = String(v).trim();
  const m = /^(\d+(?:\.\d+)?)px$/i.exec(s);
  if (m) return Math.round(Number(m[1]));
  return 0;
}

/** Grapes 常把预设里的内联 CSS 整段放在 `attributes.style`，`getStyle()` 反而为空。 */
function parseInlineStyleString(styleStr: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof styleStr !== 'string' || !styleStr.trim()) return out;
  for (const part of styleStr.split(';')) {
    const idx = part.indexOf(':');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key && val) out[key] = val;
  }
  return out;
}

function readParsedAttrStyle(comp: {
  getAttributes?: () => Record<string, string>;
}): Record<string, string> {
  return parseInlineStyleString(comp?.getAttributes?.()?.style);
}

/** 从 `attributes.style` 解析出的 margin（与模型 getStyle 同源但键均为小写）。 */
function marginFromParsedInlineStyle(attr: Record<string, string>): string {
  const am = attr.margin?.trim();
  if (am) return am;
  const al = (attr['margin-left'] || '').trim().toLowerCase();
  const ar = (attr['margin-right'] || '').trim().toLowerCase();
  const at = (attr['margin-top'] || '').trim();
  const ab = (attr['margin-bottom'] || '').trim();
  if (al === 'auto' && ar === 'auto') {
    const top = at || '0';
    const bottom = ab || '0';
    if (top === '0' && bottom === '0') return '0 auto';
    return `${top} ${ar} ${bottom} ${al}`.replace(/\s+/g, ' ').trim();
  }
  if (at || ar || ab || al) {
    return `${at || '0'} ${ar || '0'} ${ab || '0'} ${al || '0'}`
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

function readDomStylePx(
  comp: { view?: { el?: HTMLElement } },
  key: 'width' | 'height'
): number {
  try {
    const el = comp?.view?.el;
    if (!el?.style) return 0;
    const raw =
      el.style.getPropertyValue(key) ||
      (el.style as unknown as Record<string, string>)[key];
    return parsePxLength(raw);
  } catch {
    return 0;
  }
}

function readComputedStylePx(
  comp: { view?: { el?: HTMLElement } },
  key: 'width' | 'height'
): number {
  try {
    const el = comp?.view?.el;
    if (!el || !el.ownerDocument?.defaultView) return 0;
    const cs = el.ownerDocument.defaultView.getComputedStyle(el);
    return parsePxLength(cs.getPropertyValue(key));
  } catch {
    return 0;
  }
}

function pickStyleValue(
  st: Record<string, string | number>,
  keys: string[]
): string {
  for (const k of keys) {
    const v = st[k];
    if (v != null && String(v).trim()) return String(v).trim();
  }
  return '';
}

type QrImageMarginComp = {
  getStyle?: () => Record<string, string | number>;
  view?: { el?: HTMLElement };
  parent?: () => unknown;
  getAttributes?: () => Record<string, string>;
};

function readQrImageMarginFromModel(
  st: Record<string, string | number>
): string {
  const fromModel = st.margin != null ? String(st.margin).trim() : '';
  if (fromModel) return fromModel;

  const ml = pickStyleValue(st, ['margin-left', 'marginLeft']);
  const mr = pickStyleValue(st, ['margin-right', 'marginRight']);
  const mt = pickStyleValue(st, ['margin-top', 'marginTop']);
  const mb = pickStyleValue(st, ['margin-bottom', 'marginBottom']);
  if (!ml && !mr && !mt && !mb) return '';

  if (ml.toLowerCase() === 'auto' && mr.toLowerCase() === 'auto') {
    const top = mt || '0';
    const bottom = mb || '0';
    if (top === '0' && bottom === '0') return '0 auto';
    return `${top} ${mr} ${bottom} ${ml}`.replace(/\s+/g, ' ').trim();
  }
  return `${mt || '0'} ${mr || '0'} ${mb || '0'} ${ml || '0'}`
    .replace(/\s+/g, ' ')
    .trim();
}

function readQrImageMarginFromInlineEl(el: HTMLElement | undefined): string {
  try {
    const s = el?.style as CSSStyleDeclaration | undefined;
    if (!s) return '';

    const shorthandProp = s.margin && String(s.margin).trim();
    if (shorthandProp) return shorthandProp;
    const gpv = s.getPropertyValue('margin').trim();
    if (gpv) return gpv;

    const mt = s.getPropertyValue('margin-top').trim();
    const mr = s.getPropertyValue('margin-right').trim();
    const mb = s.getPropertyValue('margin-bottom').trim();
    const ml = s.getPropertyValue('margin-left').trim();
    if (mt || mr || mb || ml) {
      return `${mt || '0'} ${mr || '0'} ${mb || '0'} ${ml || '0'}`
        .replace(/\s+/g, ' ')
        .trim();
    }
    const ct = s.cssText || '';
    const m = /(?:^|;)\s*margin\s*:\s*([^;]+)/i.exec(ct);
    if (m?.[1]) return m[1].trim();
  } catch {
    /* noop */
  }
  return '';
}

/** 样式仅存在于样式表（非 inline）时，从 computed 反推是否等价于 `margin: 0 auto`。 */
function readQrImageMarginZeroAutoFromComputed(
  el: HTMLElement | undefined
): string {
  try {
    if (!el?.ownerDocument?.defaultView) return '';
    const cs = el.ownerDocument.defaultView.getComputedStyle(el);
    const ml = (cs.marginLeft || '').trim();
    const mr = (cs.marginRight || '').trim();
    const mt = (cs.marginTop || '').trim();
    const mb = (cs.marginBottom || '').trim();
    if (ml && mr && ml === mr && ml !== '0px') {
      const top = mt === '0px' ? '0' : mt || '0';
      const bottom = mb === '0px' ? '0' : mb || '0';
      if (top === '0' && bottom === '0') return '0 auto';
    }
  } catch {
    /* noop */
  }
  return '';
}

/** 父链上存在 `text-align: center` 时，块级图常用 `margin: 0 auto` 居中（如 qrcode-10 白底区）。 */
type QrMarginStyleHost = {
  getStyle?: () => Record<string, unknown>;
  getAttributes?: () => Record<string, string>;
  view?: { el?: HTMLElement };
  parent?: () => QrMarginStyleHost | null | undefined;
};

function readQrImageMarginFromParentTextAlign(comp: QrImageMarginComp): string {
  let p: QrMarginStyleHost | null | undefined = (
    comp as unknown as QrMarginStyleHost
  ).parent?.();
  let depth = 0;
  while (p && depth < 8) {
    const pst = p.getStyle?.() || {};
    const ta = String(pst['text-align'] || pst.textAlign || '')
      .trim()
      .toLowerCase();
    if (ta === 'center') return '0 auto';
    try {
      const taDom = p.view?.el?.style
        ?.getPropertyValue('text-align')
        ?.trim()
        .toLowerCase();
      if (taDom === 'center') return '0 auto';
    } catch {
      /* noop */
    }
    const attrStyle = p.getAttributes?.()?.style;
    if (
      typeof attrStyle === 'string' &&
      /text-align\s*:\s*center\b/i.test(attrStyle)
    ) {
      return '0 auto';
    }
    p = p.parent?.();
    depth += 1;
  }
  return '';
}

/**
 * 读取二维码图上的 margin（换图后要写回 #id 规则，读不到则 `margin: 0 auto` 会丢导致块级图靠左）。
 * `getPropertyValue('margin')` 对 `margin: 0 auto` 简写常为空，需读 `style.margin` / 四边 / cssText。
 * GrapesJS 模型里常见 `marginLeft`/`marginRight: auto`（camelCase），父级 `text-align:center` 往往在 `attributes.style` 字符串里。
 */
function readQrImageMargin(comp: QrImageMarginComp): string {
  const fromAttrMargin = marginFromParsedInlineStyle(readParsedAttrStyle(comp));
  if (fromAttrMargin) return fromAttrMargin;

  const fromModel = readQrImageMarginFromModel(comp?.getStyle?.() || {});
  if (fromModel) return fromModel;

  const fromInline = readQrImageMarginFromInlineEl(comp?.view?.el);
  if (fromInline) return fromInline;

  const fromComputed = readQrImageMarginZeroAutoFromComputed(comp?.view?.el);
  if (fromComputed) return fromComputed;

  return readQrImageMarginFromParentTextAlign(comp);
}

/** 从组件当前样式推断正方形边长，生成换图后仍锁定的 CSS（缺省 150px）。 */
function buildQrCodeImageLockStyles(comp: {
  getStyle?: () => Record<string, string | number>;
  getAttributes?: () => Record<string, string>;
  view?: { el?: HTMLElement };
  parent?: () => unknown;
}): Record<string, string> {
  const st = comp?.getStyle?.() || {};
  const attr = readParsedAttrStyle(comp);
  let w = parsePxLength(st.width);
  let h = parsePxLength(st.height);
  if (!w) w = parsePxLength(attr.width);
  if (!h) h = parsePxLength(attr.height);
  if (!w) w = readDomStylePx(comp, 'width');
  if (!h) h = readDomStylePx(comp, 'height');
  if (!w) w = readComputedStylePx(comp, 'width');
  if (!h) h = readComputedStylePx(comp, 'height');
  const n = (w && h ? Math.min(w, h) : w || h) || 150;
  const box = `${n}px`;
  const margin = readQrImageMargin(comp);
  let borderRadius =
    st['border-radius'] != null
      ? String(st['border-radius'])
      : st.borderRadius != null
        ? String(st.borderRadius)
        : '';
  if (!borderRadius && attr['border-radius']) {
    borderRadius = attr['border-radius'];
  }
  if (!borderRadius) {
    try {
      borderRadius =
        comp?.view?.el?.style?.getPropertyValue('border-radius')?.trim() || '';
    } catch {
      /* noop */
    }
  }
  const marginNorm = margin.trim().toLowerCase();
  const isZeroAuto =
    marginNorm === '0 auto' || /^0(px)?\s+auto$/.test(marginNorm);

  const out: Record<string, string> = {
    width: box,
    height: box,
    'min-width': box,
    'min-height': box,
    'max-width': box,
    'max-height': box,
    'aspect-ratio': '1',
    'object-fit': 'contain',
    'flex-shrink': '0',
    display: 'block'
  };
  if (isZeroAuto) {
    out['margin-top'] = '0';
    out['margin-bottom'] = '0';
    out['margin-left'] = 'auto';
    out['margin-right'] = 'auto';
  } else if (margin) {
    out.margin = margin;
  }
  if (borderRadius) out['border-radius'] = borderRadius;
  return out;
}

/** 将 PDF 素材（可多选）写入画布：替换当前 polyv-pdf，或新建一个。 */
export function applyPdfMaterialsToEditor(
  materialsWithUrl: MaterialItem[],
  selectedComponent: any,
  editor: any
) {
  if (!materialsWithUrl.length) return;
  const itemsJson = stringifyPdfItems(
    materialItemsToPdfCardItems(materialsWithUrl)
  );
  const attributes = { 'data-pdf-items': itemsJson };
  if (selectedComponent && selectedComponent.is?.('polyv-pdf')) {
    const parent = selectedComponent.parent();
    const index = parent ? parent.components().indexOf(selectedComponent) : -1;
    selectedComponent.remove();
    const newComps = parent
      ? parent
          .components()
          .add({ type: 'polyv-pdf', attributes }, { at: index })
      : editor.addComponents({ type: 'polyv-pdf', attributes });
    const newComp = Array.isArray(newComps) ? newComps[0] : newComps;
    if (newComp) editor.select(newComp);
  } else {
    editor.addComponents({
      type: 'polyv-pdf',
      attributes
    });
  }
}

type PresetFlowCtx = {
  flow: HTMLElement[];
  vi: number;
};

/**
 * 定位视频在预设中的"文案作用域"：
 * - 单视频预设（如 video-01/02/05 等）：整段 `.custom-page-preset-section` 作为 flow。
 * - 多视频预设（如 video-04 双视频对比）：从视频向上找到只包含当前视频的最小祖先，
 *   避免改到另一支视频的标题。
 */
function getVideoPresetFlowContext(videoComp: any): PresetFlowCtx | null {
  const videoEl = videoComp?.getEl?.() as HTMLElement | null;
  if (!videoEl) return null;
  const wrap = videoEl.classList.contains('polyv-video-wrapper')
    ? videoEl
    : (videoEl.closest('.polyv-video-wrapper') as HTMLElement | null);
  if (!wrap) return null;
  const section = wrap.closest(
    '.custom-page-preset-section'
  ) as HTMLElement | null;
  if (!section) return null;

  const buildCtx = (scope: HTMLElement): PresetFlowCtx | null => {
    const flow = Array.from(
      scope.querySelectorAll('.title-edit, .desc-edit, .polyv-video-wrapper')
    ) as HTMLElement[];
    const vi = flow.indexOf(wrap);
    return vi === -1 ? null : { flow, vi };
  };

  if (section.querySelectorAll('.polyv-video-wrapper').length === 1) {
    return buildCtx(section);
  }

  let cur: HTMLElement | null = wrap.parentElement;
  while (cur && cur !== section) {
    if (cur.querySelectorAll('.polyv-video-wrapper').length === 1) {
      const ctx = buildCtx(cur);
      if (ctx && ctx.flow.length > 1) return ctx;
    }
    cur = cur.parentElement;
  }
  return null;
}

/**
 * 从 flow 中为视频挑选要同步的 title-edit / desc-edit：
 * - 先用严格规则：`.title1` + 其后紧跟的 `.desc1`（保持原有单视频预设行为，避免改到诸如 video-15 的价格 title2 / desc1）。
 * - 严格匹配不到时兜底为"最近的 title-edit / desc-edit"（覆盖 video-04 等多视频预设用 title2/3 的情况）。
 */
function pickPresetTitleAndDesc(
  flow: HTMLElement[],
  vi: number
): { titleEl: HTMLElement | null; descEl: HTMLElement | null } {
  const findTitleIdx = (strictTitle1: boolean, before: boolean): number => {
    const step = before ? -1 : 1;
    const start = before ? vi - 1 : vi + 1;
    const stop = before ? -1 : flow.length;
    for (let i = start; i !== stop; i += step) {
      const el = flow[i];
      if (el.classList.contains('polyv-video-wrapper')) return -1;
      if (!el.classList.contains('title-edit')) continue;
      if (!strictTitle1 || el.classList.contains('title1')) return i;
    }
    return -1;
  };

  const findDescBetween = (
    from: number,
    to: number,
    strictDesc1: boolean
  ): HTMLElement | null => {
    for (let j = from; j < to; j++) {
      const e = flow[j];
      if (e.classList.contains('polyv-video-wrapper')) return null;
      if (e.classList.contains('title-edit')) return null;
      if (!e.classList.contains('desc-edit')) continue;
      if (!strictDesc1 || e.classList.contains('desc1')) return e;
    }
    return null;
  };

  for (const strict of [true, false]) {
    let ti = findTitleIdx(strict, true);
    if (ti >= 0) {
      return {
        titleEl: flow[ti],
        descEl: findDescBetween(ti + 1, vi, strict)
      };
    }
    ti = findTitleIdx(strict, false);
    if (ti >= 0) {
      return {
        titleEl: flow[ti],
        descEl: findDescBetween(ti + 1, flow.length, strict)
      };
    }
  }
  return { titleEl: null, descEl: null };
}

/** 判断素材描述是否像富文本 HTML（避免「a < b」：要求 < 后接标签名）。 */
function materialDescLooksLikeHtml(s: string): boolean {
  return /<\/?[a-z][\w-]*\b/i.test(s);
}

/** 把文本同步到 title-edit/desc-edit：优先改 GrapesJS 组件模型，避免被后续 render 覆盖。 */
function writePresetEditableText(
  editor: any,
  el: HTMLElement | null,
  text: string,
  options?: { html?: boolean }
): void {
  if (!el) return;
  const asHtml = options?.html ?? false;
  const model = editor?.Utils?.getComponentModel?.(el);
  if (model) {
    const walk = (m: any, depth = 0): any | null => {
      if (!m || depth > 5) return null;
      if (m.is?.('text')) return m;
      const ch = m.components?.();
      if (!ch || !ch.length) return null;
      for (let i = 0; i < ch.length; i++) {
        const hit = walk(ch.at(i), depth + 1);
        if (hit) return hit;
      }
      return null;
    };
    const textComp = walk(model);
    if (textComp) {
      if (asHtml) {
        // 与 rich-text-editor syncRteContent 一致：先清空子组件再写入 HTML，避免残留节点
        const opts = { fromDisable: 1 };
        try {
          const comps = textComp.components?.();
          textComp.set('content', '', opts);
          if (comps?.length) {
            comps.reset(undefined, opts);
          }
          textComp.set('content', text, opts);
        } catch {
          textComp.set('content', text);
        }
      } else {
        textComp.set('content', text);
      }
      return;
    }
    if (typeof model.components === 'function') {
      model.components(text);
      return;
    }
  }
  if (asHtml) {
    el.innerHTML = text;
  } else {
    el.textContent = text;
  }
}

/**
 * 选中视频预设里的视频后，把素材的 title / describ 同步到对应 title-edit / desc-edit。
 * 对单视频与多视频预设均有效；picker 失败时不做任何改动。
 */
function syncVideoMaterialToPresetTitleDesc(
  editor: any,
  videoComp: any,
  material: MaterialItem
): void {
  console.log('material', material);
  const ctx = getVideoPresetFlowContext(videoComp);
  if (!ctx) return;

  const { titleEl, descEl } = pickPresetTitleAndDesc(ctx.flow, ctx.vi);
  const titleText = (material.title || material.originalFilename || '').trim();
  const descText = (material.describ || '').trim();

  if (titleEl && titleText) {
    writePresetEditableText(editor, titleEl, titleText);
  }
  if (descEl && (descText || descText === '')) {
    writePresetEditableText(editor, descEl, descText, {
      html: materialDescLooksLikeHtml(descText)
    });
  }
}

export interface MaterialSelectContext {
  /** GrapesJS 编辑器实例读取（setup 中用 ref，这里统一走 getter）。 */
  getEditor(): any;
  /** 当前打开的素材类型（video / image / audio / pdf）。 */
  getSelectorType(): MaterialType;
  /** 弹窗打开时缓存的目标组件，避免弹窗期间 GrapesJS 选区被清空。 */
  getMaterialTargetComponent(): any;
  setMaterialTargetComponent(component: any): void;
  /** 富文本"行内插入图片"模式；结束时会被置为 false。 */
  getRteImageMode(): boolean;
  setRteImageMode(value: boolean): void;
  /**
   * 画布 body 背景图模式：用户从工具栏"背景图"入口打开素材库时置为 true。
   * 命中后不会走"写 <img> 组件"链路，而是调用 `setCanvasBackgroundImage` 直接把
   * 图片 URL 写到画布 body 的 `background-image` 样式里。
   */
  getBodyBgImageMode?(): boolean;
  setBodyBgImageMode?(value: boolean): void;
  setCanvasBackgroundImage?(url: string): void;
  /** 视频等写入后，画布 DOM 会被重建，需重新挂悬浮条。 */
  scheduleBindRouteHoverEntry(): void;
}

/**
 * 创建 `handleMaterialSelect` 函数。
 *
 * 仓库保留 eslint-disable sonarjs/cognitive-complexity 的原因是：多类型分支拆散
 * 反而会让 GrapesJS 的交互链路更碎片化，这里集中维护更清晰。
 */
export function createHandleMaterialSelect(ctx: MaterialSelectContext) {
  /* eslint-disable sonarjs/cognitive-complexity */
  return async function handleMaterialSelect(
    material: MaterialItem | MaterialItem[]
  ) {
    const editor = ctx.getEditor();
    if (!editor) return;

    const type = ctx.getSelectorType();

    if (type === 'pdf') {
      const list = Array.isArray(material) ? material : [material];
      const withUrl = list.filter((m) => m.fileUrl);
      if (!withUrl.length) return;
      const selectedPdfTarget =
        ctx.getMaterialTargetComponent() || editor.getSelected();
      ctx.setMaterialTargetComponent(null);
      applyPdfMaterialsToEditor(withUrl, selectedPdfTarget, editor);
      return;
    }

    if (Array.isArray(material)) {
      return;
    }

    const m = material;

    // 富文本内联插入图片：插到光标处
    if (ctx.getRteImageMode() && type === 'image') {
      if (m.fileUrl) {
        const url = addWebpProcessForMobile(m.fileUrl);
        const alt = m.title || m.originalFilename || '';
        insertRteHtml(
          `<img src="${url}" alt="${alt}" style="max-width: 100%; height: auto;" />`
        );
      }
      ctx.setRteImageMode(false);
      return;
    }

    // 画布 body 背景图：直接把 URL 写到画布 body 的 background-image，
    // 不走"写入/替换 <img> 组件"链路。ctx 里任一 getter/setter 缺失时自动退回。
    if (
      type === 'image' &&
      m.fileUrl &&
      ctx.getBodyBgImageMode?.() &&
      ctx.setCanvasBackgroundImage
    ) {
      const url = addWebpProcessForMobile(m.fileUrl);
      ctx.setCanvasBackgroundImage(url);
      ctx.setBodyBgImageMode?.(false);
      return;
    }

    // 优先使用打开弹窗时记录的目标组件，避免选区在弹窗期间被清空
    const selectedComponent =
      ctx.getMaterialTargetComponent() || editor.getSelected();
    ctx.setMaterialTargetComponent(null);

    if (type === 'video') {
      const vid = m.videoPoolId || m.materialId;
      if (!vid) {
        Toast.error(i18n.t('custom_page_editor.toast_invalid_video_id'));
        return;
      }

      const clipComp = findClipComponentFromSelection(selectedComponent);
      if (clipComp) {
        const firstImage = (m as MaterialItem & { firstImage?: string })
          .firstImage;
        const cover = firstImage ? getCoverUrl(firstImage) : '';
        clipComp.addAttributes({
          'data-vid': vid,
          'data-resolution': m.resolution || '1080x1920',
          ...(cover ? { 'data-cover': cover } : {})
        });
        // 更新封面 img，并去掉空态标记
        let coverImg: any = null;
        clipComp.components?.().forEach((child: any) => {
          if (
            child?.is?.('image') ||
            String(child.get?.('tagName') || '').toLowerCase() === 'img'
          ) {
            coverImg = child;
          }
        });
        if (coverImg && cover) {
          coverImg.set('src', cover);
          coverImg.addAttributes?.({ src: cover });
          coverImg.removeAttributes?.('data-cp-vw-empty');
        } else if (cover) {
          const el =
            typeof clipComp.getEl === 'function' ? clipComp.getEl() : null;
          const img = el?.querySelector?.(
            '.cp-vw__cover'
          ) as HTMLImageElement | null;
          if (img) {
            img.src = cover;
            img.setAttribute('src', cover);
            img.removeAttribute('data-cp-vw-empty');
          }
        }
        selectEditorComponent(editor, clipComp);
        ctx.scheduleBindRouteHoverEntry();
        return;
      }

      const attributes = {
        'data-vid': vid,
        'data-resolution': m.resolution,
        'data-cp-display-ratio': '16:9'
      };
      const insertionStyle = buildVideoInsertionStyle(m.resolution);
      if (selectedComponent && selectedComponent.is?.('polyv-video')) {
        selectedComponent.addAttributes(attributes);
        // 预设中的视频占位符多数是 width:100%。替换为竖屏视频时必须同步
        // 收紧容器宽度，否则 9:16 播放器会按整栏宽度展开并把后续版式挤出画布。
        selectedComponent.addStyle(insertionStyle);
        // GrapesJS 修改 attributes 不会自动重新运行 script，手动触发 view.render
        selectedComponent.view.render();
        // 视频落位在预设组件内时，把视频的标题/描述同步到 title-edit / desc-edit
        syncVideoMaterialToPresetTitleDesc(editor, selectedComponent, m);
        selectEditorComponent(editor, selectedComponent);
      } else {
        const added = editor.addComponents({
          type: 'polyv-video',
          attributes,
          style: insertionStyle
        });
        const videoComponent = resolveAddedComponent(added);
        // GrapesJS 新增组件时不会稳定地自动执行 model.script；显式渲染一次，
        // 确保 data-vid 已写入后立即注入播放器与 16:9/9:16 外框。
        videoComponent?.view?.render?.();
        selectEditorComponent(editor, videoComponent);
      }
      // 视频 view.render / 播放器注入会改动画布 DOM，重新挂路由悬浮条
      ctx.scheduleBindRouteHoverEntry();
      return;
    }

    if (type === 'image') {
      if (!m.fileUrl) return;
      m.fileUrl = addWebpProcessForMobile(m.fileUrl);
      const alt = m.title || m.originalFilename || '';
      const imgAttrs: Record<string, string> = { src: m.fileUrl, alt };

      const isCategoryIcon =
        selectedComponent?.is?.('image') &&
        componentHasCategoryIconClass(selectedComponent);

      const isProfileAvatar =
        selectedComponent?.is?.('image') &&
        componentIsProfileAvatarImage(selectedComponent);

      const isQrCodePresetImage =
        selectedComponent?.is?.('image') &&
        componentIsQrCodePresetImage(selectedComponent);

      const isBottomNavIcon =
        selectedComponent?.is?.('image') &&
        componentIsBottomNavIconImage(selectedComponent);

      const isCarouselSlideImage =
        selectedComponent?.is?.('image') &&
        componentIsCarouselSlideImage(selectedComponent);

      // 分类行图标 / 个人头像 / 二维码预设 / 轮播：不要写入原始像素宽高，
      // 否则与 flex / 圆形容器 / 16:9 容器叠加会异常放大或撑破布局
      if (
        !isCategoryIcon &&
        !isProfileAvatar &&
        !isQrCodePresetImage &&
        !isBottomNavIcon &&
        !isCarouselSlideImage
      ) {
        try {
          const { width, height } = await getImageNaturalSize(m.fileUrl);
          imgAttrs.width = String(width);
          imgAttrs.height = String(height);
        } catch {
          // 获取失败时不设置宽高属性，降级为原来的行为
        }
      }

      const imageBaseStyle = isCategoryIcon
        ? {
            width: '48px',
            'max-width': '48px',
            height: 'auto',
            display: 'block',
            'object-fit': 'cover',
            'border-radius': '12px',
            'margin-right': '12px',
            'flex-shrink': '0'
          }
        : isProfileAvatar
          ? {
              position: 'absolute',
              left: '0',
              top: '0',
              width: '100%',
              height: '100%',
              display: 'block',
              'object-fit': 'cover',
              'object-position': 'center',
              'max-width': 'none',
              margin: '0',
              'border-radius': '0'
            }
          : isQrCodePresetImage
            ? buildQrCodeImageLockStyles(selectedComponent)
            : isBottomNavIcon
              ? buildBottomNavIconLockStyles(selectedComponent)
              : isCarouselSlideImage
                ? {
                    width: '100%',
                    height: '100%',
                    display: 'block',
                    'object-fit': 'cover'
                  }
                : { width: '100%', height: 'auto' };

      if (isQrCodePresetImage) {
        imgAttrs['data-cp-qrcode-img'] = '1';
      }
      if (isBottomNavIcon && selectedComponent?.is?.('image')) {
        const locked = buildBottomNavIconLockStyles(selectedComponent);
        const fixedSize =
          parseAttrSize(locked.width) || parseAttrSize(locked.height) || 22;
        imgAttrs.width = String(fixedSize);
        imgAttrs.height = String(fixedSize);
      }

      if (selectedComponent && selectedComponent.is('image')) {
        selectedComponent.set('src', m.fileUrl);
        if (
          isCategoryIcon ||
          isProfileAvatar ||
          isQrCodePresetImage ||
          isBottomNavIcon ||
          isCarouselSlideImage
        ) {
          selectedComponent.removeAttributes?.(['width', 'height']);
        }
        selectedComponent.addAttributes(imgAttrs);
        // 使用 Css.setRule 在基础层级（无媒体查询）设置样式，
        // 避免被当前设备的 widthMedia 包裹进 @media 导致其他尺寸下样式失效
        editor.Css.setRule(`#${selectedComponent.getId()}`, imageBaseStyle);
        // 二维码：margin 仅靠 #id 规则在部分 Grapes 同步路径下仍会丢；写回组件样式保证居中（如 qrcode-10）
        if (isQrCodePresetImage) {
          const m = readQrImageMargin(selectedComponent).trim();
          const mn = m.toLowerCase();
          if (mn === '0 auto' || /^0(px)?\s+auto$/.test(mn)) {
            selectedComponent.addStyle({
              'margin-top': '0',
              'margin-bottom': '0',
              'margin-left': 'auto',
              'margin-right': 'auto'
            });
          } else if (m) {
            selectedComponent.addStyle({ margin: m });
          }
        }
        // 轮播选图后展示该 slide（+ 新增时即为最后一张）
        if (isCarouselSlideImage) {
          scheduleRevealCarouselSlideContainingImage(selectedComponent);
        }
      } else {
        const addedComps = editor.addComponents({
          type: 'image',
          attributes: imgAttrs
          // 不在此传 style，避免样式被设备媒体查询包裹
        });
        const comp = Array.isArray(addedComps) ? addedComps[0] : addedComps;
        editor.Css.setRule(`#${comp.getId()}`, imageBaseStyle);
      }
      return;
    }

    if (type === 'audio') {
      if (!m.fileUrl) return;
      const innerAudioStyle = { width: '100%', display: 'block' };

      if (selectedComponent?.is?.('polyv-audio')) {
        const audioChild = findPolyvAudioChild(selectedComponent);
        if (audioChild) {
          audioChild.addAttributes({ src: m.fileUrl });
          audioChild.addStyle(innerAudioStyle);
        }
        selectEditorComponent(editor, selectedComponent);
      } else if (selectedComponent?.get('tagName') === 'audio') {
        selectedComponent.addAttributes({ src: m.fileUrl });
        selectedComponent.addStyle(audioWrapperStyle);
        selectEditorComponent(editor, selectedComponent);
      } else {
        const added = editor.addComponents({
          type: 'polyv-audio',
          style: audioWrapperStyle,
          components: [
            {
              ...audioInnerDefaults,
              attributes: { controls: true, src: m.fileUrl }
            }
          ]
        });
        selectEditorComponent(editor, resolveAddedComponent(added));
      }
      return;
    }
  };
  /* eslint-enable sonarjs/cognitive-complexity */
}
