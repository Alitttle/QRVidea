export type QrWatchEngagement = {
  showLikesEnabled: boolean;
  showViewersEnabled: boolean;
  likeCount: number;
  playCount: number;
};

function isEnabled(value: string | boolean | null | undefined): boolean {
  return value === 'Y' || value === true;
}

function toCount(value: number | string | null | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * 观看页展示用：初始点赞/播放数 + 真实统计。
 * 开关只控制是否展示，计数始终把基数加进去。
 */
export function buildQrWatchEngagement(options: {
  ext?: {
    showLikesEnabled?: string | boolean | null;
    showViewersEnabled?: string | boolean | null;
    baselikes?: number | string | null;
    baseviewers?: number | string | null;
  } | null;
  realLikeCount?: number | null;
  realPlayCount?: number | null;
}): QrWatchEngagement {
  const ext = options.ext || {};
  return {
    showLikesEnabled: isEnabled(ext.showLikesEnabled),
    showViewersEnabled: isEnabled(ext.showViewersEnabled),
    likeCount: toCount(ext.baselikes) + toCount(options.realLikeCount),
    playCount: toCount(ext.baseviewers) + toCount(options.realPlayCount),
  };
}
