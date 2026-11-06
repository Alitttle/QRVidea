/**
 * 专栏级防录屏配置（ColumnAntiRecordConfig）单点定义
 * 契约：docs/execution-plan.md §2.1 / §2.3 / §2.4 + 根 CONTEXT.md D1~D6
 *
 * - 存储：video_column.anti_record_config（text，JSON 字符串），NULL = 关闭（D5 存量零感知）
 * - 字段名与 video_pool.ext 既有键同名同义（marquee.service 解析逻辑可复用映射）
 * - 观看端最小暴露：只下发 { enabled, contentType }（§2.3），参数不下发观看页
 * - code 通道 v:1 载荷：encodeURIComponent(JSON.stringify({ v: 1, rid, id }))（D1）
 */

/** 跑马灯固定值最大长度（对齐点播单视频弹窗） */
export const COLUMN_ANTI_RECORD_MARQUEE_MAX_LENGTH = 50;
/** 水印固定值最大长度（对齐点播单视频弹窗） */
export const COLUMN_ANTI_RECORD_WATERMARK_MAX_LENGTH = 20;
/** 跑马灯字号范围（对齐点播单视频弹窗 plv-input-number min/max） */
export const COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MIN = 1;
export const COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MAX = 256;
/** 透明度（百分比）范围 */
export const COLUMN_ANTI_RECORD_OPACITY_MIN = 0;
export const COLUMN_ANTI_RECORD_OPACITY_MAX = 100;
/** 跑马灯速度档位（对齐点播单视频弹窗 speedOptions 的 value） */
export const COLUMN_ANTI_RECORD_MARQUEE_SPEED_VALUES = [
  '340',
  '270',
  '200',
  '140',
  '60',
] as const;

export type ColumnAntiRecordType = 'marquee' | 'watermark';
export type ColumnAntiRecordContentType =
  | 'fixed'
  | 'nickname'
  | 'nicknamePhone';
export type ColumnAntiRecordMarqueeShowMode = 'roll' | 'flicker';
export type ColumnAntiRecordWatermarkFontSize = 'small' | 'middle' | 'large';
export type ColumnAntiRecordDoubleEnabled = 'Y' | 'N';

export const COLUMN_ANTI_RECORD_TYPES: ColumnAntiRecordType[] = [
  'marquee',
  'watermark',
];
export const COLUMN_ANTI_RECORD_CONTENT_TYPES: ColumnAntiRecordContentType[] = [
  'fixed',
  'nickname',
  'nicknamePhone',
];
export const COLUMN_ANTI_RECORD_MARQUEE_SHOW_MODES: ColumnAntiRecordMarqueeShowMode[] =
  ['roll', 'flicker'];
export const COLUMN_ANTI_RECORD_WATERMARK_FONT_SIZES: ColumnAntiRecordWatermarkFontSize[] =
  ['small', 'middle', 'large'];

/**
 * 专栏级防录屏配置（video_column.anti_record_config 反序列化后的形状）
 */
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
  marqueeDoubleEnabled?: ColumnAntiRecordDoubleEnabled;
  watermarkType?: ColumnAntiRecordContentType;
  watermarkContent?: string;
  watermarkFontSize?: ColumnAntiRecordWatermarkFontSize;
  watermarkOpacity?: number;
}

/** 观看端最小暴露形状（§2.3） */
export interface ColumnAntiRecordPublicView {
  enabled: boolean;
  contentType: ColumnAntiRecordContentType | null;
}

/** code/verificationcode 通道 v:1 结构化载荷（D1） */
export const COLUMN_ANTI_RECORD_PAYLOAD_VERSION = 1;

export interface ColumnAntiRecordPayload {
  v: typeof COLUMN_ANTI_RECORD_PAYLOAD_VERSION;
  rid: string;
  id: string;
  /** 手机后四位（D21）；可空，由 MarqueeService 按类型决定是否拼接 */
  p?: string;
}

