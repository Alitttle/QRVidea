<template>
  <div class="appbox">
    <div class="appv">
      <iframe
        v-if="playerSrc"
        ref="playerFrameRef"
        class="video-preview-player-slot"
        :src="playerSrc"
        allow="autoplay; fullscreen; encrypted-media"
        allowfullscreen
        :title="t('video_preview_placeholder.default_title')"
      />
      <div v-else-if="ownerPreview" class="owner-playback">
        <video
          v-if="ownerSrc"
          :src="ownerSrc"
          :poster="ownerCover || undefined"
          :aria-label="t('video_preview_dialog.title')"
          controls
          playsinline
          preload="metadata"
          @error="ownerSrc = ''"
        />
        <p v-else-if="ownerLoading" role="status">
          {{ t('video_preview_dialog.loading_preview') }}
        </p>
        <template v-else>
          <img v-if="ownerCover" :src="ownerCover" alt="" />
          <p role="status">
            {{ t('video_preview_dialog.preview_unavailable') }}
          </p>
          <cuplayer-button @click="ownerRetry++">
            {{ t('video_preview_dialog.retry_preview') }}
          </cuplayer-button>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { getVideoListApi } from '@/apis/secure-video';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { getVideoCover, getViewLink } from '@/tools/common';
import type { GetVideoListItem } from '@/types/secure-video';
import { useI18n } from '@/intl/i18n';
import {
  canShareVideo,
  getOwnerPreviewMp4
} from '../utils/video-preview-access';

const { t } = useI18n();

const props = defineProps({
  videoId: {
    type: String,
    required: true
  },
  ownerPreview: Boolean
});

const playerFrameRef = ref<HTMLIFrameElement | null>(null);
const ownedVideo = ref<GetVideoListItem>();
const ownerSrc = ref('');
const ownerLoading = ref(false);
const ownerRetry = ref(0);
const ownerCover = computed(() => getVideoCover(ownedVideo.value));
const playerSrc = computed(() =>
  props.videoId &&
  (!props.ownerPreview || canShareVideo(ownedVideo.value?.status))
    ? getViewLink(props.videoId)
    : ''
);

watch(
  [() => (props.ownerPreview ? props.videoId : ''), ownerRetry],
  async ([id], _previous, onCleanup) => {
    ownedVideo.value = undefined;
    ownerSrc.value = '';
    ownerLoading.value = Boolean(id);
    if (!id) return;

    let active = true;
    onCleanup(() => {
      active = false;
    });
    try {
      const { list } = await getVideoListApi(
        { page: 1, size: 25, keyword: id },
        { suppressErrorToast: true }
      );
      if (active) {
        ownedVideo.value = list.find((video) => video.video_pool_id === id);
        ownerSrc.value = getOwnerPreviewMp4(list, id);
      }
    } catch {
      // The edit preview can retry without redirecting to a public address.
    } finally {
      if (active) ownerLoading.value = false;
    }
  },
  { immediate: true }
);

const destroyPlayer = () => {
  if (playerFrameRef.value) {
    playerFrameRef.value.src = 'about:blank';
  }
};

defineExpose({
  destroyPlayer
});
</script>

<style scoped lang="scss">
/* 外壳圆角 + overflow，兜底裁掉 iframe 直角穿出机身 */
.appbox {
  width: 100%;
  height: 100%;
  background: #f1f5f9 url('@/assets/images/preview-phone-bg.png') center/cover
    no-repeat;
  position: relative;
}

.appv {
  position: absolute;
  top: 62px;
  left: 12px;
  width: calc(100% - 24px);
  bottom: 20px;
  background: #ffffff;
  overflow: hidden;
}

.appv :deep(.video-preview-player-slot) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}

.owner-playback {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 12px;
  color: #526e69;
  text-align: center;
}

.owner-playback video,
.owner-playback img {
  width: 100%;
  max-height: 100%;
  object-fit: contain;
}
</style>
