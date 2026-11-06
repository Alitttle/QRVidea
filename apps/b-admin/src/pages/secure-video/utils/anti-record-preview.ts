/**
 * 管理端视频预览（手机画幅）用的防录屏叠加层数据。
 * 视觉参数对齐 refer/player-module 跑马灯/水印模块，让预览尽量接近真实播放。
 */

export type AntiRecordExtLike = {
  marqueeEnabled?: string;
  marqueeType?: string;
  marquee?: string;
  marqueeFontSize?: number | string;
  marqueeFontColor?: string;
  marqueeOpacity?: number | string;
  marqueeShowMode?: string;
  marqueeSpeed?: string;
  marqueeDoubleEnabled?: string;
  watermarkEnabled?: string;
  watermarkType?: string;
  watermarkContent?: string;
  watermarkFontSize?: string;
  watermarkOpacity?: number | string;
};

export type AntiRecordPreviewKind = 'marquee' | 'watermark' | 'none';
export type AntiRecordPreviewDevice = 'mobile' | 'pc';

export function isAntiRecordEnabled(
  ext: AntiRecordExtLike | null | undefined
): boolean {
  return ext?.marqueeEnabled === 'Y' || ext?.watermarkEnabled === 'Y';
}

/** CSS 滚动时长（秒）。档位越大越慢，与播放器 marqueeData.speed/10 一致。 */
export function cssMarqueeDurationSec(marqueeSpeed?: string | number): number {
  return Number(marqueeSpeed || 270) / 10 || 27;
}

/**
 * 播放器 showStyle1 一轮 = 滚动(speed/10)s + 再隔 2s 才出下一条。
 */
export const MARQUEE_LOOP_GAP_SEC = 2;

export function cssMarqueeLoopDurationSec(
  marqueeSpeed?: string | number
): number {
  return cssMarqueeDurationSec(marqueeSpeed) + MARQUEE_LOOP_GAP_SEC;
}

/** 滚动位移结束点占一轮的百分比，之后停在画外直到下一轮。 */
export function cssMarqueeRollEndPercent(
  marqueeSpeed?: string | number
): number {
  const roll = cssMarqueeDurationSec(marqueeSpeed);
  const loop = roll + MARQUEE_LOOP_GAP_SEC;
  return (roll / loop) * 100;
}

/**
 * 设置弹窗与列表预览必须用同一位移。
 * `100%` 是文字自身宽度，`100cqi` 是预览容器宽；一轮 = 从右侧进到左侧出。
 * 禁止 `vw`：会跟浏览器窗口走，设置预览和列表预览速度会对不上。
 */
export const MARQUEE_ROLL_TRANSLATE_X = 'calc(-100% - 100cqi)';

/** 播放器闪烁 lifeTime=3s、interval=2s */
export const FLICKER_LIFE_SEC = 3;
export const FLICKER_INTERVAL_SEC = 2;
export const FLICKER_CYCLE_SEC = FLICKER_LIFE_SEC + FLICKER_INTERVAL_SEC;
export const FLICKER_VISIBLE_PERCENT =
  (FLICKER_LIFE_SEC / FLICKER_CYCLE_SEC) * 100;

/** 与 watermark/config.ts defaultConfig 一致 */
export const WATERMARK_ANGLE_DEG = 15;
export const WATERMARK_DISTANCE_PX = 30;
export const WATERMARK_FONT_FAMILY = 'Arial, sans-serif';
export const WATERMARK_COLOR = '#000000';
/** 黑色字 l<=0.3，播放器 shadowColor 为白 */
export const WATERMARK_TEXT_SHADOW = '0 0 2px #fff';

export type AntiRecordSaveFormLike = {
  enabled?: string;
  type?: string;
  marqueeType?: string;
  marquee?: string;
  watermarkType?: string;
  watermarkContent?: string;
};

function isBlankContent(value?: string): boolean {
  return !String(value || '').trim();
}

/** 保存前校验。返回 i18n key；通过则 null。 */
export function antiRecordSaveErrorKey(
  form: AntiRecordSaveFormLike
): string | null {
  if (form.enabled !== 'Y') {
    return null;
  }
  if (form.type === 'marquee') {
    if ((form.marqueeType || 'fixed') !== 'fixed') {
      return null;
    }
    return isBlankContent(form.marquee) ? 'anti_record.content_required' : null;
  }
  if (form.type === 'watermark') {
    if ((form.watermarkType || 'fixed') !== 'fixed') {
      return null;
    }
    return isBlankContent(form.watermarkContent)
      ? 'anti_record.watermark_content_required'
      : null;
  }
  return null;
}

/** 把刚保存的防录屏字段立刻写回列表行，避免刷新前预览仍用旧 ext。 */
export function mergeAntiRecordExt(
  current: AntiRecordExtLike | Record<string, unknown> | null | undefined,
  patch: Record<string, unknown>
): Record<string, unknown> {
  return { ...(current || {}), ...patch };
}

export type AntiRecordMarqueeItem = {
  top: string;
};

export type AntiRecordPreviewState = {
  kind: AntiRecordPreviewKind;
  content: string;
  showMode: 'roll' | 'flicker';
  fontSize: string;
  color: string;
  opacity: number;
  animationDuration: string;
  marqueeItems: AntiRecordMarqueeItem[];
  watermarkFontSize: string;
  watermarkOpacity: number;
  rollEndPercent: number;
  device: AntiRecordPreviewDevice;
};

export function previewDeviceFromTab(tab: number): AntiRecordPreviewDevice {
  return tab === 2 ? 'pc' : 'mobile';
}

/**
 * 与播放器 watermark/index.ts 一致：
 * PC small 16 / middle 24 / large 32；移动 small 12 / middle 16 / large 20。
 * 缺省/未知走 small（播放器 switch default）。
 */
