export function isPausedOverlayVisible(
  pausedVideoId: string | null,
  currentVideoId: string | undefined,
  activeIndex: number,
  videoIndex: number
): boolean {
  if (!currentVideoId) return false
  if (activeIndex < 0 || videoIndex < 0) return false
  return pausedVideoId === currentVideoId && activeIndex === videoIndex
}

