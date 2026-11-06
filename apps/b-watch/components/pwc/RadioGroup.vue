<template>
  <div class="pwc-radio-group">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide, computed } from 'vue'

const props = defineProps<{
  modelValue?: string | number | string[]
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string | number): void }>()

const currentValue = computed({
  get: () => (Array.isArray(props.modelValue) ? props.modelValue[0] : props.modelValue),
  set: (v) => emit('update:modelValue', v as string | number),
})

provide('pwcRadioGroup', {
  modelValue: currentValue,
  select: (v: string | number) => {
    currentValue.value = v
  },
})
</script>

<style scoped>
.pwc-radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
}
</style>
