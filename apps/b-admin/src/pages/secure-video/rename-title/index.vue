<template>
  <unify-dialog
    :value="value"
    :video="video"
    :title="t('video_more_modal.rename_title')"
    @change="onVisibleChange"
  >
    <!-- 右侧表单和预览 -->
    <div class="right-section">
      <div class="form-group">
        <label class="form-label">
          {{ t('video_more_modal.rename_label_new_title') }}
        </label>
        <plv-input
          v-model="title"
          class="form-input"
          :maxlength="40"
          :show-length-limit="true"
        />
      </div>
      <cuplayer-button class="save-btn" @click="onSave">
        {{ t('video_more_modal.btn_save') }}
      </cuplayer-button>
    </div>
  </unify-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { Input as PlvInput, Toast } from '@polyv/polyv-ui/lib-admin';
import { GetVideoListItem } from '@/types/secure-video';
import UnifyDialog from '@/pages/secure-video/unify-dialog/index.vue';
import { saveVideoBasicSettingsApi } from '@/apis/secure-video';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

// props
interface Props {
  value: boolean;
  video: GetVideoListItem;
}

const props = defineProps<Props>();
const emit = defineEmits(['input', 'save']);

const title = ref(props.video?.title || '');

watch(
  () => props.video,
  (newVal) => {
    title.value = newVal.title || '';
  }
);

function onVisibleChange(val: boolean) {
  emit('input', val);
}
async function onSave() {
  await saveVideoBasicSettingsApi({
    videoPoolId: props.video.video_pool_id,
    title: title.value
  });
  emit('save');
  Toast.success(t('video_more_modal.toast_save_ok'));
}
</script>

<style lang="scss" scoped>
.right-section {
  flex: 2;
  display: flex;
  flex-direction: column;
  gap: 20px;

  .form-group {
    display: flex;
    align-items: center;
    margin-bottom: 16px;

    .form-label {
      width: 80px;
      color: #475569;
      font-size: 15px;
      margin-right: 8px;
      text-align: right;
    }

    .form-input {
      width: 400px;
    }

    .form-textare {
      width: 400px;
    }
  }

  .save-btn {
    width: 120px;
    margin: 0 0 24px 88px;
  }
}
</style>
