import test from 'node:test'
import assert from 'node:assert/strict'
import type { AreaData } from './types.ts'
import {
  AREA_PICKER_DESKTOP_MIN_WIDTH,
  getAreaColumns,
  isAreaPickerDesktop
} from './utils.ts'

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
          { name: '越秀区', code: '440104' }
        ]
      }
    ]
  }
]

test('768px is the desktop breakpoint for the area picker', () => {
  assert.equal(AREA_PICKER_DESKTOP_MIN_WIDTH, 768)
  assert.equal(isAreaPickerDesktop(767), false)
  assert.equal(isAreaPickerDesktop(768), true)
  assert.equal(isAreaPickerDesktop(1280), true)
})

test('desktop columns start with provinces only', () => {
  const columns = getAreaColumns([], mockAreaData)
  assert.equal(columns.length, 1)
  assert.deepEqual(columns[0].map((item) => item.name), ['广东省'])
})

test('desktop columns expand to city and district after selection', () => {
  assert.equal(getAreaColumns(['440000'], mockAreaData).length, 2)
  const full = getAreaColumns(['440000', '440100', '440106'], mockAreaData)
  assert.equal(full.length, 3)
  assert.deepEqual(full[2].map((item) => item.name), ['天河区', '越秀区'])
})

test('empty area data yields no desktop columns', () => {
  assert.deepEqual(getAreaColumns([], []), [])
})
