import { parseOutlineTimeToSeconds } from './outlineTime'
import { computeProgressPercentage } from './videoProgress'

export interface ChapterMarkerInput {
  id: number
  startTime: string
}

/** 根据章节开始时间与视频总时长，计算进度条上圆点的 left 百分比（0–100） */
export function chapterStartsToMarkerPercents(
  chapters: ChapterMarkerInput[],
  durationSec: number
): { id: number; percent: number }[] {
  if (durationSec <= 0 || !chapters.length) return []
  return chapters.map((ch) => ({
    id: ch.id,
    percent: computeProgressPercentage(parseOutlineTimeToSeconds(ch.startTime), durationSec)
  }))
}

export type ChapterMarkerPercent = { id: number; percent: number }

/**
 * 将轨道点击位置（0–100，对应进度条宽度）映射到章节：
 * 相邻两章中点之间为该章「热区」，便于移动端不必精确点小圆点。
 */
export function findChapterMarkerByTrackPercent(
  markers: ChapterMarkerPercent[],
  clickPercent: number
): ChapterMarkerPercent | null {
  if (!markers.length) return null
  const c = Math.max(0, Math.min(100, clickPercent))
  const sorted = [...markers].sort((a, b) => a.percent - b.percent)
  const n = sorted.length
  if (n === 1) return sorted[0] ?? null

  const p = (i: number) => sorted[i]!.percent

  for (let i = 0; i < n; i++) {
    const left = i === 0 ? 0 : (p(i - 1) + p(i)) / 2
    const right = i === n - 1 ? 100 : (p(i) + p(i + 1)) / 2
    if (i === n - 1) {
      if (c >= left && c <= 100) return sorted[i]!
    } else if (c >= left && c < right) {
      return sorted[i]!
    }
  }
  return null
}
