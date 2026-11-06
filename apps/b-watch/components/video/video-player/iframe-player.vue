<template>
  <div class="c-iframe-player-wrap">
    <div
      ref="containerRef"
      class="c-iframe-player"
      :class="{ 'is-poster-phase': posterCovering }"
    ></div>
    <img
      v-if="posterCovering"
      class="c-iframe-player__poster"
      :src="posterUrl"
      fetchpriority="high"
      decoding="async"
      alt=""
    />
    <button
      v-if="posterCovering"
      type="button"
      class="c-iframe-player__play-btn"
      aria-label="Play"
      @click="handlePlayClick"
    >
      <img :src="playIconSrc" class="c-iframe-player__play-icon" alt="" />
    </button>
    <div
      v-if="posterCovering && posterTitle && !isAdminPreview"
      class="c-iframe-player__title"
    >
      <div class="c-iframe-player__title-text">
        {{ posterTitle }}
      </div>
    </div>
    <VideoWatermark :watermark="watermark" />
  </div>
</template>

<script setup lang="ts">
import { playerEmit, usePlayer } from './use-player';
import VideoWatermark from './video-watermark.vue';
import playIconSrc from '~/assets/icons/play-icon.svg';

const emit = defineEmits(playerEmit());

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);
const route = useRoute();
const isAdminPreview = computed(() => String(route.query.preview) === '1');

const { containerRef, posterUrl, posterTitle, posterCovering, handlePlayClick, watermark } =
  usePlayer({ emit }, () => {
    const options: Record<string, unknown> = {
      controlBarElem: [
        'play',
        'progress',
        'currentTime',
        'volume',
        'fullscreen',
      ],
      controlBarVisibility: 'hover',
      controlBarTransition: 'fade',
      videoInfo: {
        showTitle: !isAdminPreview.value,
        showDescription: !isAdminPreview.value,
      },
    };
    if (isMobile.value) {
      Object.assign(options, {
        controlBarElem: ['play', 'progress', 'currentTime', 'volume', 'fullscreen'],
        fullscreenBtn: true,
        controlBarVisibility: 'always',
        controlBarTransition: 'fade',
      });
    }

    return options;
  });
</script>

<style lang="scss">
.c-iframe-player-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

.c-iframe-player {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.c-iframe-player .kplayer {
  width: 100% !important;
  height: 100% !important;
  background: none !important;
}

.c-iframe-player video {
  width: 100% !important;
  height: 100% !important;
  object-fit: contain;
}

.c-iframe-player.is-poster-phase {
  visibility: hidden;
  pointer-events: none;
}

.c-iframe-player__poster {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center;
  pointer-events: none;
  background: #000;
}

.c-iframe-player__play-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 3;
  box-sizing: content-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  padding: 0;
  margin: 0;
  border: 3px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(40px);
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3));
  transform: translate(-50%, -50%);
  cursor: pointer;
  pointer-events: auto;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.c-iframe-player__play-btn:hover,
.c-iframe-player__play-btn:active {
  transform: translate(-50%, -50%) scale(1.3);
  background: rgba(0, 0, 0, 0.2);
  border-color: rgba(255, 255, 255, 0.3);
}

.c-iframe-player__play-icon {
  width: 1.8rem;
  height: 1.8rem;
  margin-left: 3px;
  pointer-events: none;
}

.c-iframe-player__title {
  position: absolute;
  bottom: 72px;
  left: 0;
  z-index: 3;
  box-sizing: border-box;
  width: 100%;
  padding: 0 16px;
  color: #fff;
  pointer-events: none;
}

.c-iframe-player__title-text {
  overflow: hidden;
  font-size: 16px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
