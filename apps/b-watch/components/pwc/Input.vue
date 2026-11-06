<template>
  <div
    class="pwc-form-base pwc-input"
    :class="[
      size ? `is-size-${size}` : 'is-size-medium',
      'is-business-admin',
      'is-effect-outline',
      { 'is-textarea': useTextarea },
    ]"
  >
    <div class="pwc-form-base__prefix" />
    <div class="pwc-form-base__content">
      <input
        v-if="!useTextarea"
        :type="type"
        :value="displayValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        @input="onInput"
      >
      <textarea
        v-else
        :value="displayValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :rows="rows"
        @input="onInput"
      />
    </div>
    <div class="pwc-form-base__suffix" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string | string[]
    type?: string
    placeholder?: string
    disabled?: boolean
    readonly?: boolean
    size?: 'large' | 'medium' | 'small'
    useTextarea?: boolean
    rows?: number
  }>(),
  {
    modelValue: '',
    type: 'text',
    size: 'medium',
    useTextarea: false,
    rows: 3,
  }
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const displayValue = computed(() =>
  typeof props.modelValue === 'string' ? props.modelValue : Array.isArray(props.modelValue) ? props.modelValue[0] ?? '' : ''
)

function onInput(e: Event) {
  const target = e.target as HTMLInputElement | HTMLTextAreaElement
  emit('update:modelValue', target.value)
}
</script>

<style scoped>
.pwc-form-base.pwc-input {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  background: #fff;
  transition: border-color 0.2s;
}
.pwc-form-base.pwc-input:focus-within {
  border-color: #1890ff;
  outline: none;
}
.pwc-form-base__prefix,
.pwc-form-base__suffix {
  flex-shrink: 0;
}
.pwc-form-base__prefix:empty,
.pwc-form-base__suffix:empty {
  display: none;
}
.pwc-form-base__content {
  flex: 1;
  overflow: hidden;
  min-width: 0;
}
.pwc-form-base__content input,
.pwc-form-base__content textarea {
  display: block;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: none;
  font-size: 14px;
  color: #333;
  box-sizing: border-box;
}
.pwc-form-base__content input::placeholder,
.pwc-form-base__content textarea::placeholder {
  color: #999;
}
.pwc-form-base__content input:focus,
.pwc-form-base__content textarea:focus {
  outline: none;
}
.pwc-input.is-size-small .pwc-form-base__content input,
.pwc-input.is-size-small .pwc-form-base__content textarea {
  padding: 6px 10px;
  font-size: 12px;
}
.pwc-input.is-size-small .pwc-form-base__content input {
  height: 32px;
}
.pwc-input.is-size-medium .pwc-form-base__content input,
.pwc-input.is-size-medium .pwc-form-base__content textarea {
  font-size: 14px;
}
.pwc-input.is-size-medium .pwc-form-base__content input {
  height: 44px;
}
.pwc-input.is-size-large .pwc-form-base__content input,
.pwc-input.is-size-large .pwc-form-base__content textarea {
  padding: 10px 12px;
  font-size: 16px;
}
.pwc-input.is-size-large .pwc-form-base__content input {
  height: 52px;
}
.pwc-input.is-textarea {
  align-items: stretch;
}
.pwc-input.is-textarea .pwc-form-base__content textarea {
  padding: 8px 12px;
  resize: vertical;
  min-height: 60px;
}
.pwc-form-base.pwc-input:has(input:disabled),
.pwc-form-base.pwc-input:has(textarea:disabled) {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
