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
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { getViewLink } from '@/tools/common';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

const props = defineProps({
  videoId: {
    type: String,
    required: true
  }
});

const playerFrameRef = ref<HTMLIFrameElement | null>(null);
const playerSrc = computed(() =>
  props.videoId ? getViewLink(props.videoId) : ''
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
  background: #F1F5F9 url('@/assets/images/preview-phone-bg.png') center/cover
    no-repeat;
  position: relative;
}

.appv {
  position: absolute;
  top: 62px;
  left: 12px;
  width: calc(100% - 24px);
  bottom: 20px;
  background: #FFFFFF;
  overflow: hidden;
}

.appv :deep(.video-preview-player-slot) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
</style>
