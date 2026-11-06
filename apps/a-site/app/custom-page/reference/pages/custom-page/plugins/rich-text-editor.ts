/**
 * Rich Text Editor Plugin for GrapesJS
 *
 * Provides a custom RTE that works across the iframe canvas boundary.
 * The toolbar lives in the parent document (Vue component), while
 * text editing happens inside the iframe via contenteditable.
 *
 * Key concepts:
 * - `rteState`: Reactive state shared between this plugin and the Vue component
 * - `createCustomRte()`: Returns the customRte config for editor.setCustomRte()
 * - `richTextEditorPlugin()`: GrapesJS plugin for canvas setup + default component
 * - Utility functions: `execCommand`, `insertHtml`, `saveSelection`, etc.
 *
 * Cross-iframe bridge:
 * The toolbar buttons call `el.ownerDocument.execCommand()` to execute formatting
 * commands on the iframe's document. This is the same approach GrapesJS uses internally.
 */

import { reactive } from 'vue';
import { resolveApiHost } from '@/utils/vod-private-runtime';
import { applySharePageFooterToCanvas } from '../tools/share-page-footer';
import { canvasAudioSelectCss } from './audio';
import { canvasBodyBackgroundLayerCss } from '../tools/canvas-body-background';
import { BOTTOM_NAV_LAYOUT_CSS } from '../tools/bottom-nav-layout-css';
import { isTextComponentEmpty } from '../tools/is-text-component-empty';
import {
  VIEWER_FORM_CANVAS_CSS,
  buildViewerFormRuntimeScript
} from './viewer-form';
import { VIDEO_WIDGET_CSS } from './video-widgets';
import {
  buildSharePageFooterHtml,
  DEFAULT_SHARE_PAGE_FOOTER,
  type SharePageFooterView
} from '@/utils/share-page-footer';

let canvasSharePageFooter: SharePageFooterView = {
  ...DEFAULT_SHARE_PAGE_FOOTER
};

export function setCanvasSharePageFooter(footer: SharePageFooterView) {
  canvasSharePageFooter = footer;
}

// ============================================================
// Reactive State (shared with Vue component for toolbar binding)
// ============================================================

export const rteState = reactive({
  /** Whether the RTE is currently active (controls toolbar visibility) */
  active: false,
  /** The contenteditable element inside the iframe */
  el: null as HTMLElement | null,
  /** The iframe's document (used for execCommand) */
  doc: null as Document | null,
  /**
   * Text color shown on the parent toolbar; used to re-apply foreColor at a
   * collapsed caret so newly typed characters match the toolbar (execCommand
   * typing style is often lost after focus moves, e.g. color picker).
   */
  toolbarForeColor: '#000000',
  /** Toolbar button active states (updated on selectionchange) */
  isBold: false,
  isItalic: false,
  isUnderline: false,
  isStrikethrough: false,
  isOrderedList: false,
  isUnorderedList: false
});

// Internal: saved selection range for restoring after toolbar interactions
let _savedRange: Range | null = null;

/** When true, customRte.disable skips teardown so modal UIs can keep the iframe editable. */
let _rteExternalModalOpen = false;

/** Clone of the text range for LLM replace (iframe coordinates); cleared after apply or cancel. */
let _llmReplaceRange: Range | null = null;

export function setRteExternalModalOpen(open: boolean) {
  _rteExternalModalOpen = open;
}

/**
 * Saves current selection for later plain-text replacement via {@link applyRteLlmPlainText}.
 * @returns Selected plain text; if the caret is collapsed (no drag selection), uses the whole
 *   RTE contenteditable text and captures a range over its contents so 原文 matches the block.
 */
export function captureRteTextForLlmEdit(): string {
  _llmReplaceRange = null;
  if (!rteState.doc || !rteState.el) return '';
  saveSelection();
  const sel = rteState.doc.getSelection();
  if (!sel || sel.rangeCount === 0) return '';
  try {
    const liveRange = sel.getRangeAt(0);
    if (!rteState.el.contains(liveRange.commonAncestorContainer)) {
      return '';
    }
    const selectedSlice = sel.toString();
    if (selectedSlice.length > 0) {
      _llmReplaceRange = liveRange.cloneRange();
      return selectedSlice;
    }
    // 仅有插入光标时 toString() 为空：用当前文本组件内全部可见文案作为「原文」
    const raw = rteState.el.innerText.replace(/\r\n/g, '\n');
    const full = raw.trim();
    if (!full) {
      return '';
    }
    const blockRange = rteState.doc.createRange();
    blockRange.selectNodeContents(rteState.el);
    _llmReplaceRange = blockRange.cloneRange();
    return full;
  } catch {
    return '';
  }
}

export function clearRteLlmEditCapture() {
  _llmReplaceRange = null;
}

/**
 * Replaces the captured selection with plain text (LLM output). Call after {@link captureRteTextForLlmEdit}.
 */
export function applyRteLlmPlainText(text: string): boolean {
  if (!rteState.doc || !rteState.el || !_llmReplaceRange) {
    _llmReplaceRange = null;
    return false;
  }
  try {
    rteState.el.focus();
    const r = _llmReplaceRange.cloneRange();
    r.deleteContents();
    const tn = rteState.doc.createTextNode(text);
    r.insertNode(tn);
    r.setStartAfter(tn);
    r.collapse(true);
    const sel = rteState.doc.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(r);
    }
    _llmReplaceRange = null;
    saveSelection();
    updateToolbarState();
    return true;
  } catch {
    _llmReplaceRange = null;
    return false;
  }
}

