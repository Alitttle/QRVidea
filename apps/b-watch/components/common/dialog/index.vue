<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    class="kd-dialog"
    :align-center="alignCenter"
    :width="width"
    :show-close="false"
    :destroy-on-close="destroyOnClose"
    append-to-body
    @close="onClose"
    @closed="emit('closed')"
  >
    <template #header>
      <kv-icon-arrow-left
        v-if="showBack"
        class="kd-dialog__header__back"
        @click="onClickback"
      />

      <div class="kd-dialog__header__text">
        <slot name="title">{{ title }}</slot>
      </div>

      <kv-icon-close
        class="kd-dialog__header__close"
        @click="onClose"
      />
    </template>

    <slot></slot>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElDialog } from 'element-plus';
// 随 dialog 一起按需加载 element-plus 设计变量，不再依赖全局 base.css
import 'element-plus/theme-chalk/base.css';
import 'element-plus/theme-chalk/el-dialog.css';
import { dialogProps, dialogEmits } from './use-dialog';
import { KvIconClose, KvIconArrowLeft } from '@/components/component-icons/map';

defineProps(dialogProps());

const emit = defineEmits(dialogEmits());

function onClose() {
  emit('update:modelValue', false);
}

function onClickback() {
  emit('click-back');
}
</script>

<style lang="scss">
@import url('./cover-element-plus.scss');

.kd-dialog__header__text {
  font-size: 20px;
  font-weight: bold;
  line-height: 24px;
}

.kd-dialog__header__back {
  font-size: 24px;
  display: flex;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  left: 40px;
  cursor: pointer;
}

.kd-dialog__header__close {
  font-size: 24px;
  display: flex;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  right: 40px;
  cursor: pointer;
}
</style>
