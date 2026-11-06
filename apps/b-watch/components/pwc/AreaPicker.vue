<template>
  <div class="pwc-area-picker">
    <div
      class="pwc-form-base is-cursor-pointer"
      :class="size ? `is-size-${size}` : 'is-size-medium'"
      @click="openPopup"
    >
      <div class="pwc-form-base__prefix" />
      <div class="pwc-form-base__content">
        <input
          :value="displayText"
          :placeholder="inputPlaceholder"
          readonly
          class="pwc-area-picker__input-inner"
        >
      </div>
      <div class="pwc-form-base__suffix">
        <span class="pwc-area-picker__arrow">›</span>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="showPopup" class="pwc-area-picker__overlay" @click.self="onClose">
        <div class="pwc-area-picker__popup">
          <!-- 头部：取消 | 占位标题 | 确定 -->
          <div class="pwc-area-picker__header">
            <div class="pwc-area-picker__header__cancel" @click="onClose">
              {{ t('cancel') }}
            </div>
            <div class="pwc-area-picker__header__placeholder">
              {{ inputPlaceholder }}
            </div>
            <div
              class="pwc-area-picker__header__confirm"
              :class="{ 'pwc-area-picker__header__confirm--disabled': !isFinish }"
              @click="onConfirm"
            >
              {{ t('confirm') }}
            </div>
          </div>

          <!-- 手机：Tab + 单列列表 -->
          <div class="pwc-area-picker__mobile">
            <div class="pwc-area-picker__tabs">
              <div
                v-for="(item, index) in tabList"
                :key="item.name"
                class="pwc-area-picker__tab-item"
                :class="{ 'is-active': dimension === index }"
                @click="onClickTab(index)"
              >
                <span>{{ item.name }}</span>
              </div>
            </div>

            <div class="pwc-area-picker__list">
              <div
                v-for="item in listData"
                :key="item.code"
                class="pwc-area-picker__list__item"
                :class="{ 'is-selected': isSelected(item.code) }"
                @click="onClickItem(item)"
              >
                <span>{{ item.name }}</span>
                <span v-if="isSelected(item.code)" class="pwc-area-picker__check">✓</span>
              </div>
            </div>
          </div>

          <!-- 桌面：多列级联，避免底栏铺满 -->
          <div class="pwc-area-picker__columns">
            <div
              v-for="(col, colIndex) in desktopColumns"
              :key="colIndex"
              class="pwc-area-picker__column"
            >
              <div
                v-for="item in col"
                :key="item.code"
                class="pwc-area-picker__list__item"
                :class="{ 'is-selected': pickerValue[colIndex] === item.code }"
                @click="onClickColumnItem(colIndex, item)"
              >
                <span>{{ item.name }}</span>
                <span v-if="pickerValue[colIndex] === item.code" class="pwc-area-picker__check">✓</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import type { AreaData } from './area-picker/types'
import { getAreaColumns, getSelectData, isSelectFinish, loadAreaData } from './area-picker/utils'

const { t } = useAppI18n()

const props = withDefaults(
  defineProps<{
    modelValue?: string[] | string
    placeholder?: string
    size?: 'large' | 'medium' | 'small'
  }>(),
  {
    modelValue: () => [],
    placeholder: undefined,
  }
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>()

const listValue = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue : props.modelValue ? [props.modelValue] : []
)

const showPopup = ref(false)
const areaData = ref<AreaData[]>([])
const pickerValue = ref<string[]>([])
const dimension = ref(0)

onMounted(async () => {
  areaData.value = await loadAreaData()
})

const inputPlaceholder = computed(() => props.placeholder || t('chooseRegion'))

/** 已选中的地区数据（用于展示名称） */
const pickerData = computed(() => getSelectData(pickerValue.value, areaData.value))

/** 输入框展示文案：已选名称用 / 拼接，与库一致 */
const displayText = computed(() => pickerData.value.map((i) => i.name).join('/'))

/** 是否选择完成（最后一级无子节点） */
const isFinish = computed(() => isSelectFinish(pickerValue.value, areaData.value))

/** Tab 列表：省/市/区，已选则显示选中名称 */
const tabList = computed(() => {
  const list = [{ name: t('areaProvince') }, { name: t('areaCity') }, { name: t('areaDistrict') }]
  pickerData.value.forEach((item, index) => {
    if (index < list.length) list[index].name = item.name
  })
  return list
})

/** 当前维度下的列表数据 */
const listData = computed(() => {
  if (dimension.value === 0) return areaData.value
  const parent = pickerData.value[dimension.value - 1]
  return parent?.childrens ?? []
})

/** 桌面端并排级联列 */
const desktopColumns = computed(() => getAreaColumns(pickerValue.value, areaData.value))

function isSelected(code: string) {
  return pickerValue.value[dimension.value] === code
}

function openPopup() {
  pickerValue.value = [...listValue.value]
  dimension.value = 0
  showPopup.value = true
}

function onClose() {
  if (!isFinish.value) {
    pickerValue.value = [...listValue.value]
  }
  showPopup.value = false
}

function onConfirm() {
  if (!isFinish.value) return
  emit('update:modelValue', [...pickerValue.value])
  showPopup.value = false
}

