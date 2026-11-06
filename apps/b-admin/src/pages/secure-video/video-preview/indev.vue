<template>
  <plv-dialog
    v-model="visible"
    width="1100px"
    class="video-preview-dialog"
    :title="t('video_preview_dialog.title')"
    @close="handleClose"
  >
    <div class="preview-container">
      <!-- 左侧手机预览 -->
      <div class="phone-preview">
        <video-preview-placeholder
          v-if="visible"
          ref="previewPlaceholderRef"
          :video-id="videoId"
        />
      </div>

      <!-- 右侧二维码和操作 -->
      <div class="qr-section">
        <div class="qr-code-container">
          <div class="qr-code">
            <div ref="qrCodeRef"></div>
          </div>
        </div>

        <div class="action-buttons">
          <cuplayer-button @click="handleDownloadQR">
            {{ t('video_preview_dialog.btn_download_qr') }}
          </cuplayer-button>
          <cuplayer-button @click="handleEditContent">
            {{ t('video_preview_dialog.btn_edit') }}
          </cuplayer-button>
          <cuplayer-button @click="handleClose">
            {{ t('video_preview_dialog.btn_close') }}
          </cuplayer-button>
        </div>
      </div>
    </div>
  </plv-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { Dialog as PlvDialog } from '@polyv/polyv-ui/lib-admin';
import { getViewLink } from '@/tools/common';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import QRCodeStyling from 'qr-code-styling';
import type { GetVideoListItem } from '@/types/secure-video';
import { defaultQRStyles } from '../qr-code/constant';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import VideoPreviewPlaceholder from '../components/video-preview-placeholder.vue';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

interface Props {
  value: boolean;
  video?: GetVideoListItem;
}

const props = defineProps<Props>();
const emit = defineEmits(['input', 'edit']);

const visible = computed({
  get: () => props.value,
  set: (value) => {
    emit('input', value);
  }
});

// 关闭弹窗
const handleClose = () => {
  visible.value = false;
};

// 视频ID
const videoId = computed(() => {
  return props.video?.video_pool_id || '';
});

// 预览链接（二维码带 entry=qrcode 便于扫码统计）
const videoUrl = computed(() => {
  if (!props.video) return '';
  return appendQrcodeEntryParam(getViewLink(props.video.video_pool_id));
});

// 二维码渲染
const qrCodeRef = ref<HTMLDivElement | null>(null);
let qrCode: QRCodeStyling | null = null;

const renderQRCode = async () => {
  if (!qrCodeRef.value || !videoUrl.value) {
    return;
  }

  const qrCodeOptions = {
    ...defaultQRStyles[0].getOptions(),
    width: 200,
    height: 200,
    margin: 10,
    data: videoUrl.value
  };

  if (!qrCode) {
    qrCode = new QRCodeStyling(qrCodeOptions);
    qrCode.append(qrCodeRef.value);
  } else {
    qrCode.update(qrCodeOptions);
  }
};

// 下载二维码
const handleDownloadQR = async () => {
  if (!qrCode) {
    return;
  }
  const dataUrl = (await qrCode.getRawData('png')) as Blob;
  const url = URL.createObjectURL(dataUrl);
  const a = document.createElement('a');
  a.href = url;
  a.download = `video-qr-${videoId.value}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// 编辑内容
const handleEditContent = () => {
  if (props.video) {
    emit('edit', props.video);
    handleClose();
  }
};

// 监听弹窗关闭，清理状态
watch(visible, async (newVal) => {
  if (newVal) {
    await nextTick();
    renderQRCode();
  }
});

watch(videoUrl, async () => {
  await nextTick();
  renderQRCode();
});
</script>

<style scoped lang="scss">
.video-preview-dialog {
  :deep(.plv-dialog__body) {
    padding: 0;
  }
}

.preview-container {
  display: flex;
  background: #FFFFFF;
  justify-content: center;
}

.iframe-preview {
  width: 360px;
  height: 640px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #F8FAFC;
  padding: 12px;
  border-radius: 20px;
}

.preview-iframe {
  width: 100%;
  height: 100%;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  background: #FFFFFF;
}

.qr-section {
  width: 300px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: start;
  background: #FFFFFF;
}

.qr-code-container {
  margin-bottom: 20px;
}

.qr-code {
  width: 200px;
  height: 200px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #FFFFFF;

  img {
    width: 180px;
    height: 180px;
    object-fit: contain;
  }
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 200px;
}
</style>
