export interface PdfSwipeDecisionInput {
  deltaX: number
  deltaY: number
  durationMs: number
  zoom: number
  currentPageIndex: number
  pageCount: number
}

export const PDF_PREVIEW_SWIPE_MIN_DISTANCE = 52
export const PDF_PREVIEW_SWIPE_MAX_DURATION = 550
const PDF_PREVIEW_SWIPE_HORIZONTAL_RATIO = 1.2
const PDF_PREVIEW_SWIPE_ZOOM_LOCK = 1.05
const PDF_PREVIEW_PINCH_MIN_DISTANCE = 24

export interface PdfPinchZoomInput {
  startZoom: number
  startDistance: number
  currentDistance: number
  minZoom: number
  maxZoom: number
}

export function resolvePdfSwipeStep(input: PdfSwipeDecisionInput): 1 | -1 | 0 {
  const { deltaX, deltaY, durationMs, zoom, currentPageIndex, pageCount } = input

  if (pageCount <= 1) return 0
  if (zoom > PDF_PREVIEW_SWIPE_ZOOM_LOCK) return 0
  if (durationMs <= 0 || durationMs > PDF_PREVIEW_SWIPE_MAX_DURATION) return 0

  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)
  if (absX < PDF_PREVIEW_SWIPE_MIN_DISTANCE) return 0
  if (absX <= absY * PDF_PREVIEW_SWIPE_HORIZONTAL_RATIO) return 0

  const step: 1 | -1 = deltaX < 0 ? 1 : -1
  const targetIndex = currentPageIndex + step
  if (targetIndex < 0 || targetIndex >= pageCount) return 0
  return step
}

export function resolvePdfPinchZoom(input: PdfPinchZoomInput): number {
  const { startZoom, startDistance, currentDistance, minZoom, maxZoom } = input
  if (startDistance < PDF_PREVIEW_PINCH_MIN_DISTANCE || currentDistance < PDF_PREVIEW_PINCH_MIN_DISTANCE) {
    return startZoom
  }
  const nextZoom = startZoom * (currentDistance / startDistance)
  return Number(Math.min(maxZoom, Math.max(minZoom, nextZoom)).toFixed(2))
}
