import {
  buildAllPresetArrays,
  buildStaticZhPresetGroups,
  type BuildPresetArraysOptions,
  type EditorPresetItem,
  type PresetTabKey
} from './content-presets.ts';

export type {
  PresetTabKey,
  EditorPresetItem,
  BuildPresetArraysOptions
} from './content-presets.ts';

export interface PresetTab {
  key: PresetTabKey;
  label: string;
}

export interface ThemePreset {
  id: string;
  label: string;
  primary: string;
  primarySoft: string;
  textStrong: string;
  textMuted: string;
  border: string;
  surface: string;
  canvasBg: string;
}

/** 可编辑的主题色板字段（不含 id / label） */
export type ThemeColorKey =
  | 'primary'
  | 'primarySoft'
  | 'textStrong'
  | 'textMuted'
  | 'border'
  | 'surface'
  | 'canvasBg';

export type ThemeTokens = Pick<ThemePreset, ThemeColorKey>;

export const THEME_COLOR_KEYS: ThemeColorKey[] = [
  'primary',
  'primarySoft',
  'textStrong',
  'textMuted',
  'border',
  'surface',
  'canvasBg'
];

/** 侧栏主题弹层中展示的色值项（labelKey → `t('custom_page_editor.' + labelKey)`） */
export const THEME_COLOR_FIELDS: ReadonlyArray<{
  key: ThemeColorKey;
  labelKey: string;
}> = [
  { key: 'primary', labelKey: 'theme_token_primary' },
  { key: 'primarySoft', labelKey: 'theme_token_primary_soft' },
  { key: 'textStrong', labelKey: 'theme_token_text_strong' },
  { key: 'textMuted', labelKey: 'theme_token_text_muted' },
  { key: 'border', labelKey: 'theme_token_border' },
  { key: 'surface', labelKey: 'theme_token_surface' },
  { key: 'canvasBg', labelKey: 'theme_token_canvas_bg' }
];

export const PRESET_TAB_KEYS = [
  'title',
  'content',
  'image',
  'route',
  'bottomNav',
  'line',
  'video',
  'column',
  'category',
  'formCollection',
  'qrcode'
] as const satisfies readonly PresetTabKey[];

/** 超级二维码编辑器左侧预设栏默认 tab（产品：创建二维码进入时优先视频） */
export const DEFAULT_PRESET_TAB: PresetTabKey = 'video';

/** 占位 label（仅 key）；侧栏请用 `getPresetTabs(t)` */
export const PRESET_TABS: PresetTab[] = PRESET_TAB_KEYS.map((key) => ({
  key,
  label: key
}));

export function getPresetTabs(
  t: (key: string, params?: Record<string, string | number>) => string
): PresetTab[] {
  return PRESET_TAB_KEYS.map((key) => ({
    key,
    label: t(`custom_page_presets.tabs.${key}`)
  }));
}

export const THEMES: ThemePreset[] = [
  {
    id: 'ocean',
    label: '海盐蓝',
    primary: '#2f80ed',
    primarySoft: '#ebf3fe',
    textStrong: '#1e3a5f',
    textMuted: '#687e96',
    border: '#d0e1f9',
    surface: '#ffffff',
    canvasBg: '#f2f7fd'
  },
  {
    id: 'forest',
    label: '青岚绿',
    primary: '#10b981',
    primarySoft: '#ecfdf5',
    textStrong: '#064e3b',
    textMuted: '#64748b',
    border: '#a7f3d0',
    surface: '#ffffff',
    canvasBg: '#f0fdf4'
  },
  {
    id: 'gold',
    label: '鎏金橙',
    primary: '#f59e0b',
    primarySoft: '#fffbeb',
    textStrong: '#78350f',
    textMuted: '#78716c',
    border: '#fde68a',
    surface: '#ffffff',
    canvasBg: '#fffbeb'
  },
  {
    id: 'rose',
    label: '蔷薇粉',
    primary: '#ec4899',
    primarySoft: '#fdf2f8',
    textStrong: '#831843',
    textMuted: '#9ca3af',
    border: '#fbcfe8',
    surface: '#ffffff',
    canvasBg: '#fdf2f8'
  },
  {
    id: 'violet',
    label: '丁香紫',
    primary: '#8b5cf6',
    primarySoft: '#f5f3ff',
    textStrong: '#4c1d95',
    textMuted: '#6b7280',
    border: '#ddd6fe',
    surface: '#ffffff',
    canvasBg: '#f5f3ff'
  },
  {
    id: 'cyan',
    label: '琉璃青',
    primary: '#06b6d4',
    primarySoft: '#ecfeff',
    textStrong: '#164e63',
    textMuted: '#64748b',
    border: '#a5f3fc',
    surface: '#ffffff',
    canvasBg: '#ecfeff'
  },
  {
    id: 'red',
    label: '中国红',
    primary: '#ef4444',
    primarySoft: '#fef2f2',
    textStrong: '#7f1d1d',
    textMuted: '#9ca3af',
    border: '#fecaca',
    surface: '#ffffff',
    canvasBg: '#fef2f2'
  },
  {
    id: 'white',
    label: '极简白',
    primary: '#171717',
    primarySoft: '#f4f4f5',
    textStrong: '#171717',
    textMuted: '#737373',
    border: '#e5e5e5',
    surface: '#ffffff',
    canvasBg: '#f9fafb'
  }
];

