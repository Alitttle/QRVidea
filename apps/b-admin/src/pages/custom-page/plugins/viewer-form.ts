/**
 * 自定义页「信息采集」组件：编辑器类型定义 + 独立预览/发布页运行时（观众提交）。
 */

import { getViewerFormCopy } from './viewer-form-copy.ts';

const VIEWER_FORM_TYPE = 'polyv-viewer-form';
export const POLYV_VIEWER_FORM_CLASS = 'cp-viewer-form';
/** 由路由块调起的「隐形」表单宿主：不占版面、不撑宽，仅承载底部 sheet */
export const VIEWER_FORM_ROUTE_PROXY_CLASS = 'cp-viewer-form--route-proxy';

const TOKEN_STORAGE_PREFIX = 'polyv_cp_standalone_viewer_token:';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 属性值用于双引号属性 */
function escapeAttr(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

type EditorSchemaField = {
  fieldKey?: string;
  fieldLabel?: string;
  fieldType?: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
  maxLength?: number;
};

function decodeEditorSchema(
  raw: string
): { fields?: EditorSchemaField[] } | null {
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

function editorFieldId(fieldKey: string, suffix: string): string {
  return `cp_vf_ed_${String(fieldKey).replace(/[^a-zA-Z0-9_-]/g, '_')}_${suffix}`;
}

/** 与发布页 runtime 的控件类型对齐，生成可在画布内试填的静态 HTML */
function buildEditorFieldControlHtml(field: EditorSchemaField): string {
  const key = escapeAttr(String(field.fieldKey || ''));
  const ph = escapeAttr(String(field.placeholder || ''));
  const req = field.required ? ' aria-required="true"' : '';
  const t = String(field.fieldType || 'text');

  if (t === 'textarea') {
    return `<textarea class="cp-viewer-form__input cp-viewer-form__textarea" name="${key}" rows="4"${ph ? ` placeholder="${ph}"` : ''}${req}></textarea>`;
  }

  if (t === 'radio' && Array.isArray(field.options) && field.options.length) {
    const rows = field.options
      .map((opt, idx) => {
        const id = editorFieldId(String(field.fieldKey || 'k'), String(idx));
        const v = escapeAttr(String(opt));
        const lab = escapeHtml(String(opt));
        const req0 = field.required && idx === 0 ? ' aria-required="true"' : '';
        return `<label class="cp-viewer-form__radio-row" for="${id}"><input type="radio" name="${key}" value="${v}" id="${id}"${req0}/><span>${lab}</span></label>`;
      })
      .join('');
    return `<div class="cp-viewer-form__options">${rows}</div>`;
  }

  if (
    t === 'checkbox' &&
    Array.isArray(field.options) &&
    field.options.length
  ) {
    const rows = field.options
      .map((opt, idx) => {
        const id = editorFieldId(String(field.fieldKey || 'k'), `c${idx}`);
        const v = escapeAttr(String(opt));
        const lab = escapeHtml(String(opt));
        return `<label class="cp-viewer-form__check-row" for="${id}"><input type="checkbox" name="${key}" value="${v}" id="${id}"/><span>${lab}</span></label>`;
      })
      .join('');
    return `<div class="cp-viewer-form__options">${rows}</div>`;
  }

  if (t === 'image') {
    return `<div class="cp-viewer-form__image-upload" data-field-key="${key}">
      <div class="cp-viewer-form__image-list" data-image-list></div>
      <button type="button" class="cp-viewer-form__image-add" data-image-add>${escapeHtml(getViewerFormCopy().uploadImage)}</button>
      <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" class="cp-viewer-form__image-input" data-image-input hidden />
    </div>`;
  }

  if (t === 'region') {
    return `<input type="text" class="cp-viewer-form__input" name="${key}"${ph ? ` placeholder="${ph}"` : ` placeholder="${escapeAttr(getViewerFormCopy().regionPh)}"`}${req}/>`;
  }

  const inputType = t === 'phone' ? 'tel' : t === 'email' ? 'email' : 'text';
  const maxL =
    field.maxLength && field.maxLength > 0
      ? ` maxlength="${Number(field.maxLength)}"`
      : '';
  return `<input type="${inputType}" class="cp-viewer-form__input" name="${key}"${ph ? ` placeholder="${ph}"` : ''}${maxL}${req}/>`;
}

function buildEditorPreviewHtml(attrs: Record<string, unknown>): string {
  const copy = getViewerFormCopy();
  const templateName = String(attrs['data-form-template-name'] || '').trim();
  const schemaRaw = String(attrs['data-form-schema'] || '');
  const display = String(attrs['data-form-display'] || '')
    .trim()
    .toLowerCase();
  const isSheet = display === 'sheet';
  const schema = decodeEditorSchema(schemaRaw);
  const fields = Array.isArray(schema?.fields) ? schema!.fields : [];
  const labels = fields
    .map((f) => String(f?.fieldLabel || '').trim())
    .filter(Boolean);

  if (!templateName || !labels.length) {
    if (!isSheet) {
      return `<div class="cp-viewer-form__editor-hint" data-cp-vf-copy="pqyo-22481"><strong>${escapeHtml(copy.title)}</strong>${escapeHtml(copy.hint)}</div>`;
    }
    const emptyTitle = escapeHtml(copy.title);
    return `<div class="cp-viewer-form__editor-canvas-wrap cp-viewer-form__editor-sheet-root" data-cp-viewer-form-editor="1">
  <button type="button" class="cp-viewer-form__sheet-trigger" data-cp-sheet-open="1">${escapeHtml(copy.fill)}</button>
  <div class="cp-viewer-form__sheet-overlay" data-cp-sheet-overlay="1">
    <div class="cp-viewer-form__sheet-panel" data-cp-sheet-panel="1">
      <div class="cp-viewer-form__sheet-header">
        <button type="button" class="cp-viewer-form__sheet-back" data-cp-sheet-back="1" aria-label="${escapeAttr(copy.back)}">←</button>
        <span class="cp-viewer-form__sheet-title">${emptyTitle}</span>
        <button type="button" class="cp-viewer-form__sheet-close" data-cp-sheet-close="1" aria-label="${escapeAttr(copy.close)}">×</button>
      </div>
      <div class="cp-viewer-form__sheet-body">
        <div class="cp-viewer-form__editor-hint cp-viewer-form__editor-hint--in-sheet"><strong>${escapeHtml(copy.title)}</strong>${escapeHtml(copy.sheetHint)}</div>
      </div>
    </div>
  </div>
</div>`;
  }

  const title = escapeHtml(templateName);
  const fieldBlocks = fields
    .map((field) => {
      const labelText = escapeHtml(
        `${field.fieldLabel || field.fieldKey || ''}${field.required ? ' *' : ''}`
      );
      const ctrl = buildEditorFieldControlHtml(field);
      return `<div class="cp-viewer-form__field"><label class="cp-viewer-form__label">${labelText}</label>${ctrl}</div>`;
    })
    .join('');

  const formInner = `<form class="cp-viewer-form__form" data-cp-editor-form="1">
      ${fieldBlocks}
      <div class="cp-viewer-form__actions">
        <button type="button" class="cp-viewer-form__submit">${escapeHtml(copy.submit)}</button>
      </div>
    </form>`;

  if (!isSheet) {
    return `<div class="cp-viewer-form__editor-canvas-wrap" data-cp-viewer-form-editor="1">
  <div class="cp-viewer-form__panel">
    <div class="cp-viewer-form__head">
      <div class="cp-viewer-form__title">${title}</div>
      <div class="cp-viewer-form__subtitle">${escapeHtml(copy.subtitle)}</div>
    </div>
    ${formInner}
  </div>
</div>`;
  }

  return `<div class="cp-viewer-form__editor-canvas-wrap cp-viewer-form__editor-sheet-root" data-cp-viewer-form-editor="1">
  <button type="button" class="cp-viewer-form__sheet-trigger" data-cp-sheet-open="1">${escapeHtml(copy.fill)}</button>
  <div class="cp-viewer-form__sheet-overlay" data-cp-sheet-overlay="1">
    <div class="cp-viewer-form__sheet-panel" data-cp-sheet-panel="1">
      <div class="cp-viewer-form__sheet-header">
        <button type="button" class="cp-viewer-form__sheet-back" data-cp-sheet-back="1" aria-label="${escapeAttr(copy.back)}">←</button>
        <span class="cp-viewer-form__sheet-title">${title}</span>
        <button type="button" class="cp-viewer-form__sheet-close" data-cp-sheet-close="1" aria-label="${escapeAttr(copy.close)}">×</button>
      </div>
      <div class="cp-viewer-form__sheet-body">
        <div class="cp-viewer-form__sheet-body-intro">${escapeHtml(copy.subtitle)}</div>
        ${formInner}
      </div>
    </div>
  </div>
</div>`;
}

export function refreshViewerFormEditorPreview(component: any): void {
  const attrs = component?.getAttributes?.() || {};
  // GrapesJS 自定义类型会丢掉预设包 innerHTML，必须按当前界面语言重写 chrome
  const html = buildEditorPreviewHtml(attrs);
  if (typeof component?.components === 'function') {
    component.components(html);
    return;
  }
  const el = component?.getEl?.() as HTMLElement | null;
  if (!el) return;
  el.innerHTML = html;
}

function walkComponents(root: any, visit: (c: any) => void): void {
  if (!root) return;
  visit(root);
  const coll = root.components?.();
  if (!coll || typeof coll.forEach !== 'function') return;
  coll.forEach((child: any) => walkComponents(child, visit));
}

export function findPolyvViewerFormInTree(root: any): any | null {
  let found: any | null = null;
  walkComponents(root, (c) => {
    if (found) return;
    if (typeof c.is === 'function' && c.is(VIEWER_FORM_TYPE)) {
      found = c;
      return;
    }
    const el = c.getEl?.() as HTMLElement | undefined;
    if (el?.getAttribute?.('data-gjs-type') === VIEWER_FORM_TYPE) {
      found = c;
    }
  });
  return found;
}

/** 画布内信息采集区块的基础样式（与主题变量搭配） */
export const VIEWER_FORM_CANVAS_CSS = `
.cp-viewer-form {
  box-sizing: border-box;
}
.cp-viewer-form .cp-viewer-form__editor-hint {
  padding: 18px 16px;
  border-radius: var(--cp-theme-radius-md);
  border: 1px dashed color-mix(in srgb, var(--cp-theme-primary) 35%, var(--cp-theme-border));
  background: color-mix(in srgb, var(--cp-theme-primary) 4%, var(--cp-theme-surface));
  color: var(--cp-theme-text-muted);
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
}
.cp-viewer-form .cp-viewer-form__editor-hint strong {
  display: block;
  margin-bottom: 6px;
  color: var(--cp-theme-text-strong);
  font-size: 14px;
}
.cp-viewer-form .cp-viewer-form__editor-summary {
  display: block;
}
.cp-viewer-form .cp-viewer-form__editor-canvas-wrap {
  text-align: left;
}
.cp-viewer-form .cp-viewer-form__panel {
  box-sizing: border-box;
}
.cp-viewer-form .cp-viewer-form__head {
  margin-bottom: 16px;
}
.cp-viewer-form .cp-viewer-form__title {
  font-size: 17px;
  font-weight: 700;
  color: var(--cp-theme-text-strong, #0f172a);
  letter-spacing: 0.02em;
}
.cp-viewer-form .cp-viewer-form__subtitle {
  margin-top: 6px;
  font-size: 12px;
  color: var(--cp-theme-text-muted, #64748b);
}
.cp-viewer-form .cp-viewer-form__field {
  margin-bottom: 14px;
}
.cp-viewer-form .cp-viewer-form__label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cp-theme-text-strong, #1e293b);
}
.cp-viewer-form .cp-viewer-form__input,
.cp-viewer-form .cp-viewer-form__textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 12px 14px;
  font-size: 15px;
  line-height: 1.4;
  border-radius: var(--cp-theme-radius-md, 12px);
  border: 1px solid var(--cp-theme-border, #e2e8f0);
  background: #fff;
  color: var(--cp-theme-text-strong, #0f172a);
  min-height: 44px;
}
.cp-viewer-form .cp-viewer-form__textarea {
  min-height: 96px;
  resize: vertical;
}
.cp-viewer-form .cp-viewer-form__input:focus,
.cp-viewer-form .cp-viewer-form__textarea:focus {
  outline: none;
  border-color: var(--cp-theme-primary, #2f80ed);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cp-theme-primary, #2f80ed) 22%, transparent);
}
.cp-viewer-form .cp-viewer-form__options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp-viewer-form .cp-viewer-form__radio-row,
.cp-viewer-form .cp-viewer-form__check-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--cp-theme-text-strong, #334155);
  min-height: 44px;
}
.cp-viewer-form .cp-viewer-form__radio-row input,
.cp-viewer-form .cp-viewer-form__check-row input {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
.cp-viewer-form .cp-viewer-form__muted {
  font-size: 13px;
  color: var(--cp-theme-text-muted, #64748b);
  padding: 8px 0;
  line-height: 1.5;
}
.cp-viewer-form .cp-viewer-form__actions {
  margin-top: 18px;
}
.cp-viewer-form .cp-viewer-form__submit {
  width: 100%;
  min-height: 48px;
  border: none;
  border-radius: var(--cp-theme-radius-pill, 999px);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  color: #fff;
  background: var(--cp-theme-primary, #2f80ed);
  box-shadow: var(--cp-theme-shadow-md, 0 6px 20px rgba(32, 63, 103, 0.12));
  transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
.cp-viewer-form .cp-viewer-form__submit:active:not(:disabled) {
  transform: translateY(1px);
}
.cp-viewer-form .cp-viewer-form__submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.cp-viewer-form[data-form-display='sheet'] {
  padding: 0 !important;
  margin: 0 !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  border-radius: 0 !important;
}
.cp-viewer-form.cp-viewer-form--route-proxy {
  position: fixed !important;
  inset: 0 !important;
  width: 0 !important;
  height: 0 !important;
  min-width: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  overflow: visible !important;
  pointer-events: none !important;
  z-index: 2147483600 !important;
}
.cp-viewer-form.cp-viewer-form--route-proxy .cp-viewer-form__sheet-trigger {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  visibility: hidden !important;
}
.cp-viewer-form.cp-viewer-form--route-proxy .cp-viewer-form__sheet-overlay.is-open {
  pointer-events: auto !important;
}
.cp-viewer-form .cp-viewer-form__editor-sheet-root {
  position: relative;
  min-height: 0;
  max-width: 100%;
  overflow-x: hidden;
  box-sizing: border-box;
}
.cp-viewer-form .cp-viewer-form__sheet-trigger {
  width: 100%;
  min-height: 48px;
  margin-bottom: 24px;
  border: none;
  border-radius: var(--cp-theme-radius-pill, 999px);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  color: #fff;
  background: var(--cp-theme-primary, #2f80ed);
  box-shadow: var(--cp-theme-shadow-md, 0 6px 20px rgba(32, 63, 103, 0.12));
}
.cp-viewer-form .cp-viewer-form__sheet-overlay {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  z-index: 2147483600;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.22s ease, visibility 0.22s ease;
}
.cp-viewer-form .cp-viewer-form__sheet-overlay.is-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.cp-viewer-form .cp-viewer-form__sheet-panel {
  width: min(100%, 720px);
  max-height: 92%;
  background: #f7f8f9;
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -2px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(100%);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.cp-viewer-form .cp-viewer-form__sheet-overlay.is-open .cp-viewer-form__sheet-panel {
  transform: translateY(0);
}
.cp-viewer-form .cp-viewer-form__sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 14px 12px;
  flex-shrink: 0;
}
.cp-viewer-form .cp-viewer-form__sheet-back,
.cp-viewer-form .cp-viewer-form__sheet-close {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: #666;
  cursor: pointer;
  line-height: 1;
  flex-shrink: 0;
  padding: 0;
}
.cp-viewer-form .cp-viewer-form__sheet-close {
  background: transparent;
  color: #999;
  font-size: 18px;
}
.cp-viewer-form .cp-viewer-form__sheet-title {
  flex: 1;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  padding: 0 8px;
}
.cp-viewer-form .cp-viewer-form__sheet-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px 16px;
  background: #fff;
  margin: 0 10px 10px;
  border-radius: 9.6px 9.6px 0 0;
}
.cp-viewer-form .cp-viewer-form__sheet-body-intro {
  font-size: 12px;
  color: var(--cp-theme-text-muted, #64748b);
  margin-bottom: 12px;
}
.cp-viewer-form .cp-viewer-form__editor-hint--in-sheet {
  margin: 0;
  text-align: left;
}
.cp-viewer-form .cp-viewer-form__image-upload {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp-viewer-form .cp-viewer-form__image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.cp-viewer-form .cp-viewer-form__image-item {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--cp-theme-border, #e2e8f0);
  background: #fff;
}
.cp-viewer-form .cp-viewer-form__image-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cp-viewer-form .cp-viewer-form__image-del {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.cp-viewer-form .cp-viewer-form__image-add {
  width: 110px;
  height: 40px;
  border-radius: 8px;
  border: 1px dashed var(--cp-theme-border, #d0d7e2);
  background: #fafbfc;
  color: var(--cp-theme-text-muted, #64748b);
  font-size: 13px;
  cursor: pointer;
}
.cp-viewer-form .cp-viewer-form__image-add:hover {
  border-color: var(--cp-theme-primary, #2f80ed);
  color: var(--cp-theme-primary, #2f80ed);
}
`;

/** 独立预览/发布页：运行时生成的表单 DOM 样式 */
export const VIEWER_FORM_RUNTIME_PAGE_CSS = `
[data-gjs-type="polyv-viewer-form"] {
  box-sizing: border-box;
}
.cp-viewer-form__empty,
.cp-viewer-form__panel {
  box-sizing: border-box;
}
.cp-viewer-form__empty {
  padding: 20px 16px;
  text-align: center;
  font-size: 13px;
  line-height: 1.55;
  color: var(--cp-theme-text-muted, #64748b);
}
.cp-viewer-form__empty strong {
  display: block;
  margin-bottom: 8px;
  color: var(--cp-theme-text-strong, #0f172a);
  font-size: 15px;
}
.cp-viewer-form__head {
  margin-bottom: 16px;
}
.cp-viewer-form__title {
  font-size: 17px;
  font-weight: 700;
  color: var(--cp-theme-text-strong, #0f172a);
  letter-spacing: 0.02em;
}
.cp-viewer-form__subtitle {
  margin-top: 6px;
  font-size: 12px;
  color: var(--cp-theme-text-muted, #64748b);
}
.cp-viewer-form__field {
  margin-bottom: 14px;
}
.cp-viewer-form__label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cp-theme-text-strong, #1e293b);
}
.cp-viewer-form__input,
.cp-viewer-form__textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 12px 14px;
  font-size: 15px;
  line-height: 1.4;
  border-radius: var(--cp-theme-radius-md, 12px);
  border: 1px solid var(--cp-theme-border, #e2e8f0);
  background: #fff;
  color: var(--cp-theme-text-strong, #0f172a);
  min-height: 44px;
}
.cp-viewer-form__textarea {
  min-height: 96px;
  resize: vertical;
}
.cp-viewer-form__input:focus,
.cp-viewer-form__textarea:focus {
  outline: none;
  border-color: var(--cp-theme-primary, #2f80ed);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cp-theme-primary, #2f80ed) 22%, transparent);
}
.cp-viewer-form__options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp-viewer-form__radio-row,
.cp-viewer-form__check-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--cp-theme-text-strong, #334155);
  min-height: 44px;
}
.cp-viewer-form__radio-row input,
.cp-viewer-form__check-row input {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
.cp-viewer-form__muted {
  font-size: 13px;
  color: var(--cp-theme-text-muted, #64748b);
  padding: 10px 0;
  line-height: 1.5;
}
.cp-viewer-form__error {
  margin: 12px 0 4px;
  padding: 10px 12px;
  border-radius: var(--cp-theme-radius-sm, 8px);
  background: color-mix(in srgb, #ef4444 10%, #fff);
  color: #b91c1c;
  font-size: 13px;
}
.cp-viewer-form__actions {
  margin-top: 18px;
}
.cp-viewer-form__submit {
  width: 100%;
  min-height: 48px;
  border: none;
  border-radius: var(--cp-theme-radius-pill, 999px);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  color: #fff;
  background: var(--cp-theme-primary, #2f80ed);
  box-shadow: var(--cp-theme-shadow-md, 0 6px 20px rgba(32, 63, 103, 0.12));
  transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
.cp-viewer-form__submit:active:not(:disabled) {
  transform: translateY(1px);
}
.cp-viewer-form__submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.cp-viewer-form__image-upload {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp-viewer-form__image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.cp-viewer-form__image-item {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--cp-theme-border, #e2e8f0);
  background: #fff;
}
.cp-viewer-form__image-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cp-viewer-form__image-del {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.cp-viewer-form__image-add {
  width: 110px;
  height: 40px;
  border-radius: 8px;
  border: 1px dashed var(--cp-theme-border, #d0d7e2);
  background: #fafbfc;
  color: var(--cp-theme-text-muted, #64748b);
  font-size: 13px;
  cursor: pointer;
}
.cp-viewer-form__image-add:hover {
  border-color: var(--cp-theme-primary, #2f80ed);
  color: var(--cp-theme-primary, #2f80ed);
}
.cp-viewer-form__success {
  text-align: center;
  padding: 28px 16px 24px;
}
.cp-viewer-form__success-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--cp-theme-text-strong, #0f172a);
  margin-bottom: 8px;
}
.cp-viewer-form__success-desc {
  font-size: 14px;
  color: var(--cp-theme-text-muted, #64748b);
  line-height: 1.55;
}
.cp-viewer-form.cp-viewer-form--route-proxy {
  position: fixed !important;
  inset: 0 !important;
  width: 0 !important;
  height: 0 !important;
  min-width: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  overflow: visible !important;
  pointer-events: none !important;
  z-index: 2147483600 !important;
}
.cp-viewer-form.cp-viewer-form--route-proxy .cp-viewer-form__sheet-trigger {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  visibility: hidden !important;
}
.cp-viewer-form.cp-viewer-form--route-proxy .cp-viewer-form__sheet-overlay.is-open {
  pointer-events: auto !important;
}
.cp-viewer-form__sheet-shell {
  position: relative;
  width: 100%;
  box-sizing: border-box;
}
.cp-viewer-form__sheet-trigger {
  width: 100%;
  min-height: 48px;
  margin-bottom: 12px;
  border: none;
  border-radius: var(--cp-theme-radius-pill, 999px);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  color: #fff;
  background: var(--cp-theme-primary, #2f80ed);
  box-shadow: var(--cp-theme-shadow-md, 0 6px 20px rgba(32, 63, 103, 0.12));
}
.cp-viewer-form__sheet-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  z-index: 2147483000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.22s ease, visibility 0.22s ease;
}
.cp-viewer-form__sheet-overlay.is-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.cp-viewer-form__sheet-panel {
  width: 100%;
  max-width: 720px;
  max-height: 88vh;
  background: #f7f8f9;
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -2px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(100%);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.cp-viewer-form__sheet-overlay.is-open .cp-viewer-form__sheet-panel {
  transform: translateY(0);
}
.cp-viewer-form__sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 14px 12px;
  flex-shrink: 0;
}
.cp-viewer-form__sheet-back,
.cp-viewer-form__sheet-close {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: #666;
  cursor: pointer;
  line-height: 1;
  flex-shrink: 0;
  padding: 0;
}
.cp-viewer-form__sheet-close {
  background: transparent;
  color: #999;
  font-size: 18px;
}
.cp-viewer-form__sheet-title {
  flex: 1;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  padding: 0 8px;
}
.cp-viewer-form__sheet-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px 16px;
  background: #fff;
  margin: 0 10px 10px;
  border-radius: 9.6px 9.6px 0 0;
}
.cp-viewer-form__sheet-body-intro {
  font-size: 12px;
  color: var(--cp-theme-text-muted, #64748b);
  margin-bottom: 12px;
}
`;

export interface BuildViewerFormRuntimeScriptOptions {
  apiHost?: string;
}

/**
 * 独立 HTML 页内执行：按 data-form-template-id / data-form-schema 渲染表单，
 * 无 token 时先 POST /auth/web/standalone-guest，再 POST /viewer-form/submit。
 */
export function buildViewerFormRuntimeScript(
  options: BuildViewerFormRuntimeScriptOptions = {}
): string {
  const apiHost = options.apiHost || '';
  const copy = getViewerFormCopy();
  return `<script>
(function () {
  'use strict';
  var API_HOST = ${JSON.stringify(apiHost)};
  var TOKEN_PREFIX = ${JSON.stringify(TOKEN_STORAGE_PREFIX)};
  var TYPE = ${JSON.stringify(VIEWER_FORM_TYPE)};
  var ROUTE_PROXY = ${JSON.stringify(VIEWER_FORM_ROUTE_PROXY_CLASS)};
  var COPY = ${JSON.stringify(copy)};
  var ROOT_SEL = '[data-gjs-type="' + TYPE + '"]';

  function apiBase() {
    return (API_HOST || window.__CP_API_HOST__ || '').replace(new RegExp('/$'), '');
  }

  function tokenStorageKey() {
    return TOKEN_PREFIX + (location.pathname || '/');
  }

  var MEMORY_TOKEN = '';
  function readTokenFromStorage(storageName, key) {
    try {
      var storage = window[storageName];
      return (storage && storage.getItem(key)) || '';
    } catch (e) {
      return '';
    }
  }

  function getViewerToken() {
    if (MEMORY_TOKEN) return MEMORY_TOKEN;
    var scoped = readTokenFromStorage('sessionStorage', tokenStorageKey());
    if (scoped) return scoped;

    var direct = readTokenFromStorage('sessionStorage', 'x-auth-token');
    if (direct) return direct;

    direct = readTokenFromStorage('localStorage', 'x-auth-token');
    if (direct) return direct;

    direct = readTokenFromStorage('sessionStorage', 'viewer-token');
    if (direct) return direct;

    direct = readTokenFromStorage('localStorage', 'viewer-token');
    if (direct) return direct;

    return '';
  }

  function setViewerToken(t) {
    MEMORY_TOKEN = t || '';
    try {
      if (t) sessionStorage.setItem(tokenStorageKey(), t);
    } catch (e) {}
  }

  function fetchJson(path, init) {
    var url = apiBase() + path;
    return fetch(url, init).then(function (res) {
      return res.json().then(function (body) {
        var ok =
          body &&
          (body.code === 200 ||
            body.code === 0 ||
            body.statusCode === 200 ||
            body.status === 'success' ||
            body.success === true);
        if (ok) return body.data !== undefined ? body.data : body;
        var msg = (body && body.message) || '请求失败';
        throw new Error(msg);
      });
    });
  }

  function fetchJsonSilent(path, init) {
    var url = apiBase() + path;
    return new Promise(function (resolve, reject) {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open((init && init.method) || 'GET', url, true);
        xhr.withCredentials = !!(init && init.credentials === 'include');

        var headers = (init && init.headers) || {};
        Object.keys(headers).forEach(function (k) {
          var v = headers[k];
          if (v != null) xhr.setRequestHeader(k, String(v));
        });

        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          var text = xhr.responseText || '{}';
          var body = {};
          try {
            body = JSON.parse(text);
          } catch (e) {
            reject(new Error('响应解析失败'));
            return;
          }
          var ok =
            body &&
            (body.code === 200 ||
              body.code === 0 ||
              body.statusCode === 200 ||
              body.status === 'success' ||
              body.success === true);
          if (ok) {
            resolve(body.data !== undefined ? body.data : body);
            return;
          }
          reject(new Error((body && body.message) || '请求失败'));
        };
        xhr.onerror = function () {
          reject(new Error('网络错误'));
        };
        xhr.send((init && init.body) || null);
      } catch (e) {
        reject(e);
      }
    });
  }

  function ensureGuestToken() {
    var existing = getViewerToken();
    if (existing) return Promise.resolve(existing);
    return fetchJsonSilent('/auth/web/standalone-guest', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    }).then(function (data) {
      var tok = data && data.token;
      if (!tok) throw new Error('未获取到观众 token');
      setViewerToken(tok);
      return tok;
    });
  }

  function loadCosSdk() {
    if (window.COS) return Promise.resolve(window.COS);
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src =
        'https://cdn.jsdelivr.net/npm/cos-js-sdk-v5@1.10.1/dist/cos-js-sdk-v5.min.js';
      script.async = true;
      script.onload = function () {
        if (window.COS) resolve(window.COS);
        else reject(new Error('COS SDK 加载失败'));
      };
      script.onerror = function () {
        reject(new Error('COS SDK 加载失败'));
      };
      document.head.appendChild(script);
    });
  }

  function getFormTemplateIdFromNode(node) {
    if (!node) return '';
    if (node.getAttribute && node.getAttribute('data-form-template-id')) {
      return String(node.getAttribute('data-form-template-id') || '').trim();
    }
    if (node.closest) {
      var holder = node.closest('[data-form-template-id]');
      if (holder && holder.getAttribute) {
        return String(holder.getAttribute('data-form-template-id') || '').trim();
      }
    }
    return '';
  }

  function getUploadCredential(token, root) {
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers['x-auth-token'] = token;
    var tid = getFormTemplateIdFromNode(root);
    if (!tid) {
      return Promise.reject(new Error('缺少表单模板 ID'));
    }
    var path =
      '/cos/get-form-template-credential?formTemplateId=' +
      encodeURIComponent(tid);
    return fetchJson(path, {
      method: 'GET',
      credentials: 'include',
      headers: headers
    });
  }

  function makeObjectKey(credential, file) {
    var ext = (file.name || '').replace(new RegExp('^.*\\.'), '') || 'jpg';
    var filename =
      Date.now() +
      '_' +
      Math.random().toString(36).slice(2, 10) +
      '.' +
      ext;
    return String((credential && credential.dir) || '') + filename;
  }

  function buildPublicUrl(credential, objectKey) {
    if (credential && credential.provider === 'rustfs') {
      return String(credential.endpoint || '').replace(new RegExp('/+$'), '') + '/' +
        credential.bucket + '/' + objectKey.split('/').map(encodeURIComponent).join('/');
    }
    var rawDomain =
      (credential && (credential.cdnDomain || credential.domain || '')) || '';
    var domain = String(rawDomain)
      .replace(new RegExp('^https?://'), '')
      .replace(new RegExp('/$'), '');
    if (!domain) {
      throw new Error('上传域名缺失');
    }
    return 'https://' + domain + '/' + objectKey;
  }

  function uploadImageToOss(file, root) {
    return ensureGuestToken()
      .then(function (token) { return getUploadCredential(token, root); })
      .then(function (credential) {
        if (!credential) throw new Error('Falta la autorización de carga');
        var objectKey = makeObjectKey(credential, file);
        if (credential.provider === 'rustfs') {
          var grant = credential.postPolicy;
          if (!grant || !grant.url || !grant.fields || !grant.fields.policy) {
            throw new Error('Falta la autorización de carga');
          }
          var body = new FormData();
          Object.keys(grant.fields).forEach(function (name) {
            body.append(name, grant.fields[name]);
          });
          body.append('key', objectKey);
          body.append('Content-Type', file.type || 'application/octet-stream');
          body.append('file', file);
          return fetch(grant.url, { method: 'POST', body: body }).then(function (response) {
            if (!response.ok) throw new Error('Error de carga HTTP ' + response.status);
            return buildPublicUrl(credential, objectKey);
          });
        }
        return loadCosSdk().then(function (COS) {
          var region = String(credential.region || credential.endpoint || '');
          if (!region) throw new Error('上传凭证缺少 region');
          var client = new COS({
            SecretId: credential.accessKeyId,
            SecretKey: credential.accessKeySecret,
            SecurityToken: credential.securityToken
          });
          return new Promise(function (resolve, reject) {
            client.putObject(
              { Bucket: credential.bucket, Region: region, Key: objectKey, Body: file },
              function (err) {
                if (err) reject(err);
                else resolve(buildPublicUrl(credential, objectKey));
              }
            );
          });
        });
      });
  }

  function submitForm(templateId, formData) {
    var existing = getViewerToken();
    if (existing) {
      return fetchJson('/viewer-form/submit', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': existing
        },
        body: JSON.stringify({ formTemplateId: templateId, formData: formData })
      });
    }
    return ensureGuestToken().then(function (token) {
      return fetchJson('/viewer-form/submit', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify({ formTemplateId: templateId, formData: formData })
      });
    });
  }

  function decodeSchema(raw) {
    if (!raw) return null;
    try {
      var json = decodeURIComponent(raw);
      var obj = JSON.parse(json);
      if (obj && Array.isArray(obj.fields)) return obj;
    } catch (e) {}
    return null;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function fieldWrap(labelText, control) {
    var w = el('div', 'cp-viewer-form__field', null);
    var lab = el('label', 'cp-viewer-form__label', labelText);
    w.appendChild(lab);
    w.appendChild(control);
    return w;
  }

  function buildControl(field) {
    var key = field.fieldKey || '';
    var ph = field.placeholder || '';
    var req = !!field.required;
    var t = field.fieldType || 'text';

    if (t === 'textarea') {
      var ta = document.createElement('textarea');
      ta.className = 'cp-viewer-form__input cp-viewer-form__textarea';
      ta.name = key;
      ta.setAttribute('rows', '4');
      if (ph) ta.setAttribute('placeholder', ph);
      if (req) ta.setAttribute('aria-required', 'true');
      return ta;
    }

    if (t === 'radio' && field.options && field.options.length) {
      var box = el('div', 'cp-viewer-form__options', null);
      field.options.forEach(function (opt, idx) {
        var id = key + '_' + idx;
        var row = el('label', 'cp-viewer-form__radio-row', null);
        var inp = document.createElement('input');
        inp.type = 'radio';
        inp.name = key;
        inp.value = opt;
        inp.id = id;
        if (req && idx === 0) inp.setAttribute('aria-required', 'true');
        var span = el('span', null, opt);
        row.appendChild(inp);
        row.appendChild(span);
        box.appendChild(row);
      });
      return box;
    }

    if (t === 'checkbox' && field.options && field.options.length) {
      var cbox = el('div', 'cp-viewer-form__options', null);
      field.options.forEach(function (opt, idx) {
        var id = key + '_' + idx;
        var row = el('label', 'cp-viewer-form__check-row', null);
        var inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.name = key;
        inp.value = opt;
        inp.id = id;
        var span = el('span', null, opt);
        row.appendChild(inp);
        row.appendChild(span);
        cbox.appendChild(row);
      });
      return cbox;
    }

    if (t === 'image') {
      var box = el('div', 'cp-viewer-form__image-upload', null);
      box.setAttribute('data-field-key', key);
      var list = el('div', 'cp-viewer-form__image-list', null);
      list.setAttribute('data-image-list', '');
      var add = el('button', 'cp-viewer-form__image-add', COPY.uploadImage);
      add.type = 'button';
      add.setAttribute('data-image-add', '');
      var input = document.createElement('input');
      input.type = 'file';
      input.setAttribute('accept', 'image/jpeg,image/jpg,image/png,image/webp');
      input.setAttribute('hidden', 'hidden');
      input.setAttribute('data-image-input', '');
      box.appendChild(list);
      box.appendChild(add);
      box.appendChild(input);
      return box;
    }

    if (t === 'region') {
      var r = document.createElement('input');
      r.type = 'text';
      r.className = 'cp-viewer-form__input';
      r.name = key;
      r.setAttribute('placeholder', ph || COPY.regionPh);
      if (req) r.setAttribute('aria-required', 'true');
      return r;
    }

    var input = document.createElement('input');
    input.className = 'cp-viewer-form__input';
    input.name = key;
    if (t === 'phone') input.type = 'tel';
    else if (t === 'email') input.type = 'email';
    else input.type = 'text';
    if (ph) input.setAttribute('placeholder', ph);
    if (field.maxLength) input.maxLength = field.maxLength;
    if (req) input.setAttribute('aria-required', 'true');
    return input;
  }

  var imageStore = {};

  function renderImageList(root, key) {
    var wrap = root.querySelector('.cp-viewer-form__image-upload[data-field-key="' + key + '"]');
    if (!wrap) return;
    var listEl = wrap.querySelector('[data-image-list]');
    if (!listEl) return;
    var values = imageStore[key] || [];
    listEl.innerHTML = '';
    values.forEach(function (url, idx) {
      var item = el('div', 'cp-viewer-form__image-item', null);
      var img = document.createElement('img');
      img.src = url;
      var del = el('button', 'cp-viewer-form__image-del', '×');
      del.type = 'button';
      del.addEventListener('click', function () {
        values.splice(idx, 1);
        imageStore[key] = values.slice();
        renderImageList(root, key);
      });
      item.appendChild(img);
      item.appendChild(del);
      listEl.appendChild(item);
    });
  }

  function bindImageUpload(field, root) {
    var key = field.fieldKey || '';
    if (!key) return;
    if (!imageStore[key]) imageStore[key] = [];
    var wrap = root.querySelector('.cp-viewer-form__image-upload[data-field-key="' + key + '"]');
    if (!wrap) return;
    var add = wrap.querySelector('[data-image-add]');
    var input = wrap.querySelector('[data-image-input]');
    if (!add || !input) return;
    add.addEventListener('click', function () {
      input.click();
    });
    input.addEventListener('change', function () {
      var files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      add.disabled = true;
      var prevText = add.textContent;
      add.textContent = COPY.uploading;
      Promise.all(
        files.map(function (file) {
          return uploadImageToOss(file, root);
        })
      )
        .then(function (urls) {
          imageStore[key] = (imageStore[key] || []).concat(urls.filter(Boolean));
          renderImageList(root, key);
        })
        .catch(function () {})
        .finally(function () {
          add.disabled = false;
          add.textContent = prevText || COPY.uploadImage;
        });
    });
    renderImageList(root, key);
  }

  function collectValue(field, root) {
    var key = field.fieldKey;
    var t = field.fieldType || 'text';

    if (t === 'checkbox' && field.options && field.options.length) {
      var checked = root.querySelectorAll(
        'input[type="checkbox"][name="' + key + '"]:checked'
      );
      var arr = [];
      checked.forEach(function (c) {
        arr.push(c.value);
      });
      return arr;
    }

    if (t === 'radio' && field.options && field.options.length) {
      var sel = root.querySelector('input[type="radio"][name="' + key + '"]:checked');
      return sel ? sel.value : '';
    }

    if (t === 'image') return imageStore[key] || [];

    var node = root.querySelector('[name="' + key + '"]');
    if (node && 'value' in node) return node.value;
    return '';
  }

  function validate(fields, root) {
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (!f.required) continue;
      var v = collectValue(f, root);
      if (v === '' || (Array.isArray(v) && v.length === 0)) {
        return f.fieldLabel || f.fieldKey || COPY.field;
      }
    }
    return '';
  }

  function renderForm(root) {
    var tid = parseInt(root.getAttribute('data-form-template-id') || '0', 10);
    var title = root.getAttribute('data-form-template-name') || COPY.registerTitle;
    var display = (root.getAttribute('data-form-display') || '').trim().toLowerCase();
    var isSheet = display === 'sheet';
    var schema = decodeSchema(root.getAttribute('data-form-schema') || '');
    root.innerHTML = '';

    if (!tid || !schema) {
      if (isSheet) {
        var prev0 = '';
        var shell0 = el('div', 'cp-viewer-form__sheet-shell', null);
        var openBtn0 = el('button', 'cp-viewer-form__sheet-trigger', COPY.fill);
        openBtn0.type = 'button';
        shell0.appendChild(openBtn0);
        var overlay0 = el('div', 'cp-viewer-form__sheet-overlay', null);
        overlay0.setAttribute('aria-hidden', 'true');
        var panel0 = el('div', 'cp-viewer-form__sheet-panel', null);
        var shead0 = el('div', 'cp-viewer-form__sheet-header', null);
        var back0 = el('button', 'cp-viewer-form__sheet-back', '←');
        back0.type = 'button';
        back0.setAttribute('aria-label', COPY.back);
        var stitle0 = el('span', 'cp-viewer-form__sheet-title', COPY.registerTitle);
        var sclose0 = el('button', 'cp-viewer-form__sheet-close', '×');
        sclose0.type = 'button';
        sclose0.setAttribute('aria-label', COPY.close);
        shead0.appendChild(back0);
        shead0.appendChild(stitle0);
        shead0.appendChild(sclose0);
        var sbody0 = el('div', 'cp-viewer-form__sheet-body', null);
        var emptyBox = el('div', 'cp-viewer-form__empty', null);
        emptyBox.style.textAlign = 'left';
        emptyBox.appendChild(el('strong', null, COPY.title));
        emptyBox.appendChild(
          document.createTextNode(COPY.emptyPublished)
        );
        sbody0.appendChild(emptyBox);
        panel0.appendChild(shead0);
        panel0.appendChild(sbody0);
        overlay0.appendChild(panel0);
        shell0.appendChild(overlay0);
        root.appendChild(shell0);
        function close0() {
          overlay0.classList.remove('is-open');
          overlay0.setAttribute('aria-hidden', 'true');
          try {
            document.body.style.overflow = prev0 || '';
          } catch (e2) {}
        }
        function open0() {
          overlay0.classList.add('is-open');
          overlay0.setAttribute('aria-hidden', 'false');
          try {
            prev0 = document.body.style.overflow || '';
            document.body.style.overflow = 'hidden';
          } catch (e3) {}
        }
        openBtn0.addEventListener('click', function (ev) {
          ev.stopPropagation();
          open0();
        });
        back0.addEventListener('click', function (ev) {
          ev.stopPropagation();
          close0();
        });
        sclose0.addEventListener('click', function (ev) {
          ev.stopPropagation();
          close0();
        });
        overlay0.addEventListener('click', function (ev) {
          if (ev.target === overlay0) close0();
        });
        return;
      }
      var ph = el('div', 'cp-viewer-form__empty', null);
      ph.appendChild(el('strong', null, COPY.title));
      ph.appendChild(document.createTextNode(COPY.emptyPublished));
      root.appendChild(ph);
      return;
    }

    var fields = schema.fields || [];
    imageStore = {};
    var prevOverflow = '';

    var formEl = el('form', 'cp-viewer-form__form', null);
    formEl.setAttribute('novalidate', 'novalidate');

    fields.forEach(function (field) {
      var labelText = (field.fieldLabel || field.fieldKey || '') + (field.required ? ' *' : '');
      var ctrl = buildControl(field);
      formEl.appendChild(fieldWrap(labelText, ctrl));
    });

    fields.forEach(function (field) {
      if (field.fieldType === 'image') {
        bindImageUpload(field, formEl);
      }
    });

    var err = el('div', 'cp-viewer-form__error', null);
    err.setAttribute('role', 'alert');
    err.style.display = 'none';
    formEl.appendChild(err);

    var actions = el('div', 'cp-viewer-form__actions', null);
    var btn = el('button', 'cp-viewer-form__submit', COPY.submit);
    btn.type = 'button';
    actions.appendChild(btn);
    formEl.appendChild(actions);

    function closeSheet() {
      if (!isSheet) return;
      var ov = root.querySelector('.cp-viewer-form__sheet-overlay');
      if (ov) {
        ov.classList.remove('is-open');
        ov.setAttribute('aria-hidden', 'true');
      }
      try {
        document.body.style.overflow = prevOverflow || '';
      } catch (e0) {}
    }

    function openSheet() {
      var ov = root.querySelector('.cp-viewer-form__sheet-overlay');
      if (ov) {
        ov.classList.add('is-open');
        ov.setAttribute('aria-hidden', 'false');
      }
      try {
        prevOverflow = document.body.style.overflow || '';
        document.body.style.overflow = 'hidden';
      } catch (e1) {}
    }

    function wireSubmit(successHost) {
      btn.addEventListener('click', function () {
        err.style.display = 'none';
        err.textContent = '';
        var miss = validate(fields, formEl);
        if (miss) {
          err.textContent = COPY.pleaseFill + miss;
          err.style.display = 'block';
          return;
        }
        btn.disabled = true;
        var prev = btn.textContent;
        btn.textContent = COPY.submitting;
        var data = {};
        fields.forEach(function (f) {
          data[f.fieldKey] = collectValue(f, formEl);
        });
        submitForm(tid, data)
          .then(function () {
            try {
              window.dispatchEvent(
                new CustomEvent('cuplayer:viewer-form-submit-success')
              );
            } catch (e) {}
            successHost.innerHTML = '';
            var ok = el('div', 'cp-viewer-form__success', null);
            ok.appendChild(el('div', 'cp-viewer-form__success-title', COPY.submitOk));
            ok.appendChild(
              el('div', 'cp-viewer-form__success-desc', COPY.submitThanks)
            );
            successHost.appendChild(ok);
          })
          .catch(function (e) {
            err.textContent = (e && e.message) || COPY.submitFail;
            err.style.display = 'block';
            btn.disabled = false;
            btn.textContent = prev;
          });
      });
    }

    if (!isSheet) {
      var host = el('div', 'cp-viewer-form__panel', null);
      var head = el('div', 'cp-viewer-form__head', null);
      head.appendChild(el('div', 'cp-viewer-form__title', title));
      head.appendChild(
        el('div', 'cp-viewer-form__subtitle', COPY.subtitle)
      );
      host.appendChild(head);
      host.appendChild(formEl);
      root.appendChild(host);
      wireSubmit(host);
      return;
    }

    var shell = el('div', 'cp-viewer-form__sheet-shell', null);
    var openBtn = el('button', 'cp-viewer-form__sheet-trigger', COPY.fill);
    openBtn.type = 'button';
    shell.appendChild(openBtn);

    var overlay = el('div', 'cp-viewer-form__sheet-overlay', null);
    overlay.setAttribute('aria-hidden', 'true');
    var panel = el('div', 'cp-viewer-form__sheet-panel', null);
    var shead = el('div', 'cp-viewer-form__sheet-header', null);
    var back = el('button', 'cp-viewer-form__sheet-back', '←');
    back.type = 'button';
    back.setAttribute('aria-label', COPY.back);
    var stitle = el('span', 'cp-viewer-form__sheet-title', title);
    var sclose = el('button', 'cp-viewer-form__sheet-close', '×');
    sclose.type = 'button';
    sclose.setAttribute('aria-label', COPY.close);
    shead.appendChild(back);
    shead.appendChild(stitle);
    shead.appendChild(sclose);
    var sbody = el('div', 'cp-viewer-form__sheet-body', null);
    sbody.appendChild(
      el('div', 'cp-viewer-form__sheet-body-intro', COPY.subtitle)
    );
    sbody.appendChild(formEl);
    panel.appendChild(shead);
    panel.appendChild(sbody);
    overlay.appendChild(panel);
    shell.appendChild(overlay);
    root.appendChild(shell);

    openBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      openSheet();
    });
    back.addEventListener('click', function (ev) {
      ev.stopPropagation();
      closeSheet();
    });
    sclose.addEventListener('click', function (ev) {
      ev.stopPropagation();
      closeSheet();
    });
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) closeSheet();
    });

    wireSubmit(sbody);
  }

  function initAll() {
    document.querySelectorAll(ROOT_SEL).forEach(function (node) {
      renderForm(node);
    });
  }

  window.__cpOpenRouteBoundViewerForm = function (navNode) {
    if (!navNode || !navNode.getAttribute) return false;
    var tid = parseInt(navNode.getAttribute('data-route-form-template-id') || '0', 10);
    var name = navNode.getAttribute('data-route-form-template-name') || '';
    var schema = navNode.getAttribute('data-route-form-schema') || '';
    if (!tid || !schema) return false;
    var hostId = '__cp_route_viewer_form_host';
    var host = document.getElementById(hostId);
    if (!host) {
      host = document.createElement('section');
      host.id = hostId;
      document.body.appendChild(host);
    }
    host.setAttribute('data-gjs-type', TYPE);
    host.setAttribute('class', 'cp-viewer-form ' + ROUTE_PROXY);
    host.setAttribute('data-form-template-id', String(tid));
    host.setAttribute('data-form-template-name', name);
    host.setAttribute('data-form-schema', schema);
    host.setAttribute('data-form-display', 'sheet');
    renderForm(host);
    var trig = host.querySelector('.cp-viewer-form__sheet-trigger');
    if (trig && trig.click) trig.click();
    return true;
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
</script>`;
}

export function polyvViewerFormPlugin(editor: any) {
  editor.DomComponents.addType(VIEWER_FORM_TYPE, {
    isComponent(el: HTMLElement | undefined) {
      if (!el || typeof el.getAttribute !== 'function') return false;
      if (el.getAttribute('data-gjs-type') === VIEWER_FORM_TYPE) return true;
      return el.classList?.contains(POLYV_VIEWER_FORM_CLASS) ?? false;
    },
    model: {
      defaults() {
        return {
          tagName: 'section',
          droppable: false,
          attributes: {
            class:
              'custom-page-preset-section cp-theme-block ' +
              POLYV_VIEWER_FORM_CLASS,
            'data-gjs-type': VIEWER_FORM_TYPE,
            'data-form-template-id': '',
            'data-form-template-name': '',
            'data-form-schema': '',
            'data-form-display': ''
          },
          style: {
            padding: '18px 16px',
            'border-radius': 'var(--cp-theme-radius-md)',
            background: 'var(--cp-theme-surface)',
            border: '1px solid var(--cp-theme-border)',
            'box-shadow': 'var(--cp-theme-shadow-sm)'
          }
        };
      }
    },
    view: {
      events: {
        dblclick: 'onDblclick',
        'mousedown [data-cp-viewer-form-editor] input': 'stopCanvasBubble',
        'mousedown [data-cp-viewer-form-editor] textarea': 'stopCanvasBubble',
        'mousedown [data-cp-viewer-form-editor] select': 'stopCanvasBubble',
        'mousedown [data-cp-viewer-form-editor] button': 'stopCanvasBubble',
        'mousedown [data-cp-viewer-form-editor] label': 'stopCanvasBubble',
        'click [data-cp-viewer-form-editor] [data-cp-sheet-open]':
          'onEditorSheetOpen',
        'click [data-cp-viewer-form-editor] [data-cp-sheet-overlay]':
          'onEditorSheetOverlayClick',
        'click [data-cp-viewer-form-editor] [data-cp-sheet-back]':
          'onEditorSheetClose',
        'click [data-cp-viewer-form-editor] [data-cp-sheet-close]':
          'onEditorSheetClose',
        'click [data-cp-viewer-form-editor] [data-image-add]':
          'onEditorImageAddClick',
        'change [data-cp-viewer-form-editor] [data-image-input]':
          'onEditorImageInputChange',
        'click [data-cp-viewer-form-editor] [data-image-del]':
          'onEditorImageDeleteClick'
      },
      init(this: any) {
        const model = this.model;
        const applySheetHostStyle = () => {
          const attrs = model.getAttributes?.() || {};
          const sheet =
            String(attrs['data-form-display'] || '')
              .trim()
              .toLowerCase() === 'sheet';
          if (sheet && typeof model.setStyle === 'function') {
            model.setStyle({
              padding: '0',
              margin: '0',
              border: 'none',
              background: 'transparent',
              'box-shadow': 'none',
              'border-radius': '0'
            });
          }
        };
        const rerender = () => {
          applySheetHostStyle();
          refreshViewerFormEditorPreview(model);
        };
        this.__imageValues = {};
        this.listenTo?.(model, 'change:attributes', rerender);
        requestAnimationFrame(rerender);
      },
      ensureEditorImageValues(this: any, key: string): string[] {
        if (!this.__imageValues) {
          this.__imageValues = {};
        }
        if (!Array.isArray(this.__imageValues[key])) {
          this.__imageValues[key] = [];
        }
        return this.__imageValues[key];
      },
      renderEditorImageList(this: any, key: string) {
        const root = this.el as HTMLElement | undefined;
        if (!root) return;
        const wrap = root.querySelector(
          `.cp-viewer-form__image-upload[data-field-key="${key}"]`
        );
        const list = wrap?.querySelector('[data-image-list]');
        if (!(list instanceof HTMLElement)) return;
        const values = this.ensureEditorImageValues(key);
        list.innerHTML = '';
        values.forEach((url: string, index: number) => {
          const item = document.createElement('div');
          item.className = 'cp-viewer-form__image-item';
          const img = document.createElement('img');
          img.src = url;
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'cp-viewer-form__image-del';
          del.setAttribute('data-image-del', key);
          del.setAttribute('data-image-index', String(index));
          del.textContent = '×';
          item.appendChild(img);
          item.appendChild(del);
          list.appendChild(item);
        });
      },
      stopCanvasBubble(this: any, e: MouseEvent) {
        e.stopPropagation();
      },
      onEditorSheetOpen(this: any, e: MouseEvent) {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        const wrap = (this.el as HTMLElement | undefined)?.querySelector?.(
          '[data-cp-viewer-form-editor]'
        );
        if (!wrap) return;
        requestAnimationFrame(() => {
          wrap
            .querySelector('[data-cp-sheet-overlay]')
            ?.classList.add('is-open');
        });
      },
      onEditorSheetClose(this: any) {
        const wrap = (this.el as HTMLElement | undefined)?.querySelector?.(
          '[data-cp-viewer-form-editor]'
        );
        if (!wrap) return;
        wrap
          .querySelector('[data-cp-sheet-overlay]')
          ?.classList.remove('is-open');
      },
      onEditorSheetOverlayClick(this: any, e: MouseEvent) {
        if (e.target !== e.currentTarget) return;
        this.onEditorSheetClose();
      },
      onEditorImageAddClick(this: any, e: MouseEvent) {
        const trigger = e.target as HTMLElement | null;
        const wrap = trigger?.closest('.cp-viewer-form__image-upload');
        const input = wrap?.querySelector('[data-image-input]') as
          | HTMLInputElement
          | undefined;
        input?.click();
      },
      async onEditorImageInputChange(this: any, e: Event) {
        const input = e.target as HTMLInputElement | null;
        const wrap = input?.closest('.cp-viewer-form__image-upload');
        const key = wrap?.getAttribute('data-field-key') || '';
        const files = Array.from(input?.files || []);
        if (input) input.value = '';
        if (!key || !files.length) return;
        const values = this.ensureEditorImageValues(key);
        const readAsDataUrl = (file: File) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () =>
              reject(reader.error || new Error('读取图片失败'));
            reader.readAsDataURL(file);
          });
        try {
          const urls = await Promise.all(files.map(readAsDataUrl));
          values.push(...urls.filter(Boolean));
          this.renderEditorImageList(key);
        } catch (_err) {}
      },
      onEditorImageDeleteClick(this: any, e: MouseEvent) {
        const btn = e.target as HTMLElement | null;
        const key = btn?.getAttribute('data-image-del') || '';
        const idx = Number(btn?.getAttribute('data-image-index'));
        if (!key || !Number.isFinite(idx)) return;
        const values = this.ensureEditorImageValues(key);
        values.splice(idx, 1);
        this.renderEditorImageList(key);
      },
      onDblclick(this: any, e?: MouseEvent) {
        const t = e?.target as HTMLElement | undefined;
        const attrs = this.model?.getAttributes?.() || {};
        const sheetMode =
          String(attrs['data-form-display'] || '')
            .trim()
            .toLowerCase() === 'sheet';
        const onSheetOpenTrigger = !!t?.closest?.('[data-cp-sheet-open]');
        if (t?.closest?.('[data-cp-viewer-form-editor]')) {
          const inControl = t.closest('input, textarea, select, button');
          if (inControl && !(sheetMode && onSheetOpenTrigger)) return;
        }
        e?.preventDefault?.();
        e?.stopPropagation?.();
        editor.runCommand('open-viewer-form-dialog', { component: this.model });
      }
    }
  });
}
