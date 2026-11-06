<template>
  <button
    type="button"
    class="pwc-button pwc-button--type-primary is-size-default is-square is-business-admin"
    :class="{ 'is-block': block }"
    :disabled="isDisabled"
    @click="onClick"
  >
    <span class="pwc-button__text"><slot>{{ displayText }}</slot></span>
  </button>
</template>

<script setup lang="ts">
import { inject, computed } from 'vue'

const props = withDefaults(
  defineProps<{
    block?: boolean
    disabled?: boolean
    text?: string
  }>(),
  {
    block: false,
    disabled: false,
    text: undefined,
  }
)

const { t } = useAppI18n()
const displayText = computed(() => props.text ?? t('submit'))

const formWrap = inject<{
  isSubmiting: { value: boolean }
  validateCurrentForm: () => Promise<void>
  submitForm: () => Promise<void>
} | null>('pwcFormWrap', null)

const isDisabled = computed(() => {
  return props.disabled || (formWrap?.isSubmiting.value ?? false)
})

async function onClick() {
  if (!formWrap || isDisabled.value) return
  try {
    await formWrap.validateCurrentForm()
  } catch {
    return
  }
  await formWrap.submitForm()
}
</script>

<style scoped>
.pwc-button {
  padding: 8px 16px;
  font-size: 14px;
  border-radius: 6px;
  border: none;
  background: #1890ff;
  color: #fff;
  cursor: pointer;
}
.pwc-button:hover:not(:disabled) {
  background: #40a9ff;
}
.pwc-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.pwc-button.is-block {
  width: 100%;
  display: block;
}
.pwc-button__text {
  display: inline-block;
}
</style>