const WATERMARK_FONT_SIZE: Record<
  AntiRecordPreviewDevice,
  Record<string, number>
> = {
  pc: { small: 16, middle: 24, large: 32 },
  mobile: { small: 12, middle: 16, large: 20 }
};

export function cssWatermarkFontSize(
  watermarkFontSize?: string,
  device: AntiRecordPreviewDevice = 'pc'
): string {
  const map = WATERMARK_FONT_SIZE[device] || WATERMARK_FONT_SIZE.pc;
  const sizeKey = String(watermarkFontSize || '');
  const px = map[sizeKey] || map.small;
  return `${px}px`;
}

export function watermarkFontSizePx(
  watermarkFontSize?: string,
  device: AntiRecordPreviewDevice = 'pc'
): number {
  return parseFloat(cssWatermarkFontSize(watermarkFontSize, device));
}

export function estimateWatermarkTextWidth(
  content: string,
  fontSize: number
): number {
  let width = 0;
  for (const ch of content) {
    width +=
      /[\u1100-\u11FF\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/.test(
        ch
      )
        ? fontSize
        : fontSize * 0.55;
  }
  return width || fontSize;
}

export function watermarkTextWidth(content: string, fontSize: number): number {
  if (typeof document !== 'undefined') {
    try {
      const ctx = document.createElement('canvas').getContext('2d');
      if (ctx) {
        ctx.font = `normal ${fontSize}px Arial`;
        const measured = ctx.measureText(content).width;
        if (measured > 0) {
          return measured;
        }
      }
    } catch {
      /* node 单测没有 canvas */
    }
  }
  return estimateWatermarkTextWidth(content, fontSize);
}

export type WatermarkTileGrid = {
  cols: number;
  rows: number;
  count: number;
  cellWidth: number;
  cellHeight: number;
};

/** 播放器 tiled：单元格 = 旋转后包围盒 + distance 30。 */
export function watermarkTileGrid(
  containerWidth: number,
  containerHeight: number,
  content: string,
  fontSize: number
): WatermarkTileGrid {
  const targetWidth = watermarkTextWidth(content, fontSize);
  const targetHeight = fontSize + fontSize * 0.08;
  const radian = (WATERMARK_ANGLE_DEG * Math.PI) / 180;
  const unitWidth =
    Math.abs(Math.cos(radian) * targetWidth) +
    Math.abs(Math.sin(radian) * targetHeight);
  const unitHeight =
    Math.abs(Math.sin(radian) * targetWidth) +
    Math.abs(Math.cos(radian) * targetHeight);
  const cellWidth = Math.max(1, Math.round(unitWidth) + WATERMARK_DISTANCE_PX);
  const cellHeight = Math.max(
    1,
    Math.round(unitHeight) + WATERMARK_DISTANCE_PX
  );
  const cols = Math.max(1, Math.ceil(containerWidth / cellWidth));
  const rows = Math.max(1, Math.ceil(containerHeight / cellHeight));
  return {
    cols,
    rows,
    count: cols * rows,
    cellWidth,
    cellHeight
  };
}

export type AntiRecordPreviewOptions = {
  device?: AntiRecordPreviewDevice;
};

export function buildAntiRecordPreviewState(
  ext: AntiRecordExtLike | null | undefined,
  nicknamePlaceholder: string,
  options?: AntiRecordPreviewOptions
): AntiRecordPreviewState {
  const device = options?.device || 'pc';
  const empty: AntiRecordPreviewState = {
    kind: 'none',
    content: '',
    showMode: 'roll',
    fontSize: '22px',
    color: '#000000',
    opacity: 0.8,
    animationDuration: '29s',
    marqueeItems: [],
    watermarkFontSize: cssWatermarkFontSize('middle', device),
    watermarkOpacity: 0.7,
    rollEndPercent: cssMarqueeRollEndPercent(270),
    device
  };

  if (!ext) {
    return empty;
  }

  if (ext.watermarkEnabled === 'Y') {
    const content =
      ext.watermarkType === 'nickname'
        ? nicknamePlaceholder
        : String(ext.watermarkContent || '').trim();
    if (!content) {
      return empty;
    }
    const opacityPct = Number(ext.watermarkOpacity ?? 30);
    return {
      ...empty,
      kind: 'watermark',
      content,
      watermarkFontSize: cssWatermarkFontSize(ext.watermarkFontSize, device),
      watermarkOpacity: Number(
        Math.min(Math.max(1 - opacityPct / 100, 0), 1).toFixed(2)
      )
    };
  }

  if (ext.marqueeEnabled !== 'Y') {
    return empty;
  }

  const content =
    ext.marqueeType === 'nickname'
      ? nicknamePlaceholder
      : String(ext.marquee || '').trim();
  if (!content) {
    return empty;
  }

  const showMode = ext.marqueeShowMode === 'flicker' ? 'flicker' : 'roll';
  const fontSize = `${Math.max(Number(ext.marqueeFontSize) || 22, 12)}px`;
  const color = String(ext.marqueeFontColor || '#000000');
  const opacity = Math.max(Number(ext.marqueeOpacity ?? 80) / 100, 0.01);
  const rollEndPercent = cssMarqueeRollEndPercent(ext.marqueeSpeed);
  const animationDuration =
    showMode === 'flicker'
      ? `${FLICKER_CYCLE_SEC}s`
      : `${cssMarqueeLoopDurationSec(ext.marqueeSpeed)}s`;
  const marqueeItems: AntiRecordMarqueeItem[] = [{ top: '42%' }];

  return {
    ...empty,
    kind: 'marquee',
    content,
    showMode,
    fontSize,
    color,
    opacity,
    animationDuration,
    marqueeItems,
    rollEndPercent
  };
}
