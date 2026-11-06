import { describe, it, expect } from 'vitest'
import { getChapterMarkerTipInlineStyle } from './chapterMarkerTipPosition'

describe('getChapterMarkerTipInlineStyle', () => {
  it('aligns to start when near left edge', () => {
    const s = getChapterMarkerTipInlineStyle(0)
    expect(s.left).toBe('0')
    expect(s.transform).toBe('none')
    expect(s.textAlign).toBe('left')
  })

  it('aligns to end when near right edge', () => {
    const s = getChapterMarkerTipInlineStyle(100)
    expect(s.left).toBe('auto')
    expect(s.right).toBe('0')
    expect(s.transform).toBe('none')
    expect(s.textAlign).toBe('right')
  })

  it('centers in the middle', () => {
    const s = getChapterMarkerTipInlineStyle(50)
    expect(s.left).toBe('50%')
    expect(s.transform).toBe('translateX(-50%)')
    expect(s.textAlign).toBe('center')
  })

  it('uses dynamic edge threshold to avoid overflow', () => {
    const s = getChapterMarkerTipInlineStyle(82, {
      trackWidthPx: 320,
      maxTipWidthPx: 240,
      edgeGapPx: 8
    })
    expect(s.right).toBe('0')
    expect(s.transform).toBe('none')
    expect(s.textAlign).toBe('right')
  })
})
