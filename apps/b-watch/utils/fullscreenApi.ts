/** 保利威横屏全屏容器 id 前缀，与播放页 `fs-wrap-${videoId}` 一致 */
export const LANDSCAPE_FS_WRAP_PREFIX = 'fs-wrap-'

export function landscapeFsWrapId(videoId: string): string {
  return `${LANDSCAPE_FS_WRAP_PREFIX}${videoId}`
}

export function parseLandscapeFsWrapVideoId(fullscreenEl: Element | null): string | null {
  if (!fullscreenEl?.id?.startsWith(LANDSCAPE_FS_WRAP_PREFIX)) return null
  return fullscreenEl.id.slice(LANDSCAPE_FS_WRAP_PREFIX.length)
}

export async function requestElementFullscreen(el: HTMLElement): Promise<void> {
  const w = el as HTMLElement & {
    webkitRequestFullscreen?: () => void
    msRequestFullscreen?: () => void
  }
  if (typeof el.requestFullscreen === 'function') {
    await el.requestFullscreen()
    return
  }
  if (typeof w.webkitRequestFullscreen === 'function') {
    w.webkitRequestFullscreen()
    return
  }
  if (typeof w.msRequestFullscreen === 'function') {
    w.msRequestFullscreen()
    return
  }
  throw new Error('Fullscreen API unavailable')
}

export async function exitDocumentFullscreen(): Promise<void> {
  const d = document as Document & {
    webkitExitFullscreen?: () => void
    msExitFullscreen?: () => void
  }
  if (typeof document.exitFullscreen === 'function') {
    await document.exitFullscreen()
    return
  }
  if (typeof d.webkitExitFullscreen === 'function') {
    d.webkitExitFullscreen()
    return
  }
  if (typeof d.msExitFullscreen === 'function') {
    d.msExitFullscreen()
  }
}