export const DEFAULT_THEME_ID = THEMES[0].id;

/**
 * Design system tokens — shared across all themes, independent of primary color.
 * Injected alongside theme tokens so every preset can reference them via inline `style`.
 *
 * - Elevation scale (3 tiers): sm 轻 / md 中 / lg 强
 * - Radius scale (4 tiers):   sm/md/lg + pill (胶囊)
 * - Warm accent palette:      金/浅金/柠黄，装饰性用途（不随主题色切换）
 */
const DESIGN_SYSTEM_TOKENS: ReadonlyArray<[string, string]> = [
  ['--cp-theme-shadow-sm', 'rgba(32, 63, 103, 0.06) 0px 4px 14px 0px'],
  ['--cp-theme-shadow-md', 'rgba(32, 63, 103, 0.08) 0px 6px 20px 0px'],
  ['--cp-theme-shadow-lg', 'rgba(32, 63, 103, 0.14) 0px 10px 28px 0px'],
  ['--cp-theme-radius-sm', '8px'],
  ['--cp-theme-radius-md', '12px'],
  ['--cp-theme-radius-lg', '14px'],
  ['--cp-theme-radius-pill', '999px'],
  ['--cp-theme-accent-warm', '#c2995f'],
  ['--cp-theme-accent-warm-soft', '#e6d5a9'],
  ['--cp-theme-accent-highlight', '#f7e562']
];

const themeTokenEntries = (theme: ThemePreset): [string, string][] => [
  ['--cp-theme-primary', theme.primary],
  ['--cp-theme-primary-soft', theme.primarySoft],
  ['--cp-theme-text-strong', theme.textStrong],
  ['--cp-theme-text-muted', theme.textMuted],
  ['--cp-theme-border', theme.border],
  ['--cp-theme-surface', theme.surface],
  ['--cp-theme-canvas-bg', theme.canvasBg],
  ...DESIGN_SYSTEM_TOKENS.map(([k, v]) => [k, v] as [string, string])
];

/**
 * 返回纯 CSS 变量对象，用于对话框/预览等**不在画布 iframe 内**的场景。
 *
 * 预设 HTML 大量引用 `var(--cp-theme-*)`，但这些变量只在 GrapesJS 画布
 * 的 body 作用域里被 `createThemeCssRule` 注入。在模版选择对话框里
 * 直接 v-html 插入 HTML 时，外层没有该作用域，变量会 fallback 到
 * `initial`，导致白字白底等问题。把这个对象 inline 绑到预览容器的
 * `:style` 上，变量就能正常向下级联，预览才能真实反映主题色。
 */
export const createThemeVarStyle = (
  theme: ThemePreset
): Record<string, string> => ({
  ...Object.fromEntries(themeTokenEntries(theme)),
  backgroundColor: 'var(--cp-theme-canvas-bg)'
});

export const createThemeStyle = (theme: ThemePreset): string =>
  themeTokenEntries(theme)
    .map(([key, value]) => `${key}: ${value}`)
    .join('; ');

