/** 与 @polyv/vue-components AreaPicker 一致：地区数据结构（库中字段为 childrens） */
export interface AreaData {
  name: string
  code: string
  childrens?: AreaData[]
}

export type AreaPickerValue = string[]