function isIn<T extends string>(
  list: readonly T[],
  value: unknown,
): value is T {
  return (
    typeof value === 'string' && (list as readonly string[]).includes(value)
  );
}

function toNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * 归一 DTO/库值 → 存储形状。非法枚举值回退默认（enabled 必须布尔，type 必须二选一）。
 * 与仓内既有 JSON 列写法一致：text 列 + 手动 parse/serialize（参考 video_pool.ext）。
 */
export function normalizeColumnAntiRecordConfig(
  input: Partial<ColumnAntiRecordConfig> | null | undefined,
): ColumnAntiRecordConfig {
  const src = input || {};
  const type: ColumnAntiRecordType = isIn(COLUMN_ANTI_RECORD_TYPES, src.type)
    ? src.type
    : 'marquee';
  const config: ColumnAntiRecordConfig = {
    enabled: src.enabled === true,
    type,
  };
  if (src.marqueeType !== undefined) {
    config.marqueeType = isIn(COLUMN_ANTI_RECORD_CONTENT_TYPES, src.marqueeType)
      ? src.marqueeType
      : 'fixed';
  }
  if (src.marquee !== undefined) config.marquee = String(src.marquee ?? '');
  if (src.marqueeFontSize !== undefined) {
    config.marqueeFontSize = toNumber(src.marqueeFontSize, 22);
  }
  if (src.marqueeFontColor !== undefined) {
    config.marqueeFontColor = String(src.marqueeFontColor ?? '');
  }
  if (src.marqueeOpacity !== undefined) {
    config.marqueeOpacity = toNumber(src.marqueeOpacity, 80);
  }
  if (src.marqueeShowMode !== undefined) {
    config.marqueeShowMode = isIn(
      COLUMN_ANTI_RECORD_MARQUEE_SHOW_MODES,
      src.marqueeShowMode,
    )
      ? src.marqueeShowMode
      : 'roll';
  }
  if (src.marqueeSpeed !== undefined) {
    config.marqueeSpeed = String(src.marqueeSpeed ?? '');
  }
  if (src.marqueeDoubleEnabled !== undefined) {
    config.marqueeDoubleEnabled = src.marqueeDoubleEnabled === 'Y' ? 'Y' : 'N';
  }
  if (src.watermarkType !== undefined) {
    config.watermarkType = isIn(
      COLUMN_ANTI_RECORD_CONTENT_TYPES,
      src.watermarkType,
    )
      ? src.watermarkType
      : 'fixed';
  }
  if (src.watermarkContent !== undefined) {
    config.watermarkContent = String(src.watermarkContent ?? '');
  }
  if (src.watermarkFontSize !== undefined) {
    config.watermarkFontSize = isIn(
      COLUMN_ANTI_RECORD_WATERMARK_FONT_SIZES,
      src.watermarkFontSize,
    )
      ? src.watermarkFontSize
      : 'middle';
  }
  if (src.watermarkOpacity !== undefined) {
    config.watermarkOpacity = toNumber(src.watermarkOpacity, 30);
  }
  return config;
}

/**
 * 反序列化 video_column.anti_record_config（text JSON）。
 * NULL / 空串 / 非法 JSON / 缺 enabled+type → null（= 关闭，D5）。
 */
export function parseColumnAntiRecordConfig(
  raw: unknown,
): ColumnAntiRecordConfig | null {
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  if (
    typeof obj.enabled !== 'boolean' ||
    !isIn(COLUMN_ANTI_RECORD_TYPES, obj.type)
  ) {
    return null;
  }
  return normalizeColumnAntiRecordConfig(obj);
}

/**
 * 序列化入库形状（稳定字段顺序，便于 diff/排查）。
 * 入参用 Partial：DTO（ColumnAntiRecordDto，type 可缺省）与库内反序列化形状都能直接传入，
 * 缺省/非法枚举由 normalizeColumnAntiRecordConfig 兜底。
 */
