<template>
  <component
    :is="is"
    :class="buttonCls"
    @click="onClickButton"
  >
    <div
      v-if="$slots['prefix-icon']"
      class="kd-button__prefix-icon"
    >
      <slot name="prefix-icon"></slot>
    </div>
    <slot>{{ text }}</slot>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { buttonProps } from './use-button';
import { emitFunc } from '@/utils/vue-utils/emit-utils';

const props = defineProps(buttonProps());

const emit = defineEmits({
  /** 点击事件，受 disabled 控制 */
  click: emitFunc<Event>(),
});

/**
 * 按钮 className
 */
const buttonCls = computed(() => {
  const classList = ['kd-button'];

  // 类型
  classList.push(`kd-button--type-${props.type}`);
  // 状态
  classList.push(`kd-button--status-${props.status}`);
  // 大小
  classList.push(`kd-button--size-${props.size}`);

  if (props.disabled || !props.vipPeriodEnabled) {
    classList.push('is-diabled');
  }

  if (props.block) {
    classList.push(`is-block`);
  }

  return classList;
});

function onClickButton(event: Event) {
  if (props.disabled) {
    return;
  }
  emit('click', event);
}
</script>

<style lang="scss" scoped>
.kd-button {
  cursor: pointer;
  display: inline-flex;
  justify-content: center;
  flex-wrap: nowrap;
  white-space: nowrap;
  align-items: center;
  outline: none;
  box-sizing: border-box;
  transition: 0.3s;
  position: relative;
  text-decoration: none !important;
  padding: 0 16px;
  height: 40px;
  line-height: 40px;
  border-radius: 20px;
  background: var(--brand-color);
  color: var(--brand-text-color);

  &.is-block {
    display: flex;
    width: 100%;
  }
}

.kd-button__prefix-icon {
  display: flex;
  align-items: center;
  margin-right: 8px;

  .polyv-icon {
    display: flex;
    font-size: 20px;
  }
}
</style>
