/**
 * 专栏级防录屏配置（ColumnAntiRecordConfig）后台纯逻辑模块
 * 契约：docs/execution-plan.md §2.1 / §3.1 / §3.2 / §3.4 + 根 CONTEXT.md D1~D6
 *
 * 双 model（单点定义，本文件为唯一真源；tools/ 约定路径沿用需求1 的 column-appearance-style.ts）：
 * - ColumnAntiRecordConfig：§2.1 服务端 JSON 同构（enabled 布尔 + type 二选一 + 两分支参数）
 * - ColumnAntiRecordForm：表单 model，与点播单视频弹窗 anti-record-settings-dialog.vue
 *   的 form 同构（enabled 'Y'/'N'），提交时经 buildColumnAntiRecordPayload 映射为服务端 JSON
 *
 * 规则：
 * - 默认关闭（D5 存量零感知）；编辑按库值回显（resolveColumnAntiRecordForm /
 *   normalizeColumnAntiRecordConfig），异常值兜底不抛异常
 * - fixed 内容必填校验对齐点播弹窗校验文案（复用 anti_record.* 词条）
 * - 内容类型三选项 fixed / nickname / nicknamePhone（D6 两分支统一）
 * - payload：关闭 → { enabled: false }（§2.2 显式关闭语义）；开启 → 只带当前 type 分支字段
 *   （字段名与 video_pool.ext 同名同义），昵称类内容置空（内容由服务端按身份串组装，D3）
 */

export const COLUMN_ANTI_RECORD_MARQUEE_MAX_LENGTH = 50;
export const COLUMN_ANTI_RECORD_WATERMARK_MAX_LENGTH = 20;

export type ColumnAntiRecordType = 'marquee' | 'watermark';
export type ColumnAntiRecordContentType =
  | 'fixed'
  | 'nickname'
  | 'nicknamePhone';
export type ColumnAntiRecordMarqueeShowMode = 'roll' | 'flicker';
export type ColumnAntiRecordWatermarkFontSize = 'small' | 'middle' | 'large';
export type ColumnAntiRecordSwitch = 'Y' | 'N';

/** 内容类型三选项（D6：跑马灯、水印两分支统一提供） */
export const COLUMN_ANTI_RECORD_CONTENT_TYPES = [
  'fixed',
  'nickname',
  'nicknamePhone'
] as const;

/** §2.1 服务端 JSON 形状（与 polyv-cuplayer-node anti-record-config.ts 同名同义） */
export interface ColumnAntiRecordConfig {
  enabled: boolean;
  type: ColumnAntiRecordType;
  marqueeType?: ColumnAntiRecordContentType;
  marquee?: string;
  marqueeFontSize?: number;
  marqueeFontColor?: string;
  marqueeOpacity?: number;
  marqueeShowMode?: ColumnAntiRecordMarqueeShowMode;
  marqueeSpeed?: string;
  marqueeDoubleEnabled?: ColumnAntiRecordSwitch;
  watermarkType?: ColumnAntiRecordContentType;
  watermarkContent?: string;
  watermarkFontSize?: ColumnAntiRecordWatermarkFontSize;
  watermarkOpacity?: number;
}

/** 表单 model（与点播弹窗 form 同构，enabled 为 'Y'/'N'） */
export interface ColumnAntiRecordForm {
  enabled: ColumnAntiRecordSwitch;
  type: ColumnAntiRecordType;
  marqueeType?: ColumnAntiRecordContentType;
  marquee?: string;
  marqueeFontSize?: number;
  marqueeFontColor?: string;
  marqueeOpacity?: number;
  marqueeShowMode?: ColumnAntiRecordMarqueeShowMode;
  marqueeSpeed?: string;
  marqueeDoubleEnabled?: ColumnAntiRecordSwitch;
  watermarkType?: ColumnAntiRecordContentType;
  watermarkContent?: string;
  watermarkFontSize?: ColumnAntiRecordWatermarkFontSize;
  watermarkOpacity?: number;
}

