<template>
  <unify-dialog
    :value="value"
    :video="video"
    :title="t('video_more_modal.replace_title')"
    @change="onVisibleChange"
  >
    <!-- 右侧说明和上传 -->
    <div v-if="video" class="replace-right">
      <div class="tips-title">
        {{ t('video_more_modal.replace_tips_title') }}
      </div>
      <ul class="tips-list">
        <li>
          {{ t('video_more_modal.replace_li1_before') }}
          <span class="orange">
            {{ t('video_more_modal.replace_li1_highlight') }}
          </span>
          {{ t('video_more_modal.replace_li1_after') }}
        </li>
        <li>
          {{ t('video_more_modal.replace_li2_before') }}
          <span class="orange">
            {{ t('video_more_modal.replace_li2_highlight') }}
          </span>
          {{ t('video_more_modal.replace_li2_after') }}
        </li>
        <li>
          {{ t('video_more_modal.replace_li3_before') }}
          <span class="orange">
            {{ t('video_more_modal.replace_li3_highlight') }}
          </span>
          {{ t('video_more_modal.replace_li3_after') }}
        </li>
        <li>
          {{ t('video_more_modal.replace_li4') }}
        </li>
        <li>
          {{ t('video_more_modal.replace_li5') }}
        </li>
        <li>{{ t('video_more_modal.replace_li6') }}</li>
      </ul>
      <div v-if="uploadFiles.length > 0" class="progress-info">
        <cuplayer-progress :percentage="totalProgress" :status="uploadStatus" :show-text="true" />
      </div>
      <div class="upload-btn-row">
        <cuplayer-upload-video
          ref="uploadRef"
          type="replace"
          :cata-id="video.cataid"
          :need-click="true"
          :pre-validate="preValidate"
          :vid="video.video_pool_id"
          category-name=""
        >
          <cuplayer-button type="operate">
            {{ t('video_more_modal.replace_upload_btn') }}
          </cuplayer-button>
        </cuplayer-upload-video>
      </div>
    </div>
  </unify-dialog>
</template>

<script setup lang="ts">
import { Toast } from '@polyv/polyv-ui/lib-admin';
import CuplayerUploadVideo from '@/components/upload-video/index.vue';
import { checkChangeVideoApi } from '@/apis/secure-video';
import { computed, ref, watch } from 'vue';
import CuplayerProgress from '@/components/base-components/cuplayer-progress.vue';
import UnifyDialog from '@/pages/secure-video/unify-dialog/index.vue';
import { GetVideoListItem } from '@/types/secure-video';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = defineProps<{
  value: boolean;
  video: GetVideoListItem;
}>();
const emit = defineEmits(['input']);

const uploadRef = ref();
const uploadFiles = computed(() => uploadRef.value?.uploadFiles ?? []);
const totalProgress = computed(() => uploadRef.value?.totalProgress ?? 0);
const uploadStatus = computed(() => uploadRef.value?.uploadStatus ?? 'ready');

function onVisibleChange(val: boolean) {
  emit('input', val);
}

async function preValidate() {
  const result = await checkChangeVideoApi(props.video.video_pool_id);
  if (result && !result.success) {
    return {
      canUpload: false,
      message: result.message
    };
  }
  return {
    canUpload: true,
    message: ''
  };
}

watch(
  () => totalProgress.value,
  (newVal) => {
    if (newVal >= 100) {
      Toast.success(t('video_more_modal.replace_toast_ok'));
      emit('input', false);
      uploadRef.value?.resetData();
    }
  }
);
</script>

<style scoped lang="scss">
.replace-right {
  flex: 1;
  padding-left: 32px;

  .tips-title {
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 12px;
  }

  .tips-list {
    font-size: 13px;
    color: #475569;
    margin-bottom: 24px;

    .orange {
      color: #C2410C;
      font-weight: 600;
    }

    li {
      margin-bottom: 4px;
      line-height: 1.7;
    }
  }

  .upload-btn-row {
    margin-top: 16px;
  }
}
</style>
