<template>
  <div
    class="pwc-checkbox is-fill"
    :class="{ 'is-checked': isChecked, 'is-active': isChecked }"
    @click="onClick"
  >
    <div class="pwc-checkbox__inner">
      <span v-if="isChecked" class="pwc-checkbox__inner__icon">✓</span>
    </div>
    <div class="pwc-checkbox__content"><slot>{{ label }}</slot></div>
  </div>
</template>

<script setup lang="ts">
import { inject, computed } from 'vue'

const props = defineProps<{
  checkboxValue?: string | number
  label?: string
}>()

const group = inject<{
  isChecked: (v: string | number) => boolean
  toggle: (v: string | number) => void
} | null>('pwcCheckboxGroup', null)

const isChecked = computed(() => {
  if (!group || props.checkboxValue === undefined) return false
  return group.isChecked(props.checkboxValue)
})

function onClick() {
  if (props.checkboxValue !== undefined && group) {
    group.toggle(props.checkboxValue)
  }
}
</script>

<style scoped>
.pwc-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #333;
}
.pwc-checkbox__inner {
  width: 16px;
  height: 16px;
  border: 1px solid #d9d9d9;
  border-radius: 2px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.pwc-checkbox.is-fill .pwc-checkbox__inner {
  border-color: rgba(0, 0, 0, 0.1);
  background-color: #fff;
}
.pwc-checkbox.is-checked .pwc-checkbox__inner,
.pwc-checkbox.is-active .pwc-checkbox__inner {
  background: #1890ff;
  border-color: #1890ff;
}
.pwc-checkbox__inner__icon {
  color: #fff;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pwc-checkbox__content {
  flex: 1;
  font-size: 14px;
  line-height: 20px;
}
.pwc-checkbox__content:empty {
  display: none;
}
</style>