function onClickTab(index: number) {
  if (index === 0 || index <= pickerData.value.length) {
    dimension.value = index
  }
}

function onClickItem(data: AreaData) {
  const newValue = [...pickerValue.value]
  newValue[dimension.value] = data.code
  pickerValue.value = newValue.slice(0, dimension.value + 1)
  if (dimension.value < tabList.value.length - 1) {
    dimension.value++
  }
}

function onClickColumnItem(colIndex: number, data: AreaData) {
  dimension.value = colIndex
  onClickItem(data)
}

watch(listValue, (val) => {
  const text = (val || []).join('')
  const innerText = pickerValue.value.join('')
  if (text !== innerText && !showPopup.value) {
    pickerValue.value = [...(val || [])]
  }
}, { immediate: true })

watch(pickerData, () => {
  if (pickerData.value.length === 0) dimension.value = 0
})
</script>

<style scoped>
.pwc-area-picker .pwc-form-base {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  font-size: 14px;
  color: #333;
}
.pwc-area-picker .pwc-form-base:focus-within {
  border-color: #1890ff;
}
.pwc-area-picker .pwc-form-base__prefix,
.pwc-area-picker .pwc-form-base__suffix {
  flex-shrink: 0;
}
.pwc-area-picker .pwc-form-base__content {
  flex: 1;
  overflow: hidden;
  min-width: 0;
}
.pwc-area-picker__input-inner {
  display: block;
  width: 100%;
  border: none;
  background: none;
  font-size: inherit;
  color: inherit;
  cursor: pointer;
  padding: 8px 12px;
  box-sizing: border-box;
}
.pwc-area-picker__input-inner::placeholder {
  color: #999;
}
.pwc-area-picker__input-inner:focus {
  outline: none;
}
.pwc-area-picker .pwc-form-base__suffix .pwc-area-picker__arrow {
  color: #999;
  padding: 0 12px;
  display: block;
}
/* size 与 Input 组件保持一致 */
.pwc-area-picker .is-size-small .pwc-area-picker__input-inner {
  padding: 6px 10px;
  font-size: 12px;
  height: 32px;
}
.pwc-area-picker .is-size-medium .pwc-area-picker__input-inner {
  font-size: 14px;
  height: 44px;
}
.pwc-area-picker .is-size-large .pwc-area-picker__input-inner {
  padding: 10px 12px;
  font-size: 16px;
  height: 52px;
}

/* 弹层：与库一致从底部弹出 */
.pwc-area-picker__overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 2000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.pwc-area-picker__popup {
  width: 100%;
  max-height: 70vh;
  background: #fff;
  border-radius: 16px 16px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 头部 */
.pwc-area-picker__header {
  box-sizing: border-box;
  display: flex;
  flex-shrink: 0;
  width: 100%;
  height: 50px;
  padding: 0 16px;
  font-size: 16px;
  line-height: 50px;
  align-items: center;
}
.pwc-area-picker__header__cancel {
  color: #9195a1;
  cursor: pointer;
}
.pwc-area-picker__header__placeholder {
  flex: 1;
  overflow: hidden;
  font-size: 16px;
  text-align: center;
  color: #333;
}
.pwc-area-picker__header__confirm {
  color: #1890ff;
  cursor: pointer;
}
.pwc-area-picker__header__confirm--disabled {
  color: rgba(24, 144, 255, 0.5);
  cursor: not-allowed;
}

/* Tabs */
.pwc-area-picker__tabs {
  height: 58px;
  display: flex;
  flex-shrink: 0;
}
.pwc-area-picker__tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: #333;
  cursor: pointer;
  position: relative;
  white-space: nowrap;
}
.pwc-area-picker__tab-item.is-active {
  color: #1890ff;
}
.pwc-area-picker__tab-item.is-active::after {
  content: '';
  height: 2px;
  width: 35px;
  background: #1890ff;
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
}

/* 列表 */
.pwc-area-picker__list {
  flex: 1;
  overflow-y: auto;
  min-height: 200px;
}
.pwc-area-picker__list__item {
  height: 44px;
  line-height: 44px;
  padding-left: 33px;
  padding-right: 16px;
  font-size: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #333;
}
.pwc-area-picker__list__item:nth-child(odd) {
  background: #fafafa;
}
.pwc-area-picker__list__item.is-selected {
  color: #1890ff;
}
.pwc-area-picker__check {
  font-size: 14px;
}

.pwc-area-picker__columns {
  display: none;
}

.pwc-area-picker__column {
  flex: 1;
  overflow-y: auto;
  min-width: 0;
  border-right: 1px solid #f0f0f0;
}

.pwc-area-picker__column:last-child {
  border-right: none;
}

@media (min-width: 768px) {
  .pwc-area-picker__overlay {
    align-items: center;
    padding: 24px;
  }
  .pwc-area-picker__popup {
    width: min(720px, 100%);
    max-height: min(70vh, 560px);
    border-radius: 16px;
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.2);
  }
  .pwc-area-picker__mobile {
    display: none;
  }
  .pwc-area-picker__columns {
    display: flex;
    flex: 1;
    min-height: 280px;
    overflow: hidden;
  }
}
</style>
