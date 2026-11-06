import { describe, it, expect } from 'vitest'
import { getColumnVideoListStorageKey } from './columnVideoListStorage'

describe('getColumnVideoListStorageKey', () => {
  it('returns key with column id', () => {
    expect(getColumnVideoListStorageKey('col-1')).toBe('column_col-1_video_list')
  })

  it('returns consistent key for same id', () => {
    const key1 = getColumnVideoListStorageKey('123')
    const key2 = getColumnVideoListStorageKey('123')
    expect(key1).toBe(key2)
  })

  it('returns different keys for different ids', () => {
    expect(getColumnVideoListStorageKey('a')).not.toBe(getColumnVideoListStorageKey('b'))
  })
})
