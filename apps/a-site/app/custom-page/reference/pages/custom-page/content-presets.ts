import manifestJson from './content-presets-manifest.json' with { type: 'json' };
import presetPackZhCN from '../../intl/locales/custom_page_presets/packs/zh_CN.json' with { type: 'json' };

export type PresetTranslator = (
  key: string,
  params?: Record<string, string | number>
) => string;

export type PresetTabKey =
  | 'title'
  | 'content'
  | 'image'
  | 'route'
  | 'bottomNav'
  | 'line'
  | 'video'
  | 'column'
  | 'category'
  | 'formCollection'
  | 'qrcode';

export interface EditorPresetItem {
  id: string;
  name: string;
  previewTitle: string;
  previewText: string;
  html: string;
  themeId?: string;
}

/** Options for `buildAllPresetArrays` / `buildPresetRow`. */
export interface BuildPresetArraysOptions {
  /**
   * When `en_US` / `ko_KR` / `ja_JP`, sidebar list fields `name` /
   * `previewTitle` / `previewText` that still contain Han after `t()` get
   * readable fallbacks. Preset **preview HTML** in the sidebar stays the pack
   * markup (may still show Chinese inside the thumbnail until packs are fully
   * translated). `zh_TW` is not rewritten.
   */
  locale?: string;
}

type ManifestJson = typeof manifestJson;
type PresetPack = typeof presetPackZhCN;

const manifest = manifestJson as ManifestJson;

/** Default bottom-nav tab icons (data URIs). */
export const defaultIcons = {
  home: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/%3E%3Cpolyline points='9 22 9 12 15 12 15 22'/%3E%3C/svg%3E",
  product:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Crect x='2' y='7' width='20' height='14' rx='2'/%3E%3Cpath d='M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16'/%3E%3C/svg%3E",
  service:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='10'/%3E%3Cline x1='12' y1='16' x2='12' y2='12'/%3E%3Cline x1='12' y1='8' x2='12.01' y2='8'/%3E%3C/svg%3E",
  content:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/%3E%3Cpolyline points='14 2 14 8 20 8'/%3E%3Cline x1='16' y1='13' x2='8' y2='13'/%3E%3Cline x1='16' y1='17' x2='8' y2='17'/%3E%3Cpolyline points='10 9 9 9 8 9'/%3E%3C/svg%3E",
  resource:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'/%3E%3Cpolyline points='7 10 12 15 17 10'/%3E%3Cline x1='12' y1='15' x2='12' y2='3'/%3E%3C/svg%3E",
  contact:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='M21 15a4 4 0 0 1-4 4H7l-4 4v-6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8z' transform='translate(1 -1)'/%3E%3C/svg%3E"
} as const;

export const QR_PLACEHOLDER_SRC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='white'/><g fill='%23111'><path d='M8 8h22v22H8zM70 8h22v22H70zM8 70h22v22H8z'/><path fill='white' d='M12 12h14v14H12zM74 12h14v14H74zM12 74h14v14H12z'/><path d='M15 15h8v8H15zM77 15h8v8H77zM15 77h8v8H15z'/><path d='M38 12h4v4H38zM48 12h4v4H48zM58 12h4v4H58zM38 20h4v4H38zM50 20h4v4H50zM62 20h4v4H62zM12 38h4v4H12zM24 38h4v4H24zM34 38h4v4H34zM44 38h4v4H44zM54 38h4v4H54zM66 38h4v4H66zM78 38h4v4H78zM16 46h4v4H16zM28 46h4v4H28zM40 46h4v4H40zM50 46h4v4H50zM62 46h4v4H62zM74 46h4v4H74zM82 46h4v4H82zM12 54h4v4H12zM24 54h4v4H24zM36 54h4v4H36zM46 54h4v4H46zM58 54h4v4H58zM68 54h4v4H68zM80 54h4v4H80zM18 62h4v4H18zM30 62h4v4H30zM42 62h4v4H42zM52 62h4v4H52zM64 62h4v4H64zM76 62h4v4H76zM86 62h4v4H86zM38 74h4v4H38zM48 74h4v4H48zM60 74h4v4H60zM72 74h4v4H72zM84 74h4v4H84zM40 82h4v4H40zM52 82h4v4H52zM64 82h4v4H64zM76 82h4v4H76z'/></g></svg>";

const TAB_TO_MANIFEST: Record<PresetTabKey, keyof ManifestJson> = {
  title: 'titlePresets',
  content: 'contentPresets',
  image: 'imagePresets',
  route: 'routePresets',
  line: 'linePresets',
  video: 'videoPresets',
  column: 'columnPresets',
  bottomNav: 'bottomNavPresets',
  category: 'categoryPresets',
  formCollection: 'formCollectionPresets',
  qrcode: 'qrcodePresets'
};

function nestedGet(obj: unknown, path: string): unknown {
  const keys = path.split('.');
  let cur: unknown = obj;
  for (const k of keys) {
    if (cur && typeof cur === 'object' && k in (cur as object)) {
      cur = (cur as Record<string, unknown>)[k];
    } else {
      return undefined;
    }
  }
  return cur;
}

function presetSlug(id: string): string {
  return id.replace(/-/g, '_');
}

function getZhPackItem(slug: string) {
  const items = (presetPackZhCN as PresetPack).custom_page_presets
    .items as Record<
    string,
    {
      name: string;
      previewTitle: string;
      previewText: string;
      html: string;
      exprSlots: string[];
    }
  >;
  return items[slug];
}

