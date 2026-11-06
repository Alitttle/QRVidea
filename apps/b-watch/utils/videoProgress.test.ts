import { describe, it, expect } from 'vitest'
import { computeProgressPercentage } from './videoProgress'

describe('computeProgressPercentage', () => {
  it('returns 0 when duration is 0 or negative', () => {
    expect(computeProgressPercentage(10, 0)).toBe(0)
    expect(computeProgressPercentage(10, -5)).toBe(0)
  })

  it('returns 0 when current is negative', () => {
    expect(computeProgressPercentage(-10, 100)).toBe(0)
  })

  it('returns 100 when current is greater than duration', () => {
    expect(computeProgressPercentage(150, 100)).toBe(100)
  })

  it('returns correct percentage for normal values', () => {
    expect(computeProgressPercentage(30, 120)).toBeCloseTo(25)
    expect(computeProgressPercentage(60, 120)).toBeCloseTo(50)
  })

  it('handles non-finite numbers safely', () => {
    expect(computeProgressPercentage(Number.NaN, 100)).toBe(0)
    expect(computeProgressPercentage(10, Number.NaN)).toBe(0)
    expect(computeProgressPercentage(Number.POSITIVE_INFINITY, 100)).toBe(100)
  })
})