/**
 * Replaces the captured selection with HTML (e.g. Markdown rendered to HTML).
 * Call after {@link captureRteTextForLlmEdit}.
 */
export function applyRteLlmHtml(html: string): boolean {
  if (!rteState.doc || !rteState.el || !_llmReplaceRange) {
    _llmReplaceRange = null;
    return false;
  }
  try {
    rteState.el.focus();
    const r = _llmReplaceRange.cloneRange();
    r.deleteContents();
    const wrapper = rteState.doc.createElement('div');
    wrapper.innerHTML = html;
    const frag = rteState.doc.createDocumentFragment();
    let last: ChildNode | null = null;
    while (wrapper.firstChild) {
      const n = wrapper.firstChild;
      last = n;
      frag.appendChild(n);
    }
    if (!last) {
      _llmReplaceRange = null;
      saveSelection();
      updateToolbarState();
      return true;
    }
    r.insertNode(frag);
    r.setStartAfter(last);
    r.collapse(true);
    const sel = rteState.doc.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(r);
    }
    _llmReplaceRange = null;
    saveSelection();
    updateToolbarState();
    return true;
  } catch {
    _llmReplaceRange = null;
    return false;
  }
}

// ============================================================
// Selection Management
// ============================================================

/**
 * Save the current selection in the iframe document.
 * Called automatically on selectionchange, and manually before
 * toolbar interactions that might steal focus (color picker, select).
 */
export function saveSelection() {
  if (!rteState.doc) return;
  const sel = rteState.doc.getSelection();
  if (sel && sel.rangeCount > 0) {
    _savedRange = sel.getRangeAt(0).cloneRange();
  }
}

/**
 * Restore the previously saved selection and focus the element.
 * Called before executing commands to ensure they target the correct text.
 */
export function restoreSelection() {
  if (!rteState.doc || !_savedRange || !rteState.el) return;
  rteState.el.focus();
  const sel = rteState.doc.getSelection();
  if (sel) {
    sel.removeAllRanges();
    sel.addRange(_savedRange);
  }
}

// ============================================================
// Toolbar State Update
// ============================================================

function updateToolbarState() {
  if (!rteState.doc) return;
  try {
    rteState.isBold = rteState.doc.queryCommandState('bold');
    rteState.isItalic = rteState.doc.queryCommandState('italic');
    rteState.isUnderline = rteState.doc.queryCommandState('underline');
    rteState.isStrikethrough = rteState.doc.queryCommandState('strikeThrough');
    rteState.isOrderedList =
      rteState.doc.queryCommandState('insertOrderedList');
    rteState.isUnorderedList = rteState.doc.queryCommandState(
      'insertUnorderedList'
    );
  } catch {
    // queryCommandState can throw in some edge cases; ignore
  }
}

// ============================================================
// Command Execution (cross-iframe bridge)
// ============================================================

/**
 * Execute a formatting command on the iframe document.
 * Automatically restores selection and updates toolbar state.
 */
export function execCommand(command: string, value?: string) {
  if (!rteState.doc || !rteState.el) return;
  restoreSelection();
  rteState.doc.execCommand(command, false, value ?? '');
  updateToolbarState();
  saveSelection();
}

/**
 * Insert raw HTML at the current cursor position in the iframe.
 */
export function insertHtml(html: string) {
  if (!rteState.doc || !rteState.el) return;
  restoreSelection();
  rteState.doc.execCommand('insertHTML', false, html);
  updateToolbarState();
  saveSelection();
}

// ============================================================
// Toolbar Interaction Guard
// ============================================================

/**
 * When the user clicks a toolbar button, GrapesJS detects a mousedown
 * outside the canvas iframe and tries to deselect the component,
 * which calls customRte.disable(). This flag prevents that deselection
 * so the toolbar stays active during interactions.
 */
let _toolbarInteracting = false;
let _toolbarInteractingTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Call on toolbar mousedown to protect the RTE from being disabled.
 * Automatically resets after a short delay.
 * @param durationMs Use a longer value for UI that may stay open (e.g. native color picker).
 */
export function startToolbarInteraction(durationMs = 300) {
  _toolbarInteracting = true;
  // Clear any pending reset
  if (_toolbarInteractingTimer) {
    clearTimeout(_toolbarInteractingTimer);
  }
  // Auto-reset after a safe delay (covers mousedown → click cycle)
  _toolbarInteractingTimer = setTimeout(() => {
    _toolbarInteracting = false;
    _toolbarInteractingTimer = null;
  }, durationMs);
}

/** Clears the toolbar guard immediately (e.g. after a color is applied so caret seeding is not blocked for seconds). */
export function endToolbarInteraction() {
  if (_toolbarInteractingTimer) {
    clearTimeout(_toolbarInteractingTimer);
    _toolbarInteractingTimer = null;
  }
  _toolbarInteracting = false;
}

/** Prevents selectionchange feedback loops while seeding foreColor at caret */
let _seedingToolbarForeColor = false;

