<template>
  <div class="upload-video-component">
    <!-- 有插槽, 优先使用插槽 -->
    <template v-if="$slots.default">
      <div
        v-if="needClick || needDragenter"
        @click="handleClick"
        @dragenter.prevent="handleDragEnter"
        @dragover.prevent="handleDragOver"
        @dragleave.prevent="handleDragLeave"
        @drop.prevent="handleDrop"
      >
        <slot />
      </div>
      <slot v-else />
    </template>
    <!-- 没有插槽，使用默认样式 -->
    <template v-else>
      <div
        v-if="needClick || needDragenter"
        class="upload-action"
        :class="{ 'upload-action-hightlight': uploadHighlight }"
        @click="handleClick"
        @dragenter.prevent="handleDragEnter"
        @dragover.prevent="handleDragOver"
        @dragleave.prevent="handleDragLeave"
        @drop.prevent="handleDrop"
      >
        <div class="upload-icon"></div>
        <div class="upload-text">
          {{ t('video_upload.drag_hint') }}
          <span class="upload-text-highlight">
            {{ t('video_upload.select_file') }}
          </span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useUploadVideo } from './use-upload-video';
import { ref } from 'vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = defineProps<{
  // 替换视频时，需要传入vid
  cataId: string;
  categoryName: string;
  type: 'upload' | 'replace';
  canUploadMore?: boolean;
  needClick?: boolean;
  needDragenter?: boolean;
  vid?: string;
  preValidate?: () => Promise<{
    canUpload: boolean;
    message: string;
  }>;
  luping?: boolean;
  videoWatermark?: boolean;
  /** 上传页当前防录屏意图，入队时写入 extra.antiRecord */
  antiRecordExt?: Record<string, unknown> | null;
}>();

// 默认值
const needClick = props.needClick ?? true;
const needDragenter = props.needDragenter ?? true;
const canUploadMore = props.canUploadMore ?? true;

const uploadHighlight = ref(false);

const {
  uploadFiles,
  totalProgress,
  uploadStatus,
  pause,
  resume,
  cancel,
  pauseAll,
  cancelAll,
  startHeartbeat,
  stopHeartbeat,
  triggerFileInput,
  onDropFiles
} = useUploadVideo({
  preValidate: props.preValidate,
  canUploadMore
});

/**
 * 交互相关
 */
function handleClick() {
  if (needClick) {
    triggerFileInput({
      cataId: props.cataId,
      categoryName: props.categoryName,
      vid: props.vid,
      luping: props.luping,
      videoWatermark: props.videoWatermark,
      antiRecordExt: props.antiRecordExt
    });
  }
}
function handleDragEnter() {
  if (needDragenter) {
    uploadHighlight.value = true;
  }
}
function handleDragOver() {
  if (needDragenter) {
    uploadHighlight.value = true;
  }
}
function handleDragLeave() {
  if (needDragenter) {
    uploadHighlight.value = false;
  }
}
function handleDrop(event: DragEvent) {
  if (needDragenter) {
    onDropFiles({
      cataId: props.cataId,
      categoryName: props.categoryName,
      files: event.dataTransfer?.files ?? null,
      vid: props.vid,
      luping: props.luping,
      videoWatermark: props.videoWatermark,
      antiRecordExt: props.antiRecordExt
    });
  }
}

function resetData() {
  uploadFiles.value = [];
}

defineExpose({
  uploadFiles,
  totalProgress,
  uploadStatus,
  triggerFileInput,
  onDropFiles,
  pause,
  resume,
  cancel,
  pauseAll,
  cancelAll,
  startHeartbeat,
  stopHeartbeat,
  resetData
});
</script>

<style scoped lang="scss">
.upload-video-component {
  .upload-action {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 1px dashed #94A3B8;
    border-radius: 4px;
    padding: 24px;
    cursor: pointer;
    text-align: center;
    background-color: #FFFFFF;
    min-height: 185px;

    &:hover {
      border-color: #0F766E;
    }

    &.upload-action-hightlight {
      border-color: #0F766E;
    }

    .upload-icon {
      width: 58px;
      height: 58px;
      background-image: url("data:image/svg+xml,%3Csvg width='58' height='58' viewBox='0 0 20 20' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M9.29289 0.292893C9.68342 -0.0976311 10.3166 -0.0976311 10.7071 0.292893C10.7071 0.292893 15.7071 5.29289 15.7071 5.29289C16.0976 5.68342 16.0976 6.31658 15.7071 6.70711C15.3166 7.09763 14.6834 7.09763 14.2929 6.70711C14.2929 6.70711 11 3.41421 11 3.41421C11 3.41421 11 13 11 13C11 13.5523 10.5523 14 10 14C9.44771 14 9 13.5523 9 13C9 13 9 3.41421 9 3.41421C9 3.41421 5.70711 6.70711 5.70711 6.70711C5.31658 7.09763 4.68342 7.09763 4.29289 6.70711C3.90237 6.31658 3.90237 5.68342 4.29289 5.29289C4.29289 5.29289 9.29289 0.292893 9.29289 0.292893C9.29289 0.292893 9.29289 0.292893 9.29289 0.292893ZM1 12C1.55228 12 2 12.4477 2 13C2 13 2 17 2 17C2 17.2652 2.10536 17.5196 2.29289 17.7071C2.48043 17.8946 2.73478 18 3 18C3 18 17 18 17 18C17.2652 18 17.5196 17.8946 17.7071 17.7071C17.8946 17.5196 18 17.2652 18 17C18 17 18 13 18 13C18 12.4477 18.4477 12 19 12C19.5523 12 20 12.4477 20 13C20 13 20 17 20 17C20 17.7957 19.6839 18.5587 19.1213 19.1213C18.5587 19.6839 17.7957 20 17 20C17 20 3 20 3 20C2.20435 20 1.44129 19.6839 0.87868 19.1213C0.31607 18.5587 0 17.7957 0 17C0 17 0 13 0 13C0 12.4477 0.447715 12 1 12C1 12 1 12 1 12Z' fill='%230256FF'/%3E%3C/svg%3E");
      background-size: contain;
      background-repeat: no-repeat;
      background-position: center;
      margin-bottom: 10px;
    }

    .upload-text {
      font-size: 14px;
      color: #475569;
    }

    .upload-text-highlight {
      color: #0F766E;
    }
  }
}
</style>
