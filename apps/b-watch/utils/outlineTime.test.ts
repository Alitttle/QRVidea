import { describe, it, expect } from 'vitest'
import { formatOutlineTimeDisplay, parseOutlineTimeToSeconds } from './outlineTime'

describe('parseOutlineTimeToSeconds', () => {
  it('parses HH:MM:SS', () => {
    expect(parseOutlineTimeToSeconds('00:00:00')).toBe(0)
    expect(parseOutlineTimeToSeconds('00:05:00')).toBe(300)
    expect(parseOutlineTimeToSeconds('01:02:03')).toBe(3723)
  })

  it('ignores fractional seconds when parsing', () => {
    expect(parseOutlineTimeToSeconds('00:05:00.999')).toBe(300)
    expect(parseOutlineTimeToSeconds('00:00:12.5')).toBe(12)
    expect(parseOutlineTimeToSeconds('00:00:04,090')).toBe(4)
    expect(parseOutlineTimeToSeconds('00:01:41,880')).toBe(101)
  })

  it('parses MM:SS', () => {
    expect(parseOutlineTimeToSeconds('5:30')).toBe(330)
  })

  it('handles empty and invalid', () => {
    expect(parseOutlineTimeToSeconds('')).toBe(0)
    expect(parseOutlineTimeToSeconds('  ')).toBe(0)
    expect(parseOutlineTimeToSeconds('aa:bb')).toBe(0)
  })
})

describe('formatOutlineTimeDisplay', () => {
  it('strips fractional seconds (dot or SRT comma)', () => {
    expect(formatOutlineTimeDisplay('00:05:00.123')).toBe('00:05:00')
    expect(formatOutlineTimeDisplay('01:02:03.456789')).toBe('01:02:03')
    expect(formatOutlineTimeDisplay('00:00:04,090')).toBe('00:00:04')
    expect(formatOutlineTimeDisplay('00:01:41,880')).toBe('00:01:41')
  })

  it('leaves integer times unchanged', () => {
    expect(formatOutlineTimeDisplay('00:05:00')).toBe('00:05:00')
    expect(formatOutlineTimeDisplay('5:30')).toBe('5:30')
  })

  it('handles empty', () => {
    expect(formatOutlineTimeDisplay('')).toBe('')
    expect(formatOutlineTimeDisplay('  ')).toBe('')
  })
})
