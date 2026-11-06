<template>
  <plv-dialog
    :visible="value"
    :title="t('material_page.preview_dialog_title')"
    width="700px"
    @visibleChange="$emit('input', $event)"
    @close="handleClose"
  >
    <div v-if="material" class="preview-dialog-content">
      <!-- 预览区域 -->
      <div class="preview-area">
        <template v-if="material.type === 'image'">
          <img :src="material.fileUrl" alt="" class="preview-image" />
        </template>
        <template v-else-if="material.type === 'video'">
          <video
            ref="videoRef"
            :src="material.fileUrl"
            controls
            class="preview-video"
          ></video>
        </template>
        <template v-else-if="material.type === 'audio'">
          <div class="preview-audio">
            <div class="audio-icon">
              <plv-icon class="plv-admin-icon-audio" />
            </div>
            <audio
              ref="audioRef"
              :src="material.fileUrl"
              controls
              class="audio-player"
            ></audio>
          </div>
        </template>
        <template v-else-if="material.type === 'pdf'">
          <div class="preview-pdf">
            <div class="pdf-icon">
              <plv-icon class="plv-admin-icon-pdf" />
            </div>
            <p>{{ t('material_page.preview_pdf_label') }}</p>
            <cuplayer-button type="new" @click="handleOpenPdf">
              {{ t('material_page.preview_online') }}
            </cuplayer-button>
          </div>
        </template>
      </div>

      <!-- 信息区域 -->
      <div class="info-area">
        <div class="info-item">
          <span class="label">{{ t('material_page.preview_field_name') }}</span>
          <span class="value">
            {{ material.title || material.originalFilename }}
          </span>
        </div>
        <div class="info-item">
          <span class="label">{{ t('material_page.preview_field_id') }}</span>
          <span class="value id-value">
            {{ material.materialId }}
            <cuplayer-button link-btn size="small" @click="handleCopyId">
              {{ t('material_page.copy') }}
            </cuplayer-button>
          </span>
        </div>
        <div class="info-item">
          <span class="label">{{ t('material_page.preview_field_type') }}</span>
          <span class="value">{{ getTypeLabel(material.type) }}</span>
        </div>
        <div class="info-item">
          <span class="label">{{ t('material_page.preview_field_size') }}</span>
          <span class="value">{{ formatFileSize(material.fileSize) }}</span>
        </div>
        <div class="info-item">
          <span class="label">
            {{ t('material_page.preview_field_group') }}
          </span>
          <span class="value">
            {{ material.groupName || t('material_page.preview_default_group') }}
          </span>
        </div>
        <div v-if="material.tag" class="info-item">
          <span class="label">{{ t('material_page.preview_field_tags') }}</span>
          <span class="value">{{ material.tag }}</span>
        </div>
        <div v-if="material.describ" class="info-item">
          <span class="label">{{ t('material_page.preview_field_desc') }}</span>
          <span class="value">{{ material.describ }}</span>
        </div>
        <div class="info-item">
          <span class="label">
            {{ t('material_page.preview_field_created') }}
          </span>
          <span class="value">{{ formatDate(material.ptime) }}</span>
        </div>
        <div v-if="material.lmodify" class="info-item">
          <span class="label">
            {{ t('material_page.preview_field_updated') }}
          </span>
          <span class="value">{{ formatDate(material.lmodify) }}</span>
        </div>
        <div class="info-item">
          <span class="label">{{ t('material_page.preview_field_link') }}</span>
          <span class="value url-value">
            <a :href="material.fileUrl" target="_blank" class="file-url">
              {{ material.fileUrl }}
            </a>
            <cuplayer-button link-btn size="small" @click="handleCopyUrl">
              {{ t('material_page.copy') }}
            </cuplayer-button>
          </span>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button type="cancel" @click="handleClose">
          {{ t('material_page.btn_close') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch } from 'vue';
import {
  Dialog as PlvDialog,
  Icon as PlvIcon,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { copyTextToClipboard } from '@/tools/common';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import type { MaterialItem, MaterialType } from '@/types/material';
import { useI18n } from '@/intl/i18n';

const { t, currentLang } = useI18n();

const videoRef = ref<HTMLVideoElement | null>(null);
const audioRef = ref<HTMLAudioElement | null>(null);

const props = defineProps<{
  value: boolean;
  material: MaterialItem | null;
}>();

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
}>();

// 获取类型标签
function getTypeLabel(type: MaterialType) {
  const keys: Record<MaterialType, string> = {
    video: 'material_page.type_video',
    image: 'material_page.type_image',
    audio: 'material_page.type_audio',
    pdf: 'material_page.preview_type_pdf'
  };
  const key = keys[type];
  return key ? t(key) : type;
}

// 格式化文件大小
function formatFileSize(bytes: number) {
  if (!bytes) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

// 格式化日期
function formatDate(dateString?: string) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString(currentLang.value.replace('_', '-'), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// 复制 ID
function handleCopyId() {
  if (!props.material) return;
  copyTextToClipboard(props.material.materialId).then((ok) => {
    if (ok) {
      Toast.success(t('material_page.toast_id_copied'));
    } else {
      Toast.error(t('material_page.toast_copy_fail'));
    }
  });
}

// 复制 URL
function handleCopyUrl() {
  if (!props.material) return;
  copyTextToClipboard(props.material.fileUrl).then((ok) => {
    if (ok) {
      Toast.success(t('material_page.toast_id_copied'));
    } else {
      Toast.error(t('material_page.toast_copy_fail'));
    }
  });
}

// 打开 PDF
function handleOpenPdf() {
  if (!props.material) return;
  window.open(props.material.fileUrl, '_blank');
}

// 停止音视频播放
function stopMediaPlayback() {
  if (videoRef.value) {
    videoRef.value.pause();
    videoRef.value.currentTime = 0;
  }
  if (audioRef.value) {
    audioRef.value.pause();
    audioRef.value.currentTime = 0;
  }
}

// 监听弹窗关闭，停止播放（兼容程序化关闭）
watch(
  () => props.value,
  (visible) => {
    if (!visible) {
      stopMediaPlayback();
    }
  }
);

// 关闭
function handleClose() {
  stopMediaPlayback();
  emit('input', false);
}
</script>

<style lang="scss" scoped>
.preview-dialog-content {
  display: flex;
  gap: 24px;
}

.preview-area {
  width: 300px;
  flex-shrink: 0;

  .preview-image {
    width: 100%;
    max-height: 400px;
    object-fit: contain;
    border-radius: 4px;
    background: #F8FAFC;
  }

  .preview-video {
    width: 100%;
    max-height: 400px;
    border-radius: 4px;
    background: #172554;
  }

  .preview-audio {
    padding: 40px 20px;
    background: #F8FAFC;
    border-radius: 4px;
    text-align: center;

    .audio-icon {
      margin-bottom: 16px;

      :deep(.plv-icon) {
        font-size: 48px;
        color: #0F766E;
      }
    }

    .audio-player {
      width: 100%;
    }
  }

  .preview-pdf {
    padding: 40px 20px;
    background: #F8FAFC;
    border-radius: 4px;
    text-align: center;

    .pdf-icon {
      margin-bottom: 16px;

      :deep(.plv-icon) {
        font-size: 48px;
        color: #DC2626;
      }
    }

    p {
      margin: 0 0 16px;
      font-size: 14px;
      color: #475569;
    }
  }
}

.info-area {
  flex: 1;
  overflow: hidden;

  .info-item {
    display: flex;
    margin-bottom: 12px;
    font-size: 14px;
    line-height: 1.5;

    &:last-child {
      margin-bottom: 0;
    }

    .label {
      width: 80px;
      color: #64748B;
      flex-shrink: 0;
    }

    .value {
      flex: 1;
      color: #172554;
      word-break: break-all;

      &.id-value,
      &.url-value {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }

      .file-url {
        color: #0F766E;
        text-decoration: none;
        flex: 1;
        word-break: break-all;

        &:hover {
          text-decoration: underline;
        }
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