export const createThemeCssRule = (
  theme: ThemePreset
): Record<string, string> =>
  Object.fromEntries([
    ...themeTokenEntries(theme),
    ['background-color', 'var(--cp-theme-canvas-bg)'],
    ['color', 'var(--cp-theme-text-strong)'],
    ['transition', 'background-color 0.2s ease']
  ]);

export const getThemeById = (themeId: string): ThemePreset =>
  THEMES.find((item) => item.id === themeId) || THEMES[0];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const normalizeThemeColorHex = (hex = ''): string => {
  const value = hex.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(value)) {
    return `#${value
      .split('')
      .map((char) => char + char)
      .join('')}`;
  }
  if (/^[0-9a-f]{6}$/.test(value)) {
    return `#${value}`;
  }
  return '';
};

/** 供 `<input type="color">` 使用的 #rrggbb，非法时回退 */
export const themeColorToInputValue = (hex: string): string =>
  normalizeThemeColorHex(hex) || '#000000';

const normalizeHex = normalizeThemeColorHex;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Hsl {
  h: number;
  s: number;
  l: number;
}

const hexToRgb = (hex: string): Rgb | null => {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const value = normalized.slice(1);
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16)
  };
};

const rgbToHex = ({ r, g, b }: Rgb): string =>
  `#${[r, g, b]
    .map((channel) => clamp(Math.round(channel), 0, 255).toString(16))
    .map((channel) => channel.padStart(2, '0'))
    .join('')}`;

const rgbToHsl = ({ r, g, b }: Rgb): Hsl => {
  const nr = r / 255;
  const ng = g / 255;
  const nb = b / 255;
  const max = Math.max(nr, ng, nb);
  const min = Math.min(nr, ng, nb);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l };
  }

  const s = delta / (1 - Math.abs(2 * l - 1));
  let h = 0;
  switch (max) {
    case nr:
      h = ((ng - nb) / delta) % 6;
      break;
    case ng:
      h = (nb - nr) / delta + 2;
      break;
    default:
      h = (nr - ng) / delta + 4;
      break;
  }
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
};

const hslToRgb = ({ h, s, l }: Hsl): Rgb => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hp >= 0 && hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const m = l - c / 2;
  return {
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255
  };
};

export const findThemeIdByPrimary = (primary = ''): string => {
  const normalized = normalizeHex(primary);
  if (!normalized) return '';
  return (
    THEMES.find(
      (theme) => normalizeHex(theme.primary).toLowerCase() === normalized
    )?.id || ''
  );
};

const getTextStrongFromPrimary = (primaryHex: string): string => {
  const rgb = hexToRgb(primaryHex);
  if (!rgb) return '#333333';
  const hsl = rgbToHsl(rgb);
  // 文字强调色：保持主色色相，降低饱和度，并将亮度固定在较暗范围以确保可读性
  return rgbToHex(
    hslToRgb({
      h: hsl.h,
      s: Math.min(hsl.s, 0.4),
      l: 0.2
    })
  );
};

const getTextMutedFromPrimary = (primaryHex: string): string => {
  const rgb = hexToRgb(primaryHex);
  if (!rgb) return '#666666';
  const hsl = rgbToHsl(rgb);
  // 次要文字色：饱和度更低，亮度适中
  return rgbToHex(
    hslToRgb({
      h: hsl.h,
      s: Math.min(hsl.s, 0.2),
      l: 0.45
    })
  );
};

export const generateThemeFromPrimary = (primary: string): ThemePreset => {
  const normalizedPrimary = normalizeHex(primary);
  if (!normalizedPrimary) {
    return getThemeById(DEFAULT_THEME_ID);
  }

  const rgb = hexToRgb(normalizedPrimary);
  const hsl = rgb ? rgbToHsl(rgb) : { h: 0, s: 0, l: 0 };

  const toHex = (s: number, l: number) =>
    rgbToHex(hslToRgb({ h: hsl.h, s, l }));

  return {
    id: 'custom',
    label: '自定义',
    primary: normalizedPrimary,
    primarySoft: toHex(hsl.s * 0.7, 0.96),
    textStrong: getTextStrongFromPrimary(normalizedPrimary),
    textMuted: getTextMutedFromPrimary(normalizedPrimary),
    border: toHex(Math.min(hsl.s, 0.4), 0.85),
    surface: toHex(Math.min(hsl.s, 0.1), 0.99),
    canvasBg: toHex(Math.min(hsl.s, 0.2), 0.96)
  };
};

