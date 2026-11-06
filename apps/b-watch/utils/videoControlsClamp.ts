/** 悬浮控制栏与视口边缘的最小间距（px） */
export const VIDEO_CONTROLS_MARGIN = 8

/**
 * 将控制栏左上角约束在视口内，保证整块可见。
 */
export function clampControlsToViewport(
  x: number,
  y: number,
  controlWidth: number,
  controlHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin: number = VIDEO_CONTROLS_MARGIN
): { x: number; y: number } {
  const maxX = viewportWidth - controlWidth - margin
  const maxY = viewportHeight - controlHeight - margin
  return {
    x: Math.min(Math.max(margin, x), Math.max(margin, maxX)),
    y: Math.min(Math.max(margin, y), Math.max(margin, maxY))
  }
}

/** 默认：靠右、垂直居中（再裁剪到视口内） */
export function defaultVideoControlsPosition(
  controlWidth: number,
  controlHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin: number = VIDEO_CONTROLS_MARGIN
): { x: number; y: number } {
  return clampControlsToViewport(
    viewportWidth - controlWidth - margin,
    viewportHeight / 2 - controlHeight / 2,
    controlWidth,
    controlHeight,
    viewportWidth,
    viewportHeight,
    margin
  )
}