/**
 * Keep parent toolbar text color in sync so the iframe can re-apply foreColor
 * at a collapsed caret (see seedRteToolbarForeColorAtCaretIfCollapsed).
 */
export function setRteToolbarForeColor(color: string) {
  rteState.toolbarForeColor = color?.trim() || '#000000';
}

function seedRteToolbarForeColorAtCaretIfCollapsed() {
  if (
    _seedingToolbarForeColor ||
    _toolbarInteracting ||
    !rteState.doc ||
    !rteState.el
  ) {
    return;
  }
  const sel = rteState.doc.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  let range: Range;
  try {
    range = sel.getRangeAt(0);
  } catch {
    return;
  }
  if (!range.collapsed) return;
  if (!rteState.el.contains(range.commonAncestorContainer)) return;

  _seedingToolbarForeColor = true;
  try {
    rteState.doc.execCommand('foreColor', false, rteState.toolbarForeColor);
  } catch {
    // execCommand may throw in rare cases
  } finally {
    _seedingToolbarForeColor = false;
  }
  saveSelection();
}

/** Re-apply toolbar text color at a collapsed caret (safe to call after picking a color). */
export function applyRteToolbarForeColorAtCaretIfCollapsed() {
  seedRteToolbarForeColorAtCaretIfCollapsed();
}

// ============================================================
// Custom RTE Configuration for GrapesJS
// ============================================================

/**
 * Create the customRte config object for editor.setCustomRte().
 * This bridges the GrapesJS RTE system with our external toolbar.
 *
 * When a text component is activated:
 * - GrapesJS calls enable(el) with the contenteditable element from the iframe
 * - We save the element reference and make the toolbar visible
 *
 * When a text component is deactivated:
 * - GrapesJS calls disable(el)
 * - We hide the toolbar and clean up
 */
// Reference to the GrapesJS editor instance (set by createCustomRte)
let _editorInstance: any = null;

/**
 * Sync the live DOM content (from contenteditable) back to the
 * GrapesJS component model. Must be called before editor.getHtml()
 * or editor.getProjectData() to ensure the serialised output
 * reflects the user's edits.
 *
 * Walks ALL text components and reads their current innerHTML
 * from the iframe DOM, then writes it to the model via
 * model.set('content', html) — matching GrapesJS's internal
 * syncContent() logic for customRte (grapes.mjs ~35774).
 *
 * This is done synchronously because GrapesJS's built-in
 * disableEditing() flow is async and may not complete before
 * getHtml()/getProjectData() runs in the same event-loop tick.
 */
export function syncRteContent(editorInstance?: any) {
  const ed = editorInstance || _editorInstance;
  if (!ed) return;

  const wrapper = ed.getWrapper();
  if (!wrapper) return;

  // Collect all text components first (avoid mutating while iterating)
  const textComps: any[] = [];
  const collectWalk = (parent: any) => {
    const children = parent.components();
    if (!children || !children.length) return;
    for (let i = 0; i < children.length; i++) {
      const comp = children.at(i);
      if (!comp) continue;
      if (comp.is('text')) {
        textComps.push(comp);
      } else if (comp.components && comp.components().length) {
        collectWalk(comp);
      }
    }
  };
  collectWalk(wrapper);

  // Now sync each text component from its live DOM element
  for (const comp of textComps) {
    try {
      const el = comp.getEl();
      if (!el) continue;
      const content = el.innerHTML;
      const comps = comp.components();
      const opts = { fromDisable: 1 };
      comp.set('content', '', opts);
      if (comps && comps.length) {
        comps.reset(undefined, opts);
      }
      comp.set('content', content, opts);
    } catch {
      // Component might be in a transitional state; skip it
    }
  }
}

export function createCustomRte(editorInstance: any) {
  _editorInstance = editorInstance;
  let selChangeHandler: (() => void) | null = null;
  let rteFocusInHandler: (() => void) | null = null;

  return {
    enable(el: HTMLElement, rte: any) {
      rteState.el = el;
      rteState.doc = el.ownerDocument;
      rteState.active = true;

      el.contentEditable = 'true';
      el.focus();

      // Track selection changes for toolbar state and selection saving
      selChangeHandler = () => {
        saveSelection();
        updateToolbarState();
        seedRteToolbarForeColorAtCaretIfCollapsed();
      };
      rteState.doc?.addEventListener('selectionchange', selChangeHandler);

      rteFocusInHandler = () => {
        seedRteToolbarForeColorAtCaretIfCollapsed();
      };
      el.addEventListener('focusin', rteFocusInHandler);

      updateToolbarState();

      return rte;
    },

    disable(el: HTMLElement, _rte: any) {
      // Guard: if the user is clicking the toolbar, don't actually disable
      if (_toolbarInteracting || _rteExternalModalOpen) {
        // Keep the element editable so the RTE stays active
        el.contentEditable = 'true';
        return;
      }

      if (rteFocusInHandler) {
        el.removeEventListener('focusin', rteFocusInHandler);
        rteFocusInHandler = null;
      }

      if (selChangeHandler && rteState.doc) {
        rteState.doc.removeEventListener('selectionchange', selChangeHandler);
        selChangeHandler = null;
      }

      el.contentEditable = 'false';
      rteState.active = false;
      rteState.el = null;
      rteState.doc = null;
      _savedRange = null;
    },

    getContent(el: HTMLElement) {
      return el.innerHTML;
    }
  };
}