export function serializeColumnAntiRecordConfig(
  config: Partial<ColumnAntiRecordConfig> | null | undefined,
): string {
  return JSON.stringify(normalizeColumnAntiRecordConfig(config));
}

/**
 * 当前 type 分支下的内容类型（§2.3 contentType 口径）；关闭时 null。
 */
export function columnAntiRecordContentType(
  config: ColumnAntiRecordConfig | null | undefined,
): ColumnAntiRecordContentType | null {
  if (!config || !config.enabled) {
    return null;
  }
  if (config.type === 'watermark') {
    return config.watermarkType || 'fixed';
  }
  return config.marqueeType || 'fixed';
}

/** 观看端最小暴露（§2.3）：只 enabled + contentType */
export function toPublicColumnAntiRecord(
  config: ColumnAntiRecordConfig | null | undefined,
): ColumnAntiRecordPublicView {
  return {
    enabled: config?.enabled === true,
    contentType: columnAntiRecordContentType(config),
  };
}

/** video_pool.ext 同款键形状（marquee.service 既有解析逻辑可复用） */
export type AntiRecordExtLike = Record<string, unknown>;

/**
 * 专栏配置 → video_pool.ext 同款键（§2.1 字段同名同义），
 * 供 marquee.service 抽出的共用组装逻辑消费（不复制分支代码）。
 */
export function toAntiRecordExtLike(
  config: ColumnAntiRecordConfig | null | undefined,
): AntiRecordExtLike {
  const cfg = config ? normalizeColumnAntiRecordConfig(config) : null;
  if (!cfg || !cfg.enabled) {
    return { marqueeEnabled: 'N', watermarkEnabled: 'N' };
  }
  if (cfg.type === 'watermark') {
    return {
      marqueeEnabled: 'N',
      watermarkEnabled: 'Y',
      watermarkType: cfg.watermarkType || 'fixed',
      watermarkContent:
        (cfg.watermarkType || 'fixed') === 'fixed'
          ? (cfg.watermarkContent ?? '')
          : '',
      watermarkFontSize: cfg.watermarkFontSize ?? 'middle',
      watermarkOpacity: cfg.watermarkOpacity ?? 30,
    };
  }
  return {
    marqueeEnabled: 'Y',
    watermarkEnabled: 'N',
    marqueeType: cfg.marqueeType || 'fixed',
    marquee:
      (cfg.marqueeType || 'fixed') === 'fixed' ? (cfg.marquee ?? '') : '',
    marqueeFontSize: cfg.marqueeFontSize ?? 22,
    marqueeFontColor: cfg.marqueeFontColor ?? '#000000',
    marqueeOpacity: cfg.marqueeOpacity ?? 80,
    marqueeShowMode: cfg.marqueeShowMode ?? 'roll',
    marqueeSpeed: cfg.marqueeSpeed ?? '270',
    marqueeDoubleEnabled: cfg.marqueeDoubleEnabled ?? 'N',
  };
}

/**
 * 单视频自身防录屏是否开启（video_pool.ext 口径，§2.3 antiRecordEnabled）
 */
export function isExtAntiRecordEnabled(
  ext: AntiRecordExtLike | null | undefined,
): boolean {
  return ext?.marqueeEnabled === 'Y' || ext?.watermarkEnabled === 'Y';
}

/**
 * 当前生效 ext 是否需要手机后四位（D21）：
 * 跑马灯或水印任一开启且类型为 nicknamePhone 时才需要。
 * 与 MarqueeService.buildMarqueeData 消费口径一致（只看 Enabled=Y 的分支类型）。
 */
export function needsPhoneLast4(
  ext: AntiRecordExtLike | null | undefined,
): boolean {
  if (!ext) {
    return false;
  }
  const marqueeNeeds =
    ext.marqueeEnabled === 'Y' && ext.marqueeType === 'nicknamePhone';
  const watermarkNeeds =
    ext.watermarkEnabled === 'Y' && ext.watermarkType === 'nicknamePhone';
  return Boolean(marqueeNeeds || watermarkNeeds);
}

