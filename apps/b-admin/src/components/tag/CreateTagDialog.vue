<template>
  <plv-dialog
    v-model="visible"
    :title="t('user_tags_page.dialog_create_title')"
    width="400px"
    append-to-body
  >
    <div class="create-tag-form">
      <pwc-input
        v-model="tagName"
        :placeholder="t('user_tags_page.placeholder_name')"
        :maxlength="20"
        show-word-limit
      />
    </div>
    <template #footer>
      <div class="dialog-footer-buttons">
        <cuplayer-button type="cancel" class="tag-button" @click="handleCancel">
          {{ t('user_tags_page.btn_cancel') }}
        </cuplayer-button>
        <cuplayer-button
          type="normal"
          :loading="loading"
          class="tag-button"
          @click="handleConfirm"
        >
          {{ t('user_tags_page.btn_confirm') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import { Dialog as PlvDialog, Toast } from '@polyv/polyv-ui/lib-admin';
import { PwcInput } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { createTagApi } from '@/apis/tag';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    value?: boolean;
  }>(),
  {
    value: false
  }
);

const emit = defineEmits(['input', 'success']);

const visible = computed({
  get: () => props.value,
  set: (val) => emit('input', val)
});

const tagName = ref('');
const loading = ref(false);

const resetForm = () => {
  tagName.value = '';
  loading.value = false;
};

const handleCancel = () => {
  visible.value = false;
  resetForm();
};

const handleConfirm = async () => {
  if (!tagName.value.trim()) {
    Toast.warning(t('user_tags_page.toast_name_required'));
    return;
  }

  loading.value = true;
  try {
    await createTagApi({
      name: tagName.value,
      type: 'custom',
      color: '#0F766E',
      description: '',
      sortOrder: 0
    });

    Toast.success(t('user_tags_page.toast_create_ok'));
    emit('success');
    handleCancel();
  } catch (error) {
    Toast.error(t('user_tags_page.toast_create_fail'));
  } finally {
    loading.value = false;
  }
};

// 监听对话框关闭时重置表单
watch(
  () => visible.value,
  (val) => {
    if (!val) {
      resetForm();
    }
  }
);
</script>

<style lang="scss" scoped>
.create-tag-form {
  padding: 20px 0;
}

.dialog-footer-buttons {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}

.tag-button {
  width: 60px;
  height: 32px;
  margin-left: 16px;

  &:first-child {
    margin-left: 0;
  }
}
</style>