/** 新建专栏默认值（D5 默认关闭；其余默认对齐点播单视频弹窗） */
export function createDefaultColumnAntiRecordConfig(): ColumnAntiRecordConfig {
  return {
    enabled: false,
    type: 'marquee',
    marqueeType: 'fixed',
    marquee: '',
    marqueeFontSize: 22,
    marqueeFontColor: '#000000',
    marqueeOpacity: 80,
    marqueeShowMode: 'roll',
    marqueeSpeed: '270',
    marqueeDoubleEnabled: 'N',
    watermarkType: 'fixed',
    watermarkContent: '',
    watermarkFontSize: 'middle',
    watermarkOpacity: 30
  };
}

/** 表单默认值（= 服务端默认值的 form 形状） */
export function createColumnAntiRecordFormDefault(): ColumnAntiRecordForm {
  return { ...createDefaultColumnAntiRecordConfig(), enabled: 'N' };
}

export function cloneColumnAntiRecordConfig(
  config: Partial<ColumnAntiRecordConfig> | null | undefined
): ColumnAntiRecordConfig {
  return { ...createDefaultColumnAntiRecordConfig(), ...(config || {}) };
}

export function cloneColumnAntiRecordForm(
  form: Partial<ColumnAntiRecordForm> | null | undefined
): ColumnAntiRecordForm {
  return { ...createColumnAntiRecordFormDefault(), ...(form || {}) };
}

function isContentType(value: unknown): value is ColumnAntiRecordContentType {
  return (
    typeof value === 'string' &&
    (COLUMN_ANTI_RECORD_CONTENT_TYPES as readonly string[]).includes(value)
  );
}

function toNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

type AnyAntiRecordModel = Record<string, unknown>;

function isEnabledValue(value: unknown): boolean {
  return value === true || value === 'Y';
}

/**
 * 服务端形状归一（§3.1 编辑按库值回显）：null/缺省/异常字段 → 默认值；enabled 非真即关（D5）。
 */
export function normalizeColumnAntiRecordConfig(
  input: Partial<ColumnAntiRecordConfig> | null | undefined
): ColumnAntiRecordConfig {
  const base = createDefaultColumnAntiRecordConfig();
  if (!input || typeof input !== 'object') {
    return base;
  }
  const src = input as AnyAntiRecordModel;
  const config = cloneColumnAntiRecordConfig(input);
  config.enabled = isEnabledValue(src.enabled);
  config.type = src.type === 'watermark' ? 'watermark' : 'marquee';
  if (src.marqueeType !== undefined) {
    config.marqueeType = isContentType(src.marqueeType)
      ? src.marqueeType
      : 'fixed';
  }
  if (src.watermarkType !== undefined) {
    config.watermarkType = isContentType(src.watermarkType)
      ? src.watermarkType
      : 'fixed';
  }
  if (src.marqueeShowMode !== undefined) {
    config.marqueeShowMode =
      src.marqueeShowMode === 'flicker' ? 'flicker' : 'roll';
  }
  if (src.watermarkFontSize !== undefined) {
    config.watermarkFontSize = (['small', 'middle', 'large'] as const).includes(
      src.watermarkFontSize as ColumnAntiRecordWatermarkFontSize
    )
      ? (src.watermarkFontSize as ColumnAntiRecordWatermarkFontSize)
      : 'middle';
  }
  if (src.marqueeDoubleEnabled !== undefined) {
    config.marqueeDoubleEnabled = src.marqueeDoubleEnabled === 'Y' ? 'Y' : 'N';
  }
  config.marqueeFontSize = toNumber(src.marqueeFontSize, base.marqueeFontSize);
  config.marqueeOpacity = toNumber(src.marqueeOpacity, base.marqueeOpacity);
  config.watermarkOpacity = toNumber(
    src.watermarkOpacity,
    base.watermarkOpacity
  );
  return config;
}

