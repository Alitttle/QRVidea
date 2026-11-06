import { describe, it, expect } from 'vitest'
import {
  chapterStartsToMarkerPercents,
  findChapterMarkerByTrackPercent
} from './videoChapterMarkers'

describe('chapterStartsToMarkerPercents', () => {
  it('returns empty when no duration or no chapters', () => {
    expect(chapterStartsToMarkerPercents([], 100)).toEqual([])
    expect(chapterStartsToMarkerPercents([{ id: 1, startTime: '00:01:00' }], 0)).toEqual([])
    expect(chapterStartsToMarkerPercents([{ id: 1, startTime: '00:01:00' }], -1)).toEqual([])
  })

  it('maps start times to percents', () => {
    const chapters = [
      { id: 1, startTime: '00:00:00' },
      { id: 2, startTime: '00:05:00' }
    ]
    expect(chapterStartsToMarkerPercents(chapters, 600)).toEqual([
      { id: 1, percent: 0 },
      { id: 2, percent: 50 }
    ])
  })

  it('clamps to duration', () => {
    const r = chapterStartsToMarkerPercents([{ id: 1, startTime: '00:10:00' }], 300)
    expect(r[0]?.percent).toBe(100)
  })
})

describe('findChapterMarkerByTrackPercent', () => {
  const m = [
    { id: 1, percent: 0 },
    { id: 2, percent: 50 },
    { id: 3, percent: 75 }
  ]

  it('returns single chapter for any click', () => {
    const one = [{ id: 9, percent: 33 }]
    expect(findChapterMarkerByTrackPercent(one, 0)?.id).toBe(9)
    expect(findChapterMarkerByTrackPercent(one, 99.9)?.id).toBe(9)
  })

  it('uses midpoint zones between markers', () => {
    expect(findChapterMarkerByTrackPercent(m, 0)?.id).toBe(1)
    expect(findChapterMarkerByTrackPercent(m, 24)?.id).toBe(1)
    expect(findChapterMarkerByTrackPercent(m, 25)?.id).toBe(2)
    expect(findChapterMarkerByTrackPercent(m, 62.4)?.id).toBe(2)
    expect(findChapterMarkerByTrackPercent(m, 62.5)?.id).toBe(3)
    expect(findChapterMarkerByTrackPercent(m, 100)?.id).toBe(3)
  })
})
