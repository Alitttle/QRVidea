<template>
  <div
    class="pwc-radio is-fill"
    :class="{ 'is-active': isActive }"
    @click="onClick"
  >
    <div class="pwc-radio__round" />
    <div class="pwc-radio__content"><slot>{{ label }}</slot></div>
  </div>
</template>

<script setup lang="ts">
import { inject, computed } from 'vue'

const props = defineProps<{
  radioValue?: string | number
  label?: string
}>()

const group = inject<{
  modelValue: { value: string | number }
  select: (v: string | number) => void
} | null>('pwcRadioGroup', null)

const isActive = computed(() => {
  if (!group) return false
  return group.modelValue.value === props.radioValue
})

function onClick() {
  if (props.radioValue !== undefined && group) {
    group.select(props.radioValue)
  }
}
</script>

<style scoped>
.pwc-radio {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #333;
}
.pwc-radio__round {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid #d9d9d9;
  box-sizing: border-box;
}
.pwc-radio.is-fill .pwc-radio__round {
  border-color: rgba(0, 0, 0, 0.1);
  background-color: #fff;
}
.pwc-radio.is-active .pwc-radio__round {
  border-width: 4px;
  border-color: #1890ff;
  padding: 2px;
}
.pwc-radio__content {
  flex: 1;
}
.pwc-radio__content:empty {
  display: none;
}
</style>
