import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getAreaColumns,
  getSelectData,
  isAreaPickerDesktop,
  isSelectFinish,
  loadAreaData,
  AREA_PICKER_DESKTOP_MIN_WIDTH,
} from './utils'
import type { AreaData } from './types'

const mockAreaData: AreaData[] = [
  {
    name: '广东省',
    code: '440000',
    childrens: [
      {
        name: '广州市',
        code: '440100',
        childrens: [
          { name: '天河区', code: '440106' },
          { name: '越秀区', code: '440104' },
        ],
      },
    ],
  },
]

describe('area-picker utils', () => {
  describe('getSelectData', () => {
    it('returns area names for code array 省/市/区', () => {
      const result = getSelectData(['440000', '440100', '440106'], mockAreaData)
      expect(result.map((i) => i.name)).toEqual(['广东省', '广州市', '天河区'])
      expect(result.map((i) => i.code)).toEqual(['440000', '440100', '440106'])
    })

    it('returns empty array for empty value', () => {
      expect(getSelectData([], mockAreaData)).toEqual([])
    })

    it('returns partial when only province selected', () => {
      const result = getSelectData(['440000'], mockAreaData)
      expect(result.map((i) => i.name)).toEqual(['广东省'])
    })
  })

  describe('isSelectFinish', () => {
    it('true when last level has no childrens', () => {
      expect(isSelectFinish(['440000', '440100', '440106'], mockAreaData)).toBe(true)
    })

    it('false when only province selected', () => {
      expect(isSelectFinish(['440000'], mockAreaData)).toBe(false)
    })
  })

  describe('desktop layout helpers', () => {
    it('treats 768px and above as desktop', () => {
      expect(AREA_PICKER_DESKTOP_MIN_WIDTH).toBe(768)
      expect(isAreaPickerDesktop(767)).toBe(false)
      expect(isAreaPickerDesktop(768)).toBe(true)
      expect(isAreaPickerDesktop(1280)).toBe(true)
    })

    it('starts with one column when nothing is selected', () => {
      const columns = getAreaColumns([], mockAreaData)
      expect(columns).toHaveLength(1)
      expect(columns[0].map((i) => i.name)).toEqual(['广东省'])
    })

    it('adds city then district columns as selection deepens', () => {
      expect(getAreaColumns(['440000'], mockAreaData)).toHaveLength(2)
      const full = getAreaColumns(['440000', '440100', '440106'], mockAreaData)
      expect(full).toHaveLength(3)
      expect(full[2].map((i) => i.name)).toEqual(['天河区', '越秀区'])
    })

    it('returns empty columns for empty area data', () => {
      expect(getAreaColumns([], [])).toEqual([])
    })
  })

  describe('loadAreaData', () => {
    beforeEach(() => {
      vi.resetModules()
    })

    it('returns array of AreaData', async () => {
      const data = await loadAreaData()
      expect(Array.isArray(data)).toBe(true)
      expect(data.length).toBeGreaterThan(0)
      expect(data[0]).toHaveProperty('name')
      expect(data[0]).toHaveProperty('code')
    })
  })
})
