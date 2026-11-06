/**
 * 专栏主题归一 / data-theme 映射 / 主题令牌色板（PQYO-22908 需求1）。
 * 契约：docs/execution-plan.md §1 / §4.1 + 根 CONTEXT.md D3 / D4 / D6。
 * - 服务端枚举 camelCase：white / deepBlue / red / gold / whiteSlide
 * - 观看页 data-theme 取 kebab-case：white / deep-blue / red / gold / white-slide
 * - null/缺省/未知值一律兜底 whiteSlide（D4，双端防御的观看端一侧）
 * - white-slide = 旧版滑动切换模版（LegacySwipeTemplate）：不挂任何令牌，旧版 CSS 零改动
 */

export const APPEARANCE_STYLE_VALUES = [
  'white',
  'deepBlue',
  'red',
  'gold',
  'whiteSlide',
] as const

export type AppearanceStyle = (typeof APPEARANCE_STYLE_VALUES)[number]

/** 存量/异常数据兜底值（D4） */
export const APPEARANCE_STYLE_FALLBACK: AppearanceStyle = 'whiteSlide'

/** 主题令牌 --col-* 后缀名（D6，顺序固定） */
export const COLUMN_THEME_TOKEN_NAMES = [
  'accent',
  'accent-strong',
  'accent-soft',
  'hero-pad',
  'page-bg',
  'card-bg',
  'text-1',
  'text-2',
] as const

export type ColumnThemeTokenName = (typeof COLUMN_THEME_TOKEN_NAMES)[number]

export type ColumnThemeAttr =
  | 'white'
  | 'deep-blue'
  | 'red'
  | 'gold'
  | 'white-slide'

/**
 * 4 套色板色值（D6，一字不改）。
 * 与 assets/css/column-theme.css 的 [data-theme] 令牌保持一致；
 * white-slide 刻意不存在（旧版零改动）。
 */
export const COLUMN_THEME_PALETTES: Record<
  Exclude<ColumnThemeAttr, 'white-slide'>,
  Record<ColumnThemeTokenName, string>
> = {
  white: {
    accent: '#1890FF',
    'accent-strong': '#096DD9',
    'accent-soft': '#F0F7FF',
    'hero-pad': '#F0F2F5',
    'page-bg': '#FFFFFF',
    'card-bg': '#FFFFFF',
    'text-1': '#111111',
    'text-2': '#666666',
  },
  'deep-blue': {
    accent: '#2275DD',
    'accent-strong': '#1A5CA8',
    'accent-soft': '#EAF2FC',
    'hero-pad': '#2275DD',
    'page-bg': '#F4F8FD',
    'card-bg': '#FFFFFF',
    'text-1': '#14243C',
    'text-2': '#5A6B85',
  },
  red: {
    accent: '#C7263C',
    'accent-strong': '#A20A1F',
    'accent-soft': '#FCECEE',
    'hero-pad': '#A20A1F',
    'page-bg': '#FDF6F7',
    'card-bg': '#FFFFFF',
    'text-1': '#241012',
    'text-2': '#7A5A5E',
  },
  gold: {
    accent: '#B08A2E',
    'accent-strong': '#7A5C13',
    'accent-soft': '#F7EED8',
    'hero-pad': '#FAF3E2',
    'page-bg': '#FBF8F0',
    'card-bg': '#FFFFFF',
    'text-1': '#241F12',
    'text-2': '#6E6350',
  },
}

/** camelCase 枚举 → data-theme kebab-case 映射（D3） */
const THEME_ATTR_BY_STYLE: Record<AppearanceStyle, ColumnThemeAttr> = {
  white: 'white',
  deepBlue: 'deep-blue',
  red: 'red',
  gold: 'gold',
  whiteSlide: 'white-slide',
}

export function isAppearanceStyle(value: unknown): value is AppearanceStyle {
  return (
    typeof value === 'string' &&
    (APPEARANCE_STYLE_VALUES as readonly string[]).includes(value)
  )
}

/**
 * 主题归一（D4）：null/缺省/未知值 → whiteSlide。
 */
export function normalizeAppearanceStyle(value: unknown): AppearanceStyle {
  return isAppearanceStyle(value) ? value : APPEARANCE_STYLE_FALLBACK
}

/**
 * 专栏根节点 data-theme 取值（camel → kebab），SSR 阶段即可得。
 */
export function appearanceStyleToThemeAttr(value: unknown): ColumnThemeAttr {
  return THEME_ATTR_BY_STYLE[normalizeAppearanceStyle(value)]
}

/**
 * 从专栏详情 payload 直接解出 data-theme（服务端取数，SSR 无闪烁）。
 */
export function resolveColumnThemeAttr(
  detail: { appearanceStyle?: unknown } | null | undefined,
): ColumnThemeAttr {
  return appearanceStyleToThemeAttr(detail?.appearanceStyle)
}

/**
 * 是否旧版滑动切换模版（whiteSlide / white-slide）。legacy 两页零改动。
 */
export function isLegacySwipeTheme(value: unknown): boolean {
  return value === 'whiteSlide' || value === 'white-slide'
}
