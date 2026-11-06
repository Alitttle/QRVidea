import type { AreaData } from './types'

export const AREA_DATA_URL = 'https://s4.videocc.net/library/china-area/china-area-20200630.json'

/** 与信息采集弹窗一致：≥768px 使用桌面分栏，避免手机底栏铺满 web */
export const AREA_PICKER_DESKTOP_MIN_WIDTH = 768

export function isAreaPickerDesktop(viewportWidth: number): boolean {
  return viewportWidth >= AREA_PICKER_DESKTOP_MIN_WIDTH
}

/**
 * 桌面端级联列：第 0 列为全部一级，后续列为已选节点的 children
 */
export function getAreaColumns(value: string[], data: AreaData[]): AreaData[][] {
  if (!data.length) return []
  const columns: AreaData[][] = [data]
  const selected = getSelectData(value, data)
  for (const item of selected) {
    if (item.childrens?.length) columns.push(item.childrens)
  }
  return columns
}

let loadPromise: Promise<AreaData[]> | undefined

/** 加载省市区数据，结果带缓存 */
export async function loadAreaData(): Promise<AreaData[]> {
  if (!loadPromise) {
    loadPromise = fetch(AREA_DATA_URL)
      .then((r) => r.json())
      .then((data: AreaData[]) => data)
  }
  return loadPromise
}

/**
 * 通过 value（code 数组）与级联数据获取已选中的地区数据
 * 与 @polyv/vue-components area-picker utils 一致
 */
export function getSelectData(value: string[], data: AreaData[]): AreaData[] {
  const res: AreaData[] = []
  const [first, ...otherValue] = value
  if (first === undefined) return res

  const selected = data.find((item) => item.code === first)
  if (selected) res.push(selected)
  if (selected?.childrens?.length) {
    res.push(...getSelectData(otherValue, selected.childrens))
  }
  return res
}

/**
 * 是否已选择完成（最后一级无 childrens）
 * 与 @polyv/vue-components area-picker utils 一致
 */
export function isSelectFinish(value: string[], data: AreaData[]): boolean {
  const selectData = getSelectData(value, data)
  const lastData = selectData[selectData.length - 1]
  return !!(selectData.length && (!lastData?.childrens || !lastData.childrens.length))
}
