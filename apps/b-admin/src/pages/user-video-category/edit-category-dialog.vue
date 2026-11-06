<template>
  <plv-dialog
    v-model="visible"
    :title="t('user_video_category.edit_dialog_title')"
    width="640px"
    append-to-body
  >
    <plv-form
      label-position="left"
      label-width="100px"
      class="edit-category-form"
    >
      <plv-form-item :label="t('user_video_category.field_name')" required>
        <plv-input
          v-model="categoryName"
          :placeholder="t('user_video_category.placeholder_name')"
          :maxlength="128"
          :show-length-limit="true"
        />
      </plv-form-item>
      <plv-form-item :label="t('user_video_category.field_cover')">
        <div class="image-upload-wrapper">
          <image-selector
            v-model="coverUrl"
            style="width: 224px; height: 126px"
          />
          <span class="tip">
            {{ t('user_video_category.cover_tip_edit') }}
          </span>
        </div>
      </plv-form-item>
      <plv-form-item :label="t('user_video_category.field_intro')">
        <plv-textarea
          v-model="description"
          :placeholder="t('user_video_category.placeholder_intro_edit')"
          :maxlength="5000"
          :show-length-limit="true"
          :rows="4"
          :width="480"
        />
      </plv-form-item>
    </plv-form>
    <template #footer>
      <div class="edit-category-dialog__footer">
        <cuplayer-button
          type="cancel"
          class="footer-btn"
          :disabled="loading"
          @click="handleCancel"
        >
          {{ t('user_video_category.cancel') }}
        </cuplayer-button>
        <cuplayer-button
          type="normal"
          class="footer-btn"
          :loading="loading"
          :disabled="loading"
          @click="handleConfirm"
        >
          {{ t('user_video_category.confirm') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch, computed } from 'vue';
import {
  Dialog as PlvDialog,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Input as PlvInput,
  Textarea as PlvTextarea,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import ImageSelector from '@/components/image-selector/image-selector.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';

/** 当前表单值；父组件与初始行对比后决定是否传 cover/description */
export type EditCategoryConfirmPayload = {
  categoryName: string;
  coverImageUrl: string;
  description: string;
};

const props = withDefaults(
  defineProps<{
    value: boolean;
    loading?: boolean;
    initialName?: string;
    initialCoverUrl?: string | null;
    initialDescription?: string | null;
  }>(),
  {
    loading: false,
    initialName: '',
    initialCoverUrl: '',
    initialDescription: ''
  }
);

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'confirm', payload: EditCategoryConfirmPayload): void;
}>();

const categoryName = ref('');
const coverUrl = ref('');
const description = ref('');
const { t } = useI18n();

const visible = computed({
  get() {
    return props.value;
  },
  set(val: boolean) {
    emit('input', val);
  }
});

function hydrateFromProps() {
  categoryName.value = (props.initialName ?? '').toString();
  coverUrl.value = (props.initialCoverUrl ?? '').toString();
  description.value = (props.initialDescription ?? '').toString();
}

watch(
  () => props.value,
  (open) => {
    if (open) {
      hydrateFromProps();
    }
  }
);

watch(
  () => [props.initialName, props.initialCoverUrl, props.initialDescription],
  () => {
    if (props.value) {
      hydrateFromProps();
    }
  }
);

function handleCancel() {
  emit('input', false);
}

function handleConfirm() {
  const trimmed = categoryName.value.trim();
  if (!trimmed) {
    Toast.warning(t('user_video_category.toast_input_name'));
    return;
  }
  emit('confirm', {
    categoryName: trimmed,
    coverImageUrl: coverUrl.value.trim(),
    description: description.value.trim()
  });
}
</script>

<style lang="scss" scoped>
.edit-category-form {
  padding: 8px 8px 0;
}

.image-upload-wrapper {
  display: flex;
  flex-direction: column;

  .tip {
    margin-top: 8px;
    color: #64748B;
    font-size: 12px;
    line-height: 1.5;
    max-width: 480px;
  }
}

.edit-category-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 4px 0 0;

  .footer-btn {
    min-width: 88px;
  }
}
</style>
