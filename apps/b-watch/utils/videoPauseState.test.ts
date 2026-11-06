import { describe, it, expect } from 'vitest'
import { isPausedOverlayVisible } from './videoPauseState'

describe('isPausedOverlayVisible', () => {
  it('returns false when there is no current video id', () => {
    expect(isPausedOverlayVisible(null, undefined, 0, 0)).toBe(false)
  })

  it('returns false when indexes are negative', () => {
    expect(isPausedOverlayVisible('v1', 'v1', -1, 0)).toBe(false)
    expect(isPausedOverlayVisible('v1', 'v1', 0, -1)).toBe(false)
  })

  it('returns true only when paused video matches current and indexes match', () => {
    expect(isPausedOverlayVisible('v1', 'v1', 1, 1)).toBe(true)
    expect(isPausedOverlayVisible('v1', 'v2', 1, 1)).toBe(false)
    expect(isPausedOverlayVisible('v1', 'v1', 1, 2)).toBe(false)
  })
})

