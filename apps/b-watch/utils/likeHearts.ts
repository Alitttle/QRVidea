export interface LikeHeart {
  id: number
  videoId: string
  xOffset: number
  durationMs: number
}

/**
 * Add a new heart to the list while keeping the total count
 * within the specified maximum. When the limit is exceeded,
 * the oldest hearts are dropped first.
 */
export function addHeartWithLimit(
  hearts: LikeHeart[],
  heart: LikeHeart,
  maxHearts: number
): LikeHeart[] {
  if (maxHearts <= 0) {
    return []
  }

  const next = [...hearts, heart]

  if (next.length <= maxHearts) {
    return next
  }

  const overflow = next.length - maxHearts
  return next.slice(overflow)
}

