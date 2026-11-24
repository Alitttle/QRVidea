<template>
  <plv-dialog
    v-model="visible"
    width="1100px"
    class="video-preview-dialog"
    :title="t('video_preview_dialog.title')"
    @close="handleClose"
  >
    <div class="preview-container" :class="{ 'owner-preview': ownerPreview }">
      <!-- 左侧手机预览 -->
      <div class="phone-preview">
        <template v-if="privatePreview">
          <video
            v-if="visible && ownerSrc"
            class="owner-preview__player"
            :src="ownerSrc"
            :aria-label="t('video_preview_dialog.title')"
            controls
            playsinline
            preload="metadata"
            @error="ownerSrc = ''"
          />
          <p v-else-if="ownerLoading" role="status">
            {{ t('video_preview_dialog.loading_preview') }}
          </p>
          <div v-else class="owner-preview__notice">
            <p role="status">{{ t('video_preview_dialog.preview_unavailable') }}</p>
            <cuplayer-button v-if="canLoadOwnerPreview" @click="ownerRetry++">
              {{ t('video_preview_dialog.retry_preview') }}
            </cuplayer-button>
          </div>
        </template>
        <video-preview-placeholder
          v-else-if="visible"
          :video-id="videoId"
        />
      </div>

      <!-- 右侧二维码和操作 -->
      <div class="qr-section">
        <div v-if="!ownerPreview" class="qr-code-container">
          <div class="qr-code">
            <div ref="qrCodeRef"></div>
          </div>
        </div>
        <p v-else-if="privatePreview" class="owner-preview__notice" role="status">
          {{ t('video_preview_dialog.share_after_publish') }}
        </p>

        <div class="action-buttons">
          <cuplayer-button v-if="!ownerPreview" @click="handleDownloadQR">
            {{ t('video_preview_dialog.btn_download_qr') }}
          </cuplayer-button>
          <cuplayer-button v-else-if="!privatePreview" @click="handleShare">
            {{ t('video_list.gen_qr') }}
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
import { getVideoListApi } from '@/apis/secure-video';
import {
  canPreviewBeforePublish,
  canShareVideo,
  getOwnerPreviewMp4
} from '../utils/video-preview-access';

const { t } = useI18n();

interface Props {
  value: boolean;
  video?: GetVideoListItem;
  ownerPreview?: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits(['input', 'edit', 'share']);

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

const privatePreview = computed(
  () => props.ownerPreview && !canShareVideo(props.video?.status)
);
const canLoadOwnerPreview = computed(
  () => privatePreview.value && canPreviewBeforePublish(props.video?.status)
);
const ownerSrc = ref('');
const ownerLoading = ref(false);
const ownerRetry = ref(0);

watch(
  [() => visible.value && canLoadOwnerPreview.value, videoId, ownerRetry],
  async ([allowed, vid], _previous, onCleanup) => {
    ownerSrc.value = '';
    ownerLoading.value = false;
    if (!allowed || !vid) return;

    let active = true;
    onCleanup(() => {
      active = false;
    });
    ownerLoading.value = true;
    try {
      const { list } = await getVideoListApi({ page: 1, size: 25, keyword: vid });
      if (active) ownerSrc.value = getOwnerPreviewMp4(list, vid);
    } catch {
      // The empty state offers a retry with a fresh media grant.
    } finally {
      if (active) ownerLoading.value = false;
    }
  },
  { immediate: true }
);

function handleShare() {
  if (props.video && canShareVideo(props.video.status)) {
    handleClose();
    emit('share', props.video);
  }
}

// 预览链接（二维码带 entry=qrcode 便于扫码统计）
const videoUrl = computed(() => {
  if (!props.video || props.ownerPreview) return '';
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
  if (!qrCode || props.ownerPreview) {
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

.owner-preview {
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 16px;

  .phone-preview {
    max-width: 100%;
  }
}

.owner-preview__player {
  display: block;
  width: min(100%, 560px);
  max-height: 65vh;
  border-radius: 12px;
  background: #0f172a;
}

.owner-preview__notice {
  padding: 12px;
  text-align: center;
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