// ============================================================
// Canvas Styles (injected into GrapesJS iframe)
// ============================================================

/**
 * CSS styles injected into the GrapesJS canvas iframe
 * to ensure rich text content renders correctly during editing.
 * Mirrors the styles from src/assets/style/rich-text.scss.
 */
export const richTextCanvasStyles =
  `
/* Base typography */
body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC',
    'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial,
    sans-serif;
  color: var(--cp-theme-text-strong, #1e3a5f);
}

p { margin: 8px 0; line-height: 1.6; }

ol { padding-left: 20px; margin: 12px 0; }
ol li { list-style-type: decimal; margin: 6px 0; line-height: 1.6; padding-left: 4px; }
ul { padding-left: 20px; margin: 12px 0; }
ul li { list-style-type: disc; margin: 6px 0; line-height: 1.6; padding-left: 4px; }
ul ul li { list-style-type: circle; }
ul ul ul li { list-style-type: square; }
ol ol li { list-style-type: lower-alpha; }
ol ol ol li { list-style-type: lower-roman; }

h1 { font-size: 2em; }
h2 { font-size: 1.5em; }
h3 { font-size: 1.17em; }
h4 { font-size: 1em; }
h5 { font-size: 0.83em; }
h6 { font-size: 0.67em; }
h1, h2, h3, h4, h5, h6 { margin: 16px 0 8px; font-weight: 500; line-height: 1.4; }

strong, b { font-weight: 600; }
em, i { font-style: italic; }
del, s { text-decoration: line-through; color: #999; }
u { text-decoration: underline; }
mark { background-color: #fff3cd; padding: 1px 2px; border-radius: 2px; }

a { color: #4864f8; text-decoration: none; }
a:hover { text-decoration: underline; }

img { max-width: 100%; height: auto; border-radius: 4px; margin: 8px 0; }

/* 预设导航内的图标仍用正文 img 规则时，上下 margin 会让宫格/列表里 flex 行视觉上「图标不居中」 */
.custom-page-preset-section .nav-list img {
  margin-top: 0 !important;
  margin-bottom: 0 !important;
}

/* 轮播图（图片预设 data-cp-carousel） */
.cp-carousel {
  position: relative;
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.cp-carousel__viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--cp-theme-radius-lg, 12px);
  background: var(--cp-theme-surface, #f5f5f5);
}
.cp-carousel__track {
  display: flex;
  width: 100%;
  height: 100%;
  transition: transform 0.35s ease;
  will-change: transform;
}
.cp-carousel__slide {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  margin: 0 !important;
}
.cp-carousel__slide .link-img-box {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
.cp-carousel__slide img {
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  margin: 0 !important;
  display: block;
  object-fit: cover;
  border-radius: 0 !important;
}
.cp-carousel__dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 10px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  z-index: 2;
  pointer-events: none;
}
.cp-carousel__dot {
  pointer-events: auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  display: inline-block;
  flex-shrink: 0;
}
.cp-carousel__dot.is-active {
  background: #fff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.18);
  transform: scale(1.15);
}
/* 发布页隐藏编辑器悬浮条（若误写入 HTML） */
.cp-carousel-toolbar {
  display: none !important;
}

` +
  VIDEO_WIDGET_CSS +
  `
/* 个人头像：正文 img 的 margin: 8px 0 会在圆形容器内形成上下留白 */
.cp-profile-avatar img {
  margin: 0 !important;
  border-radius: 0;
}

/* 分类列表行内图标：避免被上方通用 img 规则 + 素材替换后的 width:100% 撑满整行 */
img.cp-category-icon {
  width: 48px;
  max-width: 48px;
  height: auto;
  margin: 0 12px 0 0;
  object-fit: cover;
  border-radius: 12px;
  display: block;
  flex-shrink: 0;
  box-sizing: border-box;
}

table { width: 100%; border-collapse: collapse; margin: 16px 0; }
table th, table td { border: 1px solid #e1e5e9; padding: 8px 12px; text-align: left; }
table th { background-color: #f8f9fa; font-weight: 500; }

hr { border: none; border-top: 1px solid #e1e5e9; margin: 20px 0; }

blockquote {
  border-left: 4px solid #e1e5e9;
  padding-left: 16px;
  margin: 16px 0;
  color: #6c757d;
  font-style: italic;
}

code {
  background-color: #f5f5f5;
  padding: 2px 4px;
  border-radius: 3px;
  font-family: 'Courier New', monospace;
  font-size: 13px;
}
pre {
  background-color: #f8f9fa;
  padding: 12px;
  border-radius: 4px;
  overflow-x: auto;
  margin: 12px 0;
}
pre code { background: none; padding: 0; }

/* Hide GrapesJS selection/hover outlines on canvas components */
[data-gjs-type].gjs-dashed,
.gjs-dashed [data-gjs-type],
[data-gjs-type].gjs-hover,
.gjs-hover [data-gjs-type] {
  outline: none !important;
  outline-offset: 0 !important;
}

[data-gjs-type].gjs-selected,
.gjs-selected [data-gjs-type] {
  /* outline: none !important; */
  outline-offset: 2px !important;
}

[data-gjs-type="wrapper"].gjs-selected,
.gjs-selected [data-gjs-type="wrapper"],
[data-gjs-type="text"].gjs-selected,
.gjs-selected [data-gjs-type="text"] {
  outline: none !important;
  outline-offset: 0 !important;
}

.custom-page-preset-section {
  margin: 0 0 24px;
}

/* 预设标题/简介：无空格长串、富文本在 flex 子项内须能收缩并换行，避免横向撑破 */
.custom-page-preset-section .title-edit,
.custom-page-preset-section .desc-edit {
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  word-wrap: break-word;
  word-break: break-word;
}

/*
 * Grid 宫格：单元格被 align-items: stretch 拉高时，.nav-list 有高度但内层单行 flex
 * 只有内容高度，align-items:center 会在「内容块」里居中，视觉上贴顶。
 * 让内容 section 撑满 .nav-list，图标+标题再在行内垂直居中。
 * - :only-child：侧栏预览等静态 HTML（无悬浮条 DOM）。
 * - :has(> .cp-route-actions)：画布内注入了路由操作条，section 不再是唯一子元素，但操作条为 absolute 不参与占位。
 * - .cp-preset-nav-grid：getHtml() 常把 grid 从内联挪到 getCss()，[style*='grid-template-columns'] 在独立预览页会失效。
 */
/* 预设 .nav-list 常带内联 display:block，须 !important 才能在画布/宫格里改为纵向 flex */
/* 无 stack 且仅一个 section 的格子 */
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list:not(.cp-preset-nav-stack):has(> section:only-child),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list:not(.cp-preset-nav-stack):has(> section:only-child) {
  display: flex !important;
  flex-direction: column !important;
  min-height: 100%;
  box-sizing: border-box;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list:not(.cp-preset-nav-stack):has(> section:only-child)
  > section,
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list:not(.cp-preset-nav-stack):has(> section:only-child)
  > section {
  flex: 1 1 auto !important;
  /* 勿用 min-height:0：导出预览时内联 min-height 常被挪走，0 会让宫格行高被压扁 */
  min-height: min-content;
  box-sizing: border-box;
}
/* cp-preset-nav-stack：不依赖 section:only-child（导出 DOM 或画布带路由条时仍命中） */
/* 宫格内 stack 格子：统一勿 stretch 进过矮行；小图标预设内联 min-height:0/height:100% 会压扁裁切标题 */
.custom-page-preset-section.cp-preset-nav-grid > .nav-list.cp-preset-nav-stack,
.custom-page-preset-section[style*='grid-template-columns'] > .nav-list.cp-preset-nav-stack {
  display: flex !important;
  flex-direction: column !important;
  align-self: start !important;
  min-height: min-content !important;
  height: auto !important;
  box-sizing: border-box;
}
/* 小图标宫格：内层 section 用 !important 压过预设内联 min-height:0，避免导出预览文字只露一条 */
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card)
  > section:first-of-type,
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card)
  > section:first-of-type {
  flex: 1 1 auto !important;
  min-height: min-content !important;
  height: auto !important;
  box-sizing: border-box;
}
/* 大图+标题卡：勿让内层 flex:1 撑满整格，否则标题下会出现大块空白 */
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card
  > section:first-of-type,
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card
  > section:first-of-type {
  flex: 0 0 auto !important;
  align-self: stretch !important;
  min-height: min-content !important;
  height: auto !important;
  box-sizing: border-box;
}
/*
 * 横向图标+标题：无 .cp-preset-nav-stack（GrapesJS 会剥掉内联 style，不能靠 style 子串判断）
 * 纵向上图标下标题：.cp-preset-nav-stack；大图+标题再加 .cp-preset-nav-stack-card 顶对齐撑满宽
 */
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list:not(.cp-preset-nav-stack):has(> section:only-child)
  > section:has(.link-img-box),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list:not(.cp-preset-nav-stack):has(> section:only-child)
  > section:has(.link-img-box) {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: flex-start !important;
}
/* 小图标宫格：格内居中 */
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card)
  > section:first-of-type:has(.link-img-box),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card)
  > section:first-of-type:has(.link-img-box) {
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
}
/* 大图+底栏标题：避免 align-items:center 把标题收成窄条、整块在格里乱飘 */
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card
  > section:first-of-type:has(.link-img-box),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card
  > section:first-of-type:has(.link-img-box) {
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
}
/* 画布内注入了 .cp-route-actions，不能用 section:only-child；且不依赖预设根节点是否仍带内联 grid 样式 */
.custom-page-preset-section.cp-preset-nav-grid > .nav-list:has(> .cp-route-actions),
.custom-page-preset-section[style*='grid-template-columns'] > .nav-list:has(> .cp-route-actions) {
  display: flex !important;
  flex-direction: column !important;
  min-height: 100%;
  box-sizing: border-box;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card):has(> .cp-route-actions)
  > section:first-of-type,
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card):has(> .cp-route-actions)
  > section:first-of-type {
  flex: 1 1 auto !important;
  min-height: min-content !important;
  height: auto !important;
  box-sizing: border-box;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card:has(> .cp-route-actions)
  > section:first-of-type,
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card:has(> .cp-route-actions)
  > section:first-of-type {
  flex: 0 0 auto !important;
  align-self: stretch !important;
  min-height: min-content !important;
  height: auto !important;
  box-sizing: border-box;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list:not(.cp-preset-nav-stack):has(> .cp-route-actions)
  > section:first-of-type,
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list:not(.cp-preset-nav-stack):has(> .cp-route-actions)
  > section:first-of-type {
  flex: 1 1 auto !important;
  min-height: min-content;
  box-sizing: border-box;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list:not(.cp-preset-nav-stack):has(> .cp-route-actions)
  > section:first-of-type:has(.link-img-box),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list:not(.cp-preset-nav-stack):has(> .cp-route-actions)
  > section:first-of-type:has(.link-img-box) {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: flex-start !important;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card):has(> .cp-route-actions)
  > section:first-of-type:has(.link-img-box),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack:not(.cp-preset-nav-stack-card):has(> .cp-route-actions)
  > section:first-of-type:has(.link-img-box) {
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
}
.custom-page-preset-section.cp-preset-nav-grid
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card:has(> .cp-route-actions)
  > section:first-of-type:has(.link-img-box),
.custom-page-preset-section[style*='grid-template-columns']
  > .nav-list.cp-preset-nav-stack.cp-preset-nav-stack-card:has(> .cp-route-actions)
  > section:first-of-type:has(.link-img-box) {
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
}

/* Reserve space at the bottom of the wrapper so the user can always
   click the empty area to create/focus a text component,
   even when content fills the full viewport height. */
[data-gjs-type="wrapper"] {
  padding-bottom: 200px !important;
  flex: 1 0 auto !important;
}

${canvasBodyBackgroundLayerCss}
`;