const extractCssVarValue = (css: string, varName: string): string => {
  const needle = `${varName}:`;
  const idx = css.indexOf(needle);
  if (idx === -1) return '';
  let i = idx + needle.length;
  while (i < css.length && /\s/.test(css[i])) i += 1;
  let end = i;
  while (end < css.length && css[end] !== ';' && css[end] !== '}') end += 1;
  return css.slice(i, end).trim();
};

/** 从编辑器 CSS 中解析主题变量；缺项时用主色推导补齐 */
export const parseThemeTokensFromCss = (css: string): ThemeTokens | null => {
  const primary = normalizeHex(extractCssVarValue(css, '--cp-theme-primary'));
  if (!primary) return null;

  const fallback = generateThemeFromPrimary(primary);

  const pick = (key: ThemeColorKey, varName: string): string => {
    const n = normalizeHex(extractCssVarValue(css, varName));
    if (n) return n;
    return fallback[key];
  };

  return {
    primary,
    primarySoft: pick('primarySoft', '--cp-theme-primary-soft'),
    textStrong: pick('textStrong', '--cp-theme-text-strong'),
    textMuted: pick('textMuted', '--cp-theme-text-muted'),
    border: pick('border', '--cp-theme-border'),
    surface: pick('surface', '--cp-theme-surface'),
    canvasBg: pick('canvasBg', '--cp-theme-canvas-bg')
  };
};

const themeTokenColorEquals = (a: string, b: string): boolean =>
  normalizeHex(a).toLowerCase() === normalizeHex(b).toLowerCase();

/** 若与某一内置预设完全一致则返回其 id，否则 null */
export const findPresetThemeIdByTokens = (
  tokens: ThemeTokens
): string | null => {
  for (const preset of THEMES) {
    const allMatch = THEME_COLOR_KEYS.every((key) =>
      themeTokenColorEquals(tokens[key], preset[key])
    );
    if (allMatch) return preset.id;
  }
  return null;
};

export const inferThemeIdFromCss = (css = ''): string => {
  const primaryMatch = css.match(/--cp-theme-primary:\s*([^;}\n]+)/);
  if (!primaryMatch) {
    return DEFAULT_THEME_ID;
  }

  const primary = primaryMatch[1].trim();
  return findThemeIdByPrimary(primary) || DEFAULT_THEME_ID;
};

/** 侧栏预设分组（zh_CN 快照；画布侧栏请用 `buildAllPresetArrays(t)`） */
export const PRESET_GROUPS: Record<PresetTabKey, EditorPresetItem[]> =
  buildStaticZhPresetGroups();

/**
 * 侧栏「主题」以外的全部带 HTML 的预设（与 `content-presets` 中各 id 一致），
 * 供 AI 聊天传入 `presetCatalog` 及将 `<id></id>` 展开为对应 `html`。
 * `previewText` 前会带 `[侧栏分类]` 便于模型区分类型。
 */
export function buildBlockPresetsForChat(
  t: (key: string, params?: Record<string, string | number>) => string,
  opts?: BuildPresetArraysOptions
): Array<{ id: string; previewText: string; html: string }> {
  const groups = buildAllPresetArrays(t, opts);
  const result: Array<{ id: string; previewText: string; html: string }> = [];
  for (const key of PRESET_TAB_KEYS) {
    const items = groups[key];
    const bracket = t(`custom_page_presets.bracket_prefix.${key}`);
    for (const p of items) {
      if (typeof p.html !== 'string' || !p.html.trim()) continue;
      result.push({
        id: p.id,
        previewText: `[${bracket}] ${p.previewText}`,
        html: p.html
      });
    }
  }
  return result;
}

export const PRESET_BASE_STYLE = `
  body {
    background: var(--cp-theme-canvas-bg);
  }

  .custom-page-preset-section img {
    max-width: 100%;
  }

  /* 个人头像：容器裁圆角；img 绝对定位铺满，避免换图后块级 img 高度塌陷 */
  .cp-profile-avatar {
    position: relative;
    overflow: hidden;
  }

  .cp-profile-avatar img {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
    object-position: center;
    max-width: none;
    margin: 0;
    border-radius: 0;
  }
`;
