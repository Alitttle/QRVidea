/**
 * 专栏外观风格（PQYO-22908 需求1）纯函数模块。
 * 契约：docs/execution-plan.md §1 / §3.3 / §3.6 + 根 CONTEXT.md D3 / D4。
 * - 枚举值 camelCase：white / deepBlue / red / gold / whiteSlide
 * - 新建默认 white；编辑回显库值；null/缺省/未知值兜底 whiteSlide（与服务端口径一致，D4）
 * - 「使用中」角标 = 当前已保存值所在卡片；新建态无角标；与选中描边分离
 */

export const APPEARANCE_STYLE_VALUES = [
  'white',
  'deepBlue',
  'red',
  'gold',
  'whiteSlide'
] as const;

export type AppearanceStyle = (typeof APPEARANCE_STYLE_VALUES)[number];

export interface AppearanceStyleOption {
  /** 提交给服务端的枚举值 */
  value: AppearanceStyle;
  /** 展示标签 i18n key 后缀（video_column_create.* 下） */
  labelKey: string;
  /** 卡片迷你缩略图 hero 色带底色（取该色板 hero-pad，D6） */
  thumbHeroColor: string;
  /** 卡片迷你缩略图骨架线颜色 */
  thumbLineColor: string;
}

/** 5 张卡片横排顺序 = 设计图顺序（03-tu2-admin-ref-A） */
export const APPEARANCE_STYLE_OPTIONS: readonly AppearanceStyleOption[] = [
  {
    value: 'white',
    labelKey: 'style_white',
    thumbHeroColor: '#F0F2F5',
    thumbLineColor: '#A9C6EF'
  },
  {
    value: 'deepBlue',
    labelKey: 'style_deep_blue',
    thumbHeroColor: '#2275DD',
    thumbLineColor: '#8FBBEE'
  },
  {
    value: 'red',
    labelKey: 'style_red',
    thumbHeroColor: '#A20A1F',
    thumbLineColor: '#D9707F'
  },
  {
    value: 'gold',
    labelKey: 'style_gold',
    thumbHeroColor: '#FAF3E2',
    thumbLineColor: '#D9BC7A'
  },
  {
    value: 'whiteSlide',
    labelKey: 'style_white_slide',
    thumbHeroColor: '#F0F2F5',
    thumbLineColor: '#A9C6EF'
  }
];

/** 新建专栏默认选中（D4） */
export const APPEARANCE_STYLE_CREATE_DEFAULT: AppearanceStyle = 'white';

/** 存量/异常数据兜底值（D4，与服务端归一口径一致） */
export const APPEARANCE_STYLE_FALLBACK: AppearanceStyle = 'whiteSlide';

export function isAppearanceStyle(value: unknown): value is AppearanceStyle {
  return (
    typeof value === 'string' &&
    (APPEARANCE_STYLE_VALUES as readonly string[]).includes(value)
  );
}

/**
 * 归一（D4）：null/缺省/未知值 → whiteSlide。
 */
export function normalizeAppearanceStyle(value: unknown): AppearanceStyle {
  return isAppearanceStyle(value) ? value : APPEARANCE_STYLE_FALLBACK;
}

/**
 * 新建态初始选中值（D4）。
 */
export function resolveCreateInitialStyle(): AppearanceStyle {
  return APPEARANCE_STYLE_CREATE_DEFAULT;
}

/**
 * 编辑态回显（D4）：按库值回显，存量/异常值兜底 whiteSlide。
 */
export function resolveEditInitialStyle(
  detail?: { appearanceStyle?: unknown } | null
): AppearanceStyle {
  return normalizeAppearanceStyle(detail?.appearanceStyle);
}

/**
 * 「使用中」角标判定：角标只跟「已保存值」走（归一后比较）。
 * 新建态（无已保存值）任何卡片都不挂角标；
 * 编辑态用户改选未保存时角标仍留在已保存值上（与选中描边分离）。
 */
export function isAppearanceStyleInUse(
  optionValue: unknown,
  saved: unknown
): boolean {
  if (saved === undefined || saved === null) {
    return false;
  }
  return normalizeAppearanceStyle(saved) === optionValue;
}