export function rehydratePresetHtml(
  htmlTpl: string,
  exprSlots: string[],
  ctx: { QR_PLACEHOLDER_SRC: string; defaultIcons: typeof defaultIcons }
): string {
  let result = htmlTpl;
  for (let i = 0; i < exprSlots.length; i++) {
    const expr = exprSlots[i];
    const fn = new Function(
      'QR_PLACEHOLDER_SRC',
      'defaultIcons',
      `"use strict"; return (${expr});`
    ) as (q: string, d: typeof defaultIcons) => unknown;
    const val = fn(ctx.QR_PLACEHOLDER_SRC, ctx.defaultIcons);
    result = result.split(`__CP_EXPR_${i}__`).join(String(val ?? ''));
  }
  return result;
}

function containsCjk(s: string): boolean {
  return typeof s === 'string' && /[\u4e00-\u9fff]/.test(s);
}

/** English sidebar label when `en_US` packs still ship zh copy for this preset. */
function asciiPresetSidebarLabelFromId(presetId: string): string {
  const parts = presetId.split('-');
  const words: string[] = [];
  for (const part of parts) {
    if (!part) continue;
    if (/^\d+$/.test(part)) {
      words.push(String(parseInt(part, 10)));
    } else {
      words.push(part.charAt(0).toUpperCase() + part.slice(1));
    }
  }
  return words.join(' ');
}

const EN_SIDEBAR_PREVIEW_TEXT_FALLBACK =
  'Layout block — click to add it to the canvas.';

const SIDEBAR_STRIP_HAN_LOCALES = new Set(['en_US', 'es_ES', 'ko_KR', 'ja_JP']);

const SIDEBAR_PREVIEW_TEXT_FALLBACK_BY_LOCALE: Record<string, string> = {
  en_US: EN_SIDEBAR_PREVIEW_TEXT_FALLBACK,
  es_ES: 'Bloque de diseño — haz clic para añadirlo al lienzo.',
  ko_KR: '레이아웃 블록 — 클릭하면 캔버스에 추가됩니다.',
  ja_JP: 'レイアウトブロック — クリックしてキャンバスに追加します。'
};

export function buildPresetRow(
  id: string,
  t: PresetTranslator,
  opts?: BuildPresetArraysOptions
): EditorPresetItem {
  const slug = presetSlug(id);
  const zhItem = getZhPackItem(slug);
  if (!zhItem) {
    throw new Error(
      `[content-presets] Missing locale pack item: ${slug} (${id})`
    );
  }
  const base = `custom_page_presets.items.${slug}`;
  const stripHan = opts?.locale && SIDEBAR_STRIP_HAN_LOCALES.has(opts.locale);
  const previewTextFallback =
    (opts?.locale && SIDEBAR_PREVIEW_TEXT_FALLBACK_BY_LOCALE[opts.locale]) ||
    EN_SIDEBAR_PREVIEW_TEXT_FALLBACK;

  const pick = (
    field: 'name' | 'previewTitle' | 'previewText' | 'html'
  ): string => {
    const key = `${base}.${field}`;
    const v = t(key);
    let chosen: string = typeof v === 'string' && v !== key ? v : zhItem[field];
    if (
      stripHan &&
      containsCjk(chosen) &&
      (field === 'name' || field === 'previewTitle' || field === 'previewText')
    ) {
      if (field === 'previewText') {
        chosen = previewTextFallback;
      } else {
        chosen = asciiPresetSidebarLabelFromId(id);
      }
    }
    return chosen;
  };
  const ctx = { QR_PLACEHOLDER_SRC, defaultIcons };
  const name = pick('name');
  const previewTitle = pick('previewTitle');
  const previewText = pick('previewText');
  const htmlRaw = pick('html');
  const html = rehydratePresetHtml(htmlRaw, zhItem.exprSlots || [], ctx);
  return {
    id,
    name,
    previewTitle,
    previewText,
    html
  };
}

export function buildAllPresetArrays(
  t: PresetTranslator,
  opts?: BuildPresetArraysOptions
): Record<PresetTabKey, EditorPresetItem[]> {
  const out = {} as Record<PresetTabKey, EditorPresetItem[]>;
  (Object.keys(TAB_TO_MANIFEST) as PresetTabKey[]).forEach((tab) => {
    const mk = TAB_TO_MANIFEST[tab];
    const ids = (manifest as Record<string, string[]>)[mk as string] as
      | string[]
      | undefined;
    out[tab] = (ids || []).map((id) => buildPresetRow(id, t, opts));
  });
  return out;
}

/** zh_CN pack + identity translator — for Node scripts and tests (no Pinia). */
export function buildStaticZhPresetGroups(): Record<
  PresetTabKey,
  EditorPresetItem[]
> {
  return buildAllPresetArrays((key) => {
    const v = nestedGet(presetPackZhCN, key);
    return typeof v === 'string' ? v : key;
  });
}

const STATIC = buildStaticZhPresetGroups();

export const contentPresets = STATIC.content;
export const titlePresets = STATIC.title;
export const imagePresets = STATIC.image;
export const routePresets = STATIC.route;
export const linePresets = STATIC.line;
export const videoPresets = STATIC.video;
export const columnPresets = STATIC.column;
export const bottomNavPresets = STATIC.bottomNav;
export const categoryPresets = STATIC.category;
export const formCollectionPresets = STATIC.formCollection;
export const qrcodePresets = STATIC.qrcode;
