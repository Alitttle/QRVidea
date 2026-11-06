/** Selectors that may keep fullscreen pixel sizes after exit. */
export const MOBILE_WATCH_PLAYER_SIZE_SELECTORS = [
  ".kplayer",
  ".kplayer-video-wrap",
  "video",
  ".kplayer-poster",
] as const;

export function isLandscapeVideo(detail?: {
  resolutions?: Array<{ width?: number; height?: number }>;
} | null): boolean {
  const res = detail?.resolutions?.[0];
  const width = Number(res?.width);
  const height = Number(res?.height);
  return width > 0 && height > 0 && width > height;
}

export function applyContainPlayerBoxStyle(el: {
  style: { width: string; height: string; maxWidth: string; maxHeight: string };
}): void {
  el.style.width = "100%";
  el.style.height = "100%";
  el.style.maxWidth = "100%";
  el.style.maxHeight = "100%";
}

/**
 * After fullscreen / orientation change, the player may keep landscape pixel
 * sizes (e.g. 844x390) inside a portrait phone. Force the box back to 100%.
 */
export function resetMobileWatchPlayerSize(
  root: ParentNode,
  options?: { isFullscreen?: boolean },
): void {
  if (options?.isFullscreen) {
    return;
  }

  for (const selector of MOBILE_WATCH_PLAYER_SIZE_SELECTORS) {
    root.querySelectorAll(selector).forEach((node) => {
      applyContainPlayerBoxStyle(node as HTMLElement);
    });
  }
}

export function isDocumentFullscreen(doc: {
  fullscreenElement: Element | null;
  webkitFullscreenElement?: Element | null;
}): boolean {
  return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
}
