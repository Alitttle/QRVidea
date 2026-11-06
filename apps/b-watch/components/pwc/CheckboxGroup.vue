<template>
  <div class="pwc-checkbox-group">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide, computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: (string | number)[] | string
  }>(),
  { modelValue: () => [] }
)

const emit = defineEmits<{ (e: 'update:modelValue', value: (string | number)[]): void }>()

const currentValue = computed({
  get: () => (Array.isArray(props.modelValue) ? props.modelValue : typeof props.modelValue === 'string' ? [props.modelValue] : []),
  set: (v) => emit('update:modelValue', v || []),
})

function toggle(checkboxValue: string | number) {
  const arr = [...(currentValue.value || [])]
  const idx = arr.indexOf(checkboxValue)
  if (idx >= 0) arr.splice(idx, 1)
  else arr.push(checkboxValue)
  currentValue.value = arr
}

function isChecked(checkboxValue: string | number) {
  return (currentValue.value || []).includes(checkboxValue)
}

provide('pwcCheckboxGroup', {
  modelValue: currentValue,
  toggle,
  isChecked,
})
</script>

<style scoped>
.pwc-checkbox-group {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
}
</style>