/**
 * 按生效配置裁剪身份部件：不需要后四位时 phoneLast4 置空串（DTO 形状不变）。
 */
export function withPhoneLast4ByExt(
  parts: { displayName: string; phoneLast4: string },
  ext: AntiRecordExtLike | null | undefined,
): { displayName: string; phoneLast4: string } {
  return {
    displayName: parts.displayName,
    phoneLast4: needsPhoneLast4(ext) ? parts.phoneLast4 || '' : '',
  };
}

/**
 * 手机后四位（D21）：≥4 位取末四位；不足 4 位用全号；空 → ''。
 */
export function phoneLast4(phone?: string | null): string {
  const phoneStr = String(phone ?? '').trim();
  if (!phoneStr) {
    return '';
  }
  return phoneStr.length <= 4 ? phoneStr : phoneStr.slice(-4);
}

/**
 * 「昵称＋手机尾号」身份串（D3/D4/D14/D21）：
 * 有手机 → `{展示名}-{后四位}`；无手机 → 仅展示名。
 * 展示名由调用方按 D14 传入（real_name || nickname）。
 */
export function buildColumnAntiRecordIdentity(
  nickname: string,
  phone?: string | null,
): string {
  const nick = String(nickname || '');
  if (!nick) {
    return '';
  }
  const last4 = phoneLast4(phone);
  return last4 ? `${nick}-${last4}` : nick;
}

/**
 * 按内容类型解析最终 username（D21）：
 * - nicknamePhone → 姓名-后四位
 * - nickname（及其它）→ 仅姓名，永不拼手机
 */
export function resolveAntiRecordUsername(
  contentType: string | null | undefined,
  displayName: string,
  phoneOrLast4?: string | null,
): string {
  const name = String(displayName || '');
  if (!name) {
    return '';
  }
  if (contentType === 'nicknamePhone') {
    return buildColumnAntiRecordIdentity(name, phoneOrLast4);
  }
  return name;
}

/**
 * 编码 code/verificationcode 通道 v:1 结构化载荷（D1）
 */
export function encodeColumnAntiRecordPayload(payload: {
  rid: string;
  id: string;
  /** 手机后四位（D21）；可空 */
  p?: string;
}): string {
  const body: ColumnAntiRecordPayload = {
    v: COLUMN_ANTI_RECORD_PAYLOAD_VERSION,
    rid: String(payload.rid || ''),
    id: String(payload.id || ''),
  };
  const last4 = String(payload.p || '');
  if (last4) {
    body.p = last4;
  }
  return encodeURIComponent(JSON.stringify(body));
}

export type DecodedAntiRecordChannel =
  | { kind: 'v1'; rid: string; id: string; p: string }
  | { kind: 'nickname'; nickname: string }
  | null;

/**
 * 解码 verificationcode/code 通道值（§2.4 向后兼容）：
 * try JSON.parse → 有 v:1 走新逻辑；失败/非 v:1 回落旧昵称串（PQYO-22917/22900 零回归）。
 */
export function decodeAntiRecordChannel(
  raw?: string,
): DecodedAntiRecordChannel {
  if (!raw) {
    return null;
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  try {
    const parsed: unknown = JSON.parse(decoded);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      (parsed as Record<string, unknown>).v ===
        COLUMN_ANTI_RECORD_PAYLOAD_VERSION
    ) {
      const obj = parsed as Record<string, unknown>;
      return {
        kind: 'v1',
        rid: typeof obj.rid === 'string' ? obj.rid : '',
        id: typeof obj.id === 'string' ? obj.id : '',
        p: typeof obj.p === 'string' ? obj.p : '',
      };
    }
  } catch {
    /* 旧昵称串：非 JSON，走回落 */
  }
  return { kind: 'nickname', nickname: decoded };
}
