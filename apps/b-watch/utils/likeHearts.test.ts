import { describe, it, expect } from 'vitest'
import { addHeartWithLimit, type LikeHeart } from './likeHearts'

const makeHeart = (id: number): LikeHeart => ({
  id,
  videoId: 'v1',
  xOffset: 0,
  durationMs: 1000
})

describe('addHeartWithLimit', () => {
  it('adds heart when under limit', () => {
    const result = addHeartWithLimit([], makeHeart(1), 10)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(1)
  })

  it('keeps at most maxHearts hearts', () => {
    const initial: LikeHeart[] = [makeHeart(1), makeHeart(2), makeHeart(3)]
    const result = addHeartWithLimit(initial, makeHeart(4), 3)
    expect(result).toHaveLength(3)
    expect(result.map(h => h.id)).toEqual([2, 3, 4])
  })

  it('drops all hearts when maxHearts is non-positive', () => {
    const initial: LikeHeart[] = [makeHeart(1)]
    expect(addHeartWithLimit(initial, makeHeart(2), 0)).toEqual([])
    expect(addHeartWithLimit(initial, makeHeart(2), -1)).toEqual([])
  })
})

