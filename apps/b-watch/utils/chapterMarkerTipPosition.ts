/** 距离轨道左/右多少百分比以内，章节气泡改为贴边对齐（避免居中导致超出屏幕） */
const EDGE_PERCENT = 10

export interface ChapterMarkerTipPositionOptions {
  /** 轨道像素宽度，用于动态计算贴边阈值 */
  trackWidthPx?: number
  /** 气泡最大宽度（像素），需与样式 max-width 保持一致 */
  maxTipWidthPx?: number
  /** 与边缘的最小安全距离（像素） */
  edgeGapPx?: number
}

/**
 * 章节气泡绝对定位（相对进度条轨道 markers 层），根据圆点水平百分比避免左右溢出。
 */
export function getChapterMarkerTipInlineStyle(
  leftPercent: number,
  options: ChapterMarkerTipPositionOptions = {}
): Record<string, string> {
  const p = Math.max(0, Math.min(100, leftPercent))
  const trackWidth = options.trackWidthPx ?? 0
  const maxTipWidth = options.maxTipWidthPx ?? 240
  const edgeGap = options.edgeGapPx ?? 8
  const dynamicEdgePercent = trackWidth > 0
    ? Math.min(45, Math.max(EDGE_PERCENT, ((maxTipWidth / 2 + edgeGap) / trackWidth) * 100))
    : EDGE_PERCENT

  if (p <= dynamicEdgePercent) {
    return {
      left: '0',
      right: 'auto',
      transform: 'none',
      textAlign: 'left'
    }
  }
  if (p >= 100 - dynamicEdgePercent) {
    return {
      left: 'auto',
      right: '0',
      transform: 'none',
      textAlign: 'right'
    }
  }
  return {
    left: `${leftPercent}%`,
    right: 'auto',
    transform: 'translateX(-50%)',
    textAlign: 'center'
  }
}
