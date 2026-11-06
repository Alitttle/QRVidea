<template>
  <div class="pwc-form-item pwc-form-item--header" :class="{ 'is-error': errorMessage }">
    <div class="pwc-form-item__body">
      <div v-if="label" class="pwc-form-item__label">
        <span v-if="required" class="pwc-form-item__label__required"> * </span>
        {{ label }}
      </div>
      <div class="pwc-form-item__content">
        <slot />
      </div>
    </div>
    <div class="pwc-form-item__footer" :class="{ 'has-error': errorMessage }">
      <div v-if="errorMessage" class="pwc-form-item__error">
        {{ errorMessage }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { inject, computed, type ComputedRef } from 'vue'

const props = withDefaults(
  defineProps<{
    formField?: string
    label?: string
    required?: boolean
  }>(),
  {
    required: false,
  }
)

const formWrap = inject<{
  errorMap: { value: Record<string, string> }
}>('pwcFormWrap')

const errorMessage: ComputedRef<string> = computed(() => {
  if (!formWrap || !props.formField) return ''
  return formWrap.errorMap.value[props.formField] || ''
})
</script>

<style scoped>
.pwc-form-item {
  position: relative;
}
.pwc-form-item__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pwc-form-item--header .pwc-form-item__body {
  flex-direction: column;
}
.pwc-form-item--header .pwc-form-item__label {
  justify-content: flex-start;
  width: 100%;
  padding: 0;
  margin-bottom: 8px;
}
.pwc-form-item--header .pwc-form-item__content {
  width: 100%;
}
.pwc-form-item__label {
  font-size: 14px;
  color: #333;
  display: flex;
  align-items: center;
  box-sizing: border-box;
}
.pwc-form-item__label__required {
  color: #ff4d4f;
  margin-right: 2px;
}
.pwc-form-item__content {
  flex: 1;
}
.pwc-form-item__footer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 5px;
  font-size: 12px;
}
.pwc-form-item__footer:not(.has-error) {
  display: none;
}
.pwc-form-item__error {
  color: #ff4d4f;
}
.pwc-form-item.is-error .pwc-form-item__content :deep(input),
.pwc-form-item.is-error .pwc-form-item__content :deep(textarea) {
  border-color: #ff4d4f;
}
</style>
