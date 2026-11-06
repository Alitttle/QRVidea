import { describe, it, expect } from 'vitest'
import { buildColumnSwipePlayRoute } from './videoRoute'

describe('videoRoute', () => {
  describe('buildColumnSwipePlayRoute', () => {
    it('should build correct route for given column and video id', () => {
      const route = buildColumnSwipePlayRoute('123', '456')

      expect(route).toEqual({
        path: '/column/123/play',
        query: {
          vid: '456',
        },
      })
    })
  })
})

