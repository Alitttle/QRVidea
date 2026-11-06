import { describe, expect, it } from 'vitest'
import { shouldShowPdfBackToTop } from './pdfBackToTopVisibility'

describe('shouldShowPdfBackToTop', () => {
  it('returns false before scrolling past threshold below PDF section top', () => {
    expect(shouldShowPdfBackToTop(400, 500, 100)).toBe(false)
    expect(shouldShowPdfBackToTop(599, 500, 100)).toBe(false)
  })

  it('returns true at or after threshold below PDF section top', () => {
    expect(shouldShowPdfBackToTop(600, 500, 100)).toBe(true)
    expect(shouldShowPdfBackToTop(1200, 500, 100)).toBe(true)
  })

  it('handles zero threshold', () => {
    expect(shouldShowPdfBackToTop(499, 500, 0)).toBe(false)
    expect(shouldShowPdfBackToTop(500, 500, 0)).toBe(true)
  })
})
