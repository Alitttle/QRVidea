export function getVPoolIdFromVid(vid: string): string {
  if (isBlank(vid)) {
    return '';
  }
  const underlineIndex = vid.indexOf('_');
  if (underlineIndex > 0) {
    return vid.substring(0, underlineIndex);
  } else {
    return vid;
  }
}

/** Strip displayed vid suffix (`poolId_x`) so list search can match video_pool_id. */
export function normalizeVideoSearchKeyword(keyword?: string | null): string {
  const raw = keyword?.trim() ?? '';
  if (!raw) {
    return '';
  }
  return getVPoolIdFromVid(raw);
}

/**
 * Hex-like ids (full / truncated vid) should search across folders.
 * Short title keywords keep the current category filter.
 */
export function isLikelyVideoIdKeyword(keyword: string): boolean {
  const normalized = normalizeVideoSearchKeyword(keyword);
  return /^[a-zA-Z0-9]{16,}$/.test(normalized);
}

export function vidFromVideoPoolId(videoPoolId: string): string {
  if (videoPoolId.includes('_')) {
    return videoPoolId;
  }
  return videoPoolId + '_' + videoPoolId.charAt(0);
}

export function isBlank(str: string | null | undefined): boolean {
  return str === null || str === undefined || str.trim().length === 0;
}
