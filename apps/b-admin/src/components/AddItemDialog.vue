<template>
  <plv-dialog v-model="visible" :title="title" :width="width">
    <div class="add-item-form">
      <plv-input
        v-model="inputValue"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :show-length-limit="showLengthLimit"
        @keyup.enter="handleConfirm"
      ></plv-input>
      <cuplayer-button
        class="add-item-btn"
        type="new"
        :loading="loading"
        :disabled="loading"
        @click="handleConfirm"
      >
        {{ confirmText }}
      </cuplayer-button>
    </div>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch, computed } from 'vue';
import {
  Dialog as PlvDialog,
  Input as PlvInput
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';

interface Props {
  value: boolean;
  title?: string;
  width?: string;
  placeholder?: string;
  confirmText?: string;
  maxlength?: number;
  initialValue?: string;
  loading?: boolean;
  showLengthLimit?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '新增',
  width: '600px',
  placeholder: '请输入名称',
  confirmText: '新增',
  maxlength: 30,
  initialValue: '',
  loading: false,
  showLengthLimit: false
});

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'confirm', value: string): void;
  (e: 'cancel'): void;
}>();

const inputValue = ref(props.initialValue);

const visible = computed({
  get() {
    return props.value;
  },
  set(val) {
    emit('input', val);
  }
});

watch(
  () => props.value,
  (newVal) => {
    if (newVal) {
      inputValue.value = props.initialValue;
    }
  }
);

watch(
  () => props.initialValue,
  (newVal) => {
    inputValue.value = newVal;
  }
);

function handleConfirm() {
  if (!inputValue.value.trim()) {
    return;
  }
  emit('confirm', inputValue.value.trim());
  emit('input', false);
}
</script>

<style lang="scss" scoped>
.add-item-form {
  padding: 20px;

  :deep(.plv-input) {
    width: 100%;
    margin-bottom: 16px;
  }

  .add-item-btn {
    display: block;
    margin-left: auto;
  }
}
</style>
