import { describe, expect, it } from 'vitest'
import {
  VIDEO_CONTROLS_MARGIN,
  clampControlsToViewport,
  defaultVideoControlsPosition
} from './videoControlsClamp'

describe('clampControlsToViewport', () => {
  it('keeps control fully inside viewport', () => {
    const { x, y } = clampControlsToViewport(1000, 900, 48, 120, 390, 844, VIDEO_CONTROLS_MARGIN)
    expect(x).toBeLessThanOrEqual(390 - 48 - VIDEO_CONTROLS_MARGIN)
    expect(x).toBeGreaterThanOrEqual(VIDEO_CONTROLS_MARGIN)
    expect(y).toBeLessThanOrEqual(844 - 120 - VIDEO_CONTROLS_MARGIN)
    expect(y).toBeGreaterThanOrEqual(VIDEO_CONTROLS_MARGIN)
  })

  it('does not change position when already valid', () => {
    const pos = clampControlsToViewport(300, 400, 48, 120, 390, 844, VIDEO_CONTROLS_MARGIN)
    expect(pos).toEqual({ x: 300, y: 400 })
  })

  it('handles narrow viewport vs wide saved x', () => {
    const { x } = clampControlsToViewport(400, 100, 48, 120, 320, 600, VIDEO_CONTROLS_MARGIN)
    expect(x).toBe(320 - 48 - VIDEO_CONTROLS_MARGIN)
  })
})

describe('defaultVideoControlsPosition', () => {
  it('places control at right edge with margin', () => {
    const { width: vw, height: vh } = { width: 390, height: 844 }
    const cw = 44
    const ch = 130
    const pos = defaultVideoControlsPosition(cw, ch, vw, vh)
    expect(pos.x).toBe(vw - cw - VIDEO_CONTROLS_MARGIN)
  })
})