/** 服务端形状 → 表单 model（enabled 布尔 → 'Y'/'N'） */
export function columnAntiRecordConfigToForm(
  config: Partial<ColumnAntiRecordConfig> | null | undefined
): ColumnAntiRecordForm {
  const normalized = normalizeColumnAntiRecordConfig(config);
  return { ...normalized, enabled: normalized.enabled ? 'Y' : 'N' };
}

/**
 * 表单回显归一：输入专栏详情（含 antiRecord 服务端形状），输出表单 model。
 * null/缺省/异常 → 默认关闭（D5）。
 */
export function resolveColumnAntiRecordForm(
  detail:
    | { antiRecord?: Partial<ColumnAntiRecordConfig> | null }
    | null
    | undefined
): ColumnAntiRecordForm {
  return columnAntiRecordConfigToForm(detail?.antiRecord);
}

function isBlankContent(value?: string): boolean {
  return !String(value || '').trim();
}

function modelType(value: unknown): ColumnAntiRecordType {
  return value === 'watermark' ? 'watermark' : 'marquee';
}

/**
 * 保存前校验（§3.1，对齐点播弹窗校验文案）。返回 i18n key；通过则 null。
 * 兼容 form（'Y'/'N'）与服务端形状（布尔）两种 enabled 表达。
 */
export function columnAntiRecordSaveErrorKey(
  model: ColumnAntiRecordForm | ColumnAntiRecordConfig | null | undefined
): string | null {
  if (!model || !isEnabledValue((model as AnyAntiRecordModel).enabled)) {
    return null;
  }
  const src = model as AnyAntiRecordModel;
  if (modelType(src.type) === 'watermark') {
    const watermarkType = isContentType(src.watermarkType)
      ? src.watermarkType
      : 'fixed';
    if (watermarkType !== 'fixed') {
      return null;
    }
    return isBlankContent(src.watermarkContent as string | undefined)
      ? 'anti_record.watermark_content_required'
      : null;
  }
  const marqueeType = isContentType(src.marqueeType)
    ? src.marqueeType
    : 'fixed';
  if (marqueeType !== 'fixed') {
    return null;
  }
  return isBlankContent(src.marquee as string | undefined)
    ? 'anti_record.content_required'
    : null;
}

/**
 * create/update payload 组装（§2.1 / §3.4），入参兼容 form 与服务端形状：
 * - 关闭 → 仅 { enabled: false }（§2.2 显式关闭语义）；
 * - 开启 → 只带当前 type 分支字段（字段名与 video_pool.ext 同名同义），昵称类内容置空。
 */
export function buildColumnAntiRecordPayload(
  model: ColumnAntiRecordForm | ColumnAntiRecordConfig | null | undefined
): ColumnAntiRecordConfig {
  const src = (model || {}) as AnyAntiRecordModel;
  if (!isEnabledValue(src.enabled)) {
    // §2.2 显式关闭语义：仅 { enabled: false }（type 由服务端归一兜底）
    return { enabled: false } as ColumnAntiRecordConfig;
  }
  const normalized = normalizeColumnAntiRecordConfig(
    model as Partial<ColumnAntiRecordConfig>
  );
  if (modelType(src.type) === 'watermark') {
    const watermarkType = normalized.watermarkType || 'fixed';
    return {
      enabled: true,
      type: 'watermark',
      watermarkType,
      watermarkContent:
        watermarkType === 'fixed'
          ? String(normalized.watermarkContent || '')
          : '',
      watermarkFontSize: normalized.watermarkFontSize,
      watermarkOpacity: normalized.watermarkOpacity
    };
  }
  const marqueeType = normalized.marqueeType || 'fixed';
  return {
    enabled: true,
    type: 'marquee',
    marqueeType,
    marquee: marqueeType === 'fixed' ? String(normalized.marquee || '') : '',
    marqueeFontSize: normalized.marqueeFontSize,
    marqueeFontColor: normalized.marqueeFontColor,
    marqueeOpacity: normalized.marqueeOpacity,
    marqueeShowMode: normalized.marqueeShowMode,
    marqueeSpeed: normalized.marqueeSpeed,
    marqueeDoubleEnabled: normalized.marqueeDoubleEnabled
  };
}
