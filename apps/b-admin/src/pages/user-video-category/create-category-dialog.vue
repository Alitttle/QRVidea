<template>
  <plv-dialog
    v-model="visible"
    :title="t('user_video_category.create_dialog_title')"
    width="640px"
    append-to-body
  >
    <plv-form
      label-position="left"
      label-width="100px"
      class="create-category-form"
    >
      <plv-form-item :label="t('user_video_category.field_name')" required>
        <plv-input
          v-model="categoryName"
          :placeholder="t('user_video_category.placeholder_name')"
          :maxlength="100"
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
            {{ t('user_video_category.cover_tip_create') }}
          </span>
        </div>
      </plv-form-item>
      <plv-form-item :label="t('user_video_category.field_intro')">
        <plv-textarea
          v-model="description"
          :placeholder="t('user_video_category.placeholder_intro_create')"
          :maxlength="5000"
          :show-length-limit="true"
          :rows="4"
          :width="480"
        />
      </plv-form-item>
    </plv-form>
    <template #footer>
      <div class="create-category-dialog__footer">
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

export type CreateCategoryConfirmPayload = {
  categoryName: string;
  coverImageUrl?: string;
  description?: string;
};

const props = withDefaults(
  defineProps<{
    value: boolean;
    loading?: boolean;
  }>(),
  {
    loading: false
  }
);

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'confirm', payload: CreateCategoryConfirmPayload): void;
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

function resetForm() {
  categoryName.value = '';
  coverUrl.value = '';
  description.value = '';
}

watch(
  () => props.value,
  (open) => {
    if (open) {
      resetForm();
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
  const cover = coverUrl.value.trim();
  const desc = description.value.trim();
  const payload: CreateCategoryConfirmPayload = { categoryName: trimmed };
  if (cover) {
    payload.coverImageUrl = cover;
  }
  if (desc) {
    payload.description = desc;
  }
  emit('confirm', payload);
}
</script>

<style lang="scss" scoped>
.create-category-form {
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

.create-category-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 4px 0 0;

  .footer-btn {
    min-width: 88px;
  }
}
</style>
