<template>
  <plv-button
    v-if="type === 'new'"
    :disabled="isDisabled"
    :link-btn="linkBtn"
    :size="size"
    :class="[
      'cuplayer-button-new',
      { 'cuplayer-button-with-width': hasWidth },
      { 'cuplayer-button--loading': loading }
    ]"
    @click="handleClick"
  >
    <plv-loading v-if="loading" class="cuplayer-button__loading" />
    <slot></slot>
  </plv-button>
  <plv-button
    v-else-if="type === 'buy'"
    :disabled="isDisabled"
    :link-btn="linkBtn"
    :size="size"
    :class="[
      'cuplayer-button-buy',
      { 'cuplayer-button-with-width': hasWidth },
      { 'cuplayer-button--loading': loading }
    ]"
    @click="handleClick"
  >
    <plv-loading v-if="loading" class="cuplayer-button__loading" />
    <slot></slot>
  </plv-button>
  <plv-button
    v-else-if="type === 'normal'"
    :disabled="isDisabled"
    :link-btn="linkBtn"
    :size="size"
    :class="[
      { 'cuplayer-button-bg': hasBg },
      { 'cuplayer-button-text-color': hasTextColor },
      { 'cuplayer-button-with-width': hasWidth },
      { 'cuplayer-button--loading': loading }
    ]"
    :style="buttonStyles"
    @click="handleClick"
  >
    <plv-loading v-if="loading" class="cuplayer-button__loading" />
    <slot></slot>
  </plv-button>
  <plv-button
    v-else
    :disabled="isDisabled"
    :link-btn="linkBtn"
    :size="size"
    :type="type"
    :class="[
      { 'cuplayer-button-bg': hasBg },
      { 'cuplayer-button-text-color': hasTextColor },
      { 'cuplayer-button-with-width': hasWidth },
      { 'cuplayer-button--loading': loading }
    ]"
    :style="buttonStyles"
    @click="handleClick"
  >
    <plv-loading v-if="loading" class="cuplayer-button__loading" />
    <slot></slot>
  </plv-button>
</template>

<script setup lang="ts">
import {
  Button as PlvButton,
  Loading as PlvLoading
} from '@polyv/polyv-ui/lib-admin';
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    loading?: boolean;
    linkBtn?: boolean;
    size?: 'medium' | 'small';
    type?: 'new' | 'buy' | 'normal' | 'operate' | 'delete' | 'cancel';
    background?: string;
    textColor?: string;
    width?: string;
  }>(),
  {
    disabled: false,
    loading: false,
    linkBtn: false,
    size: 'medium',
    background: '',
    textColor: '',
    width: '',
    type: 'normal'
  }
);

const emit = defineEmits<{
  (e: 'click'): void;
}>();

function handleClick() {
  if (props.loading || props.disabled) {
    return;
  }
  emit('click');
}

const isDisabled = computed(() => props.disabled || props.loading);

const hasBg = computed(() => {
  return props.background;
});

const hasTextColor = computed(() => {
  return props.textColor;
});

const hasWidth = computed(() => {
  return props.width;
});

const buttonStyles = computed(() => {
  const styles: Record<string, string> = {};

  // 仅当传入自定义颜色时才设置 CSS 变量
  if (props.background) {
    styles['--bg-color'] = props.background;
  }

  if (props.textColor) {
    styles['--text-color'] = props.textColor;
  }

  return styles;
});
</script>

<style scoped lang="scss">
.cuplayer-button-with-width {
  width: v-bind(width) !important;
  min-width: v-bind(width) !important;
  &:deep(.plv-button) {
    width: v-bind(width) !important;
    min-width: v-bind(width) !important;
  }
}

.cuplayer-button-bg {
  background: var(--bg-color) !important;
}

.cuplayer-button-text-color {
  color: var(--text-color) !important;
}

// .cuplayer-button-new {
//   background-color: #0F766E !important;
//   color: #FFFFFF;
// }

.cuplayer-button-buy {
  background-color: #C2410C !important;
  color: #FFFFFF;
}

.cuplayer-button--loading {
  cursor: not-allowed;
  opacity: 0.85;
}

.cuplayer-button__loading {
  width: 14px;
  height: 14px;
  margin-right: 6px;
  flex-shrink: 0;
}
</style>