// ============================================================
// Toolbar SVG Icons
// ============================================================

const svg = (d: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const toolbarIcons = {
  alignLeft: svg(
    '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>'
  ),
  alignCenter: svg(
    '<line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>'
  ),
  hr: svg('<line x1="3" y1="12" x2="21" y2="12"/>'),
  link: svg(
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'
  ),
  unlink: svg(
    '<path d="M18.84 12.25l1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M5.17 11.75l-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71"/><line x1="2" y1="2" x2="22" y2="22"/>'
  ),
  orderedList: svg(
    '<line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4" stroke-width="1.5"/><path d="M4 10h2" stroke-width="1.5"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" stroke-width="1.5"/>'
  ),
  unorderedList: svg(
    '<line x1="9" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="9" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.5" fill="currentColor" stroke="none"/>'
  ),
  image: svg(
    '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>'
  ),
  table: svg(
    '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>'
  ),
  undo: svg(
    '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>'
  ),
  redo: svg(
    '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'
  ),
  fullscreen: svg(
    '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>'
  ),
  exitFullscreen: svg(
    '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>'
  ),
  llmText: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"><defs><linearGradient id="rte-llm-sparkle-grad" x1="1" y1="1" x2="23" y2="23" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#f472b6"/><stop offset="20%" stop-color="#a78bfa"/><stop offset="40%" stop-color="#38bdf8"/><stop offset="60%" stop-color="#4ade80"/><stop offset="80%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#fb7185"/></linearGradient></defs><path fill="url(#rte-llm-sparkle-grad)" stroke="none" d="M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25zM11.5 9.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25z"/></svg>`
};

// ============================================================
// GrapesJS Plugin
// ============================================================

/**
 * GrapesJS plugin that:
 * 1. Injects rich text styles into the canvas iframe
 * 2. Adds a default text component when the canvas is empty
 * 3. Enables single-click text editing (instead of default double-click)
 */
const canvasFooterStyles = `
html, body { height: 100%; margin: 0; box-sizing: border-box; }
body { display: flex; flex-direction: column; min-height: 100%; padding: 14px 16px; }
.c-mobile-page-footer { flex-shrink: 0; margin-top: auto; font-size: 12px; line-height: 1; text-align: center; padding: 16px 0; background: transparent; pointer-events: none; }
.c-mobile-page-footer a { color: inherit; text-decoration: none; }
`;

/**
 * GrapesJS 会为预设根节点生成 `#id { height: … }`，且画布内顺序在 RTE 样式之后、独立预览里 getCss() 也在 richTextCanvasStyles 之后。
 * 固定高度 + 预设 `overflow:hidden` 会导致宫格 `scrollHeight > clientHeight`，底部标题/图下文字被裁切。
 * 本段须排在 GJS 规则之后：画布内用单独 style 标签置于 head 末尾；预览 HTML 里接在 getCss() 后面。
 */
export const presetNavGridUndoGjsFixedHeight = `
.custom-page-preset-section.cp-preset-nav-grid {
  height: auto !important;
  min-height: min-content !important;
  max-height: none !important;
}
`;

/**
 * 仅注入 GrapesJS 编辑画布 iframe，不进入预览/发布 HTML。
 * 视频：仅屏蔽播放器占位/iframe 区域，保留 .cp-route-actions 工具条可点。
 * 音频：内层 audio 不抢点击，编辑态由外层包装器承接选中。
 */
export const editorCanvasOnlyStyles = `
.polyv-video-wrapper > div:not(.cp-route-actions),
.polyv-video-wrapper > div:not(.cp-route-actions) *,
.polyv-video-wrapper iframe {
  pointer-events: none !important;
}

.polyv-video-wrapper .cp-route-actions,
.polyv-video-wrapper .cp-route-actions * {
  pointer-events: auto !important;
}

.polyv-audio-wrapper audio {
  pointer-events: none !important;
}

.cp-carousel__dots {
  pointer-events: auto;
}
`;

/**
 * Inject rich text styles into the canvas iframe.
 * Called on initial load and after loadProjectData (which may reset the iframe).
 */
export function injectCanvasStyles(editor: any) {
  const frame = editor.Canvas.getFrameEl();
  if (!frame?.contentDocument?.head) return;
  const doc = frame.contentDocument;
  const cssText =
    richTextCanvasStyles +
    '\n' +
    editorCanvasOnlyStyles +
    '\n' +
    BOTTOM_NAV_LAYOUT_CSS +
    '\n' +
    VIEWER_FORM_CANVAS_CSS +
    '\n' +
    canvasFooterStyles +
    '\n' +
    canvasAudioSelectCss;
  const existing = doc.getElementById(
    'rte-canvas-styles'
  ) as HTMLStyleElement | null;
  const styleEl =
    existing ??
    (() => {
      const el = doc.createElement('style');
      el.id = 'rte-canvas-styles';
      doc.head.appendChild(el);
      return el;
    })();
  styleEl.textContent = cssText;

  const undoId = 'rte-canvas-gjs-height-undo';
  const undoStyle =
    (doc.getElementById(undoId) as HTMLStyleElement | null) ??
    (() => {
      const el = doc.createElement('style');
      el.id = undoId;
      doc.head.appendChild(el);
      return el;
    })();
  doc.head.appendChild(undoStyle);
  undoStyle.textContent = presetNavGridUndoGjsFixedHeight;

  const vfScriptId = 'cp-viewer-form-runtime-canvas';
  if (doc.body && !doc.getElementById(vfScriptId)) {
    const raw = buildViewerFormRuntimeScript({
      apiHost: resolveApiHost()
    });
    const body = raw
      .replace(/^<script[^>]*>\s*/i, '')
      .replace(/\s*<\/script>\s*$/i, '');
    const sc = doc.createElement('script');
    sc.id = vfScriptId;
    sc.textContent = body;
    doc.body.appendChild(sc);
  }

  const canvasOverflowId = 'rte-canvas-overflow-x-guard';
  if (doc.head && !doc.getElementById(canvasOverflowId)) {
    const ox = doc.createElement('style');
    ox.id = canvasOverflowId;
    ox.textContent =
      'html,body{overflow-x:hidden;max-width:100%;box-sizing:border-box;}';
    doc.head.appendChild(ox);
  }

  ensureCanvasFooterAfterStable(doc);
}

function ensureCanvasFooterAfterStable(doc: Document) {
  if (!doc.body) return;
  const state = doc as any;
  const hasWrapper = () =>
    !!doc.body?.querySelector('[data-gjs-type="wrapper"]');
  const appendFooterToEnd = () => {
    if (!doc.body) return;
    const footerHtml = buildSharePageFooterHtml(canvasSharePageFooter);
    const existingFooter = doc.getElementById(
      'canvas-footer'
    ) as HTMLElement | null;
    if (!footerHtml) {
      existingFooter?.remove();
      return;
    }
    let footer = existingFooter;
    if (!footer) {
      footer = doc.createElement('footer');
      footer.id = 'canvas-footer';
      footer.className = 'c-mobile-page-footer';
      doc.body.appendChild(footer);
    }
    footer.innerHTML = footerHtml
      .replace(/^<footer class="c-mobile-page-footer">/, '')
      .replace(/<\/footer>$/, '');
    if (doc.body.lastElementChild !== footer) {
      doc.body.appendChild(footer);
    }
  };
  const clearScheduled = () => {
    if (state.__rteFooterSettleTimer) {
      clearTimeout(state.__rteFooterSettleTimer);
      state.__rteFooterSettleTimer = null;
    }
    if (state.__rteFooterFallbackTimer) {
      clearTimeout(state.__rteFooterFallbackTimer);
      state.__rteFooterFallbackTimer = null;
    }
  };

  // Canvas is already ready: append footer immediately.
  if (hasWrapper()) {
    appendFooterToEnd();
    if (state.__rteFooterObserver) {
      state.__rteFooterObserver.disconnect();
      state.__rteFooterObserver = null;
      state.__rteFooterObserverBound = false;
    }
    clearScheduled();
    return;
  }

  // Wait for GrapesJS wrapper mount and a short settle window.
  if (!state.__rteFooterObserverBound) {
    state.__rteFooterObserverBound = true;
    const observer = new MutationObserver(() => {
      if (!hasWrapper()) return;
      if (state.__rteFooterSettleTimer) {
        clearTimeout(state.__rteFooterSettleTimer);
      }
      state.__rteFooterSettleTimer = setTimeout(() => {
        appendFooterToEnd();
        observer.disconnect();
        state.__rteFooterObserver = null;
        state.__rteFooterObserverBound = false;
        clearScheduled();
      }, 50);
    });
    state.__rteFooterObserver = observer;
    observer.observe(doc.body, { childList: true });
  }

  // Fallback: even if wrapper event is missed, render footer eventually.
  if (!state.__rteFooterFallbackTimer) {
    state.__rteFooterFallbackTimer = setTimeout(() => {
      appendFooterToEnd();
      if (state.__rteFooterObserver) {
        state.__rteFooterObserver.disconnect();
        state.__rteFooterObserver = null;
      }
      state.__rteFooterObserverBound = false;
      clearScheduled();
    }, 800);
  }
}

export function richTextEditorPlugin(editor: any) {
  // iframe 重建后补注入（否则仅首次 load 有样式，HMR/部分操作后仍为旧 CSS）
  editor.on('canvas:frame:load', () => {
    injectCanvasStyles(editor);
  });

  // After editor fully loads
  editor.on('load', () => {
    // 1. Inject rich text styles into the canvas iframe
    injectCanvasStyles(editor);
  });

  // 3. Single-click to activate text editing
  // GrapesJS defaults to double-click; we trigger 'active' on selection
  editor.on('component:selected', (component: any) => {
    if (component.is('text')) {
      setTimeout(() => {
        component.trigger('active');
      }, 0);
    }
  });

  // 4. Click on canvas body (empty area) → add a new text component and edit it
  editor.on('load', () => {
    setupCanvasClickHandler(editor);
  });
}

/**
 * Attach a click listener on the canvas iframe body so that
 * clicking empty space creates a new text component.
 * Must be re-called after loadProjectData() since the iframe
 * content is recreated and old listeners are lost.
 */
export function setupCanvasClickHandler(editor: any) {
  const frame = editor.Canvas.getFrameEl();
  const iframeDoc = frame?.contentDocument;
  if (!iframeDoc) return;

  // Avoid duplicates: tag the document once it has our listener
  if ((iframeDoc as any).__rteClickBound) return;
  (iframeDoc as any).__rteClickBound = true;

  const clickHandler = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // 允许点击画布 document / body 上任意空白区域。
    // 规则：
    // - 只在点击区域属于 wrapper 内部时才响应
    // - 如果点击在具体组件（如 text、image 等）上，则忽略
    const wrapperEl = iframeDoc.querySelector(
      '[data-gjs-type="wrapper"]'
    ) as HTMLElement | null;
    if (!wrapperEl) return;

    // 如果点击发生在除 wrapper 以外的具体组件上，则不处理
    let node: HTMLElement | null = target;
    while (node && node !== wrapperEl) {
      const type = node.getAttribute('data-gjs-type');
      if (type && type !== 'wrapper') {
        return;
      }
      node = node.parentElement;
    }

    const wrapper = editor.getWrapper();
    if (!wrapper) return;

    // 检查是否启用了多页面模式（有底部导航）
    const hasBottomNav = !!wrapper.find('[data-gjs-type="bottom-nav"]')?.[0];

    // 确定目标容器：多页面模式下使用当前激活的 page-container
    let targetContainer = wrapper;
    if (hasBottomNav) {
      const pageContainers = wrapper.find('[data-gjs-type="page-container"]');
      for (const container of pageContainers) {
        const containerEl = container.getEl?.();
        if (containerEl && containerEl.style.display !== 'none') {
          targetContainer = container;
          break;
        }
      }
    }

    const children = targetContainer.components();
    const lastComp = children.length ? children.at(children.length - 1) : null;

    // If the last component is already a text, just focus it
    if (lastComp && lastComp.is('text')) {
      editor.select(lastComp);
      return;
    }

    // Otherwise create a new text component in the target container
    const newComp = targetContainer.components().add({
      type: 'text',
      content: '<p><br></p>'
    });
    if (newComp) {
      const comp = Array.isArray(newComp) ? newComp[0] : newComp;
      if (comp) {
        editor.Css.setRule(`#${comp.getId()}`, {
          padding: '16px',
          width: '100%'
        });
        editor.select(comp);
      }
    }
  };

  // 监听整个 iframe 文档，这样即使 body 高度较小，点击 document 其它区域也能生效
  iframeDoc.addEventListener('click', clickHandler);
  iframeDoc.body.addEventListener('click', clickHandler);

  // 在 iframe 内部转发 Delete/Backspace，用于删除当前选中的组件
  const keydownHandler = (e: KeyboardEvent) => {
    const key = e.key?.toLowerCase?.();
    if (!key) return;

    if (key === 'delete' || key === 'backspace') {
      const selected = editor.getSelected();

      // 文字组件：内容已空时再按 Delete 则删除整个组件，否则交给浏览器删字符
      if (selected?.is?.('text')) {
        if (isTextComponentEmpty(selected)) {
          e.preventDefault();
          editor.runCommand('core:component-delete');
        }
        return;
      }

      // 若焦点在 contenteditable 内但选中的不是 text（如 wrapper），不执行删除，避免报错
      const target = e.target as HTMLElement | null;
      if (
        target?.closest?.('[contenteditable="true"]') ||
        (target?.nodeType === Node.ELEMENT_NODE &&
          (target as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if (!selected) return;

      // wrapper 不可删除，避免触发 "The element is not removable"
      const wrapper = editor.getWrapper?.();
      if (wrapper && selected === wrapper) return;
      if (selected.get?.('removable') === false) return;

      e.preventDefault();
      editor.runCommand('core:component-delete');
    }
  };

  iframeDoc.addEventListener('keydown', keydownHandler);
  iframeDoc.body.addEventListener('keydown', keydownHandler);
}
