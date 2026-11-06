<template>
  <div class="pwc-form-wrap">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide, ref, unref, type Ref } from 'vue'
import type { ValidatorRules, FormSubmitAction } from './types'

const { t } = useAppI18n()

const props = withDefaults(
  defineProps<{
    formData: Record<string, unknown>
    formRules?: ValidatorRules
    submitAction?: FormSubmitAction
  }>(),
  {
    formRules: () => ({}),
    submitAction: undefined,
  }
)

const isSubmiting = ref(false)
const errorMap: Ref<Record<string, string>> = ref({})

function setError(field: string, message: string) {
  errorMap.value[field] = message
}
function clearErrors() {
  errorMap.value = {}
}

function validateCurrentForm(): Promise<void> {
  clearErrors()
  const rules = props.formRules || {}
  const data = props.formData || {}
  for (const [field, ruleList] of Object.entries(rules)) {
    if (!Array.isArray(ruleList)) continue
    const requiredRule = ruleList.find((r) => r.required)
    if (!requiredRule) continue
    const value = data[field]
    const isEmpty =
      value === undefined ||
      value === null ||
      (typeof value === 'string' && !value.trim()) ||
      (Array.isArray(value) && value.length === 0)
    if (isEmpty) {
      const labelForMessage =
        typeof requiredRule.label === 'string' && requiredRule.label.trim()
          ? requiredRule.label
          : field
      const resolvedMessage = requiredRule.message || t('fillField', { label: labelForMessage })
      setError(field, resolvedMessage)
      return Promise.reject(new Error(resolvedMessage))
    }
  }
  return Promise.resolve()
}

async function submitForm() {
  try {
    await validateCurrentForm()
  } catch {
    return
  }
  const fn = unref(props.submitAction)
  if (typeof fn === 'function') {
    isSubmiting.value = true
    try {
      await fn({ ...(props.formData || {}) })
    } finally {
      isSubmiting.value = false
    }
  }
}

provide('pwcFormWrap', {
  formData: () => props.formData,
  formRules: () => props.formRules,
  errorMap,
  setError,
  clearErrors,
  validateCurrentForm,
  submitForm,
  isSubmiting,
})

defineExpose({
  validateCurrentForm,
  submitForm,
  isSubmiting,
})
</script>

<style scoped>
.pwc-form-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
