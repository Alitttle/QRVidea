<template>
  <plv-dialog
    :visible="value"
    :title="t('material_page.edit_dialog_title')"
    width="500px"
    @visibleChange="$emit('input', $event)"
    @close="handleClose"
  >
    <div class="edit-dialog-content">
      <plv-form
        ref="formRef"
        :model="formData"
        label-width="80px"
        label-position="left"
      >
        <plv-form-item :label="t('material_page.edit_field_title')">
          <plv-input
            v-model="formData.title"
            :placeholder="t('material_page.edit_placeholder_title')"
            :maxlength="200"
            show-word-limit
          />
        </plv-form-item>
        <plv-form-item :label="t('material_page.edit_field_tags')">
          <plv-input
            v-model="formData.tag"
            :placeholder="t('material_page.edit_placeholder_tags')"
            :maxlength="200"
            show-word-limit
          />
        </plv-form-item>
        <plv-form-item :label="t('material_page.edit_field_desc')">
          <plv-input
            v-model="formData.describ"
            type="textarea"
            :placeholder="t('material_page.edit_placeholder_desc')"
            :maxlength="1000"
            show-word-limit
            :rows="4"
          />
        </plv-form-item>
      </plv-form>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button type="cancel" @click="handleClose">
          {{ t('material_page.btn_cancel') }}
        </cuplayer-button>
        <cuplayer-button type="new" :loading="loading" @click="handleSubmit">
          {{ t('material_page.btn_save') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch } from 'vue';
import {
  Dialog as PlvDialog,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Input as PlvInput,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { updateMaterialApi } from '@/apis/material';
import type { MaterialItem } from '@/types/material';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = defineProps<{
  value: boolean;
  material: MaterialItem | null;
}>();

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'success'): void;
}>();

const formRef = ref();
const loading = ref(false);
const formData = ref({
  title: '',
  tag: '',
  describ: ''
});

// 监听素材变化，初始化表单
watch(
  () => props.material,
  (newVal) => {
    if (newVal) {
      formData.value = {
        title: newVal.title || newVal.originalFilename || '',
        tag: newVal.tag || '',
        describ: newVal.describ || ''
      };
    }
  },
  { immediate: true }
);

// 提交
async function handleSubmit() {
  if (!props.material) return;

  try {
    loading.value = true;
    await updateMaterialApi(props.material.materialId, {
      title: formData.value.title || undefined,
      tag: formData.value.tag || undefined,
      describ: formData.value.describ || undefined
    });
    Toast.success(t('material_page.toast_edit_save_ok'));
    emit('success');
    handleClose();
  } catch (error) {
    Toast.error(t('material_page.toast_edit_save_fail'));
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('input', false);
}
</script>

<style lang="scss" scoped>
.edit-dialog-content {
  padding: 16px 0;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
