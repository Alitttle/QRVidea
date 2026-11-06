<template>
  <div
    class="c-mobile-player-item"
    :class="{ 'is-landscape': isLandscape }"
  >
    <div
      ref="containerRef"
      class="c-mobile-player-item__player"
      :class="{ 'is-poster-phase': posterCovering }"
    ></div>
    <img
      v-if="posterCovering"
      class="c-mobile-player-item__poster"
      :src="posterUrl"
      :fetchpriority="sliderIndex === 0 ? 'high' : 'auto'"
      decoding="async"
      alt=""
    />
    <!-- 无封面时仍需展示播放按钮，否则 is-poster-phase 会一直隐藏播放器 -->
    <button
      v-if="posterVisible"
      ref="playBtnRef"
      type="button"
      class="c-mobile-player-item__play-btn"
      :class="{ 'is-loading': playLoading }"
      :disabled="playLoading"
      :aria-label="playLoading ? 'Loading' : 'Play'"
      onpointerdown="this.classList.add('is-loading');window.__kwPlayPending=1"
      @click="handlePlayClick"
    >
      <img
        :src="playIconSrc"
        class="c-mobile-player-item__play-icon"
        alt=""
      />
    </button>
    <div
      v-if="posterCovering && posterTitle"
      class="c-mobile-player-item__title"
    >
      <div class="c-mobile-player-item__title-text">
        {{ posterTitle }}
      </div>
    </div>
    <VideoWatermark :watermark="watermark" />
  </div>
</template>

<script setup lang="ts">
import {
  mobilePlayerItemEmit,
  mobilePlayerItemProps,
  useMobilePlayerItem,
} from "./use-mobile-player-item";
import VideoWatermark from "../video-watermark.vue";
import playIconSrc from "~/assets/icons/play-icon.svg";

const props = defineProps(mobilePlayerItemProps());

const emit = defineEmits(mobilePlayerItemEmit());

const {
  containerRef,
  playBtnRef,
  posterUrl,
  posterTitle,
  posterVisible,
  posterCovering,
  playLoading,
  isLandscape,
  handlePlayClick,
  watermark,
} = useMobilePlayerItem({
  props,
  emit,
});
</script>

<style lang="scss">
.c-mobile-player-item {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;

  .kplayer {
    background: none;
  }

  :deep(.kplayer--mobile) {
    width: 100% !important;
    height: 100% !important;
    max-width: 100% !important;
    max-height: 100% !important;
    aspect-ratio: auto !important;
  }

  :deep(.kplayer-poster) {
    object-fit: cover !important;
    object-position: center;
    width: 100% !important;
    height: 100% !important;
  }
}

.c-mobile-player-item.is-landscape :deep(.kplayer-poster),
.c-mobile-player-item.is-landscape .c-mobile-player-item__poster {
  object-fit: contain !important;
}

.c-mobile-player-item__player {
  width: 100%;
  height: 100%;

  &.is-poster-phase {
    visibility: hidden;
    pointer-events: none;
  }
}

.c-mobile-player-item__poster {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
  background: #000;
}

// 与 kingsway-player .kplayer-state-wrap--small 视觉一致，SSR 直出以承担 LCP
.c-mobile-player-item__play-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 3;
  box-sizing: content-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 50px;
  padding: 0;
  margin: 0;
  border: 3px solid rgb(255 255 255 / 16%);
  border-radius: 50%;
  background: rgb(0 0 0 / 10%);
  backdrop-filter: blur(40px);
  filter: drop-shadow(0 4px 8px rgb(0 0 0 / 30%));
  transform: translate(-50%, -50%);
  cursor: pointer;
  pointer-events: auto;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  &:active {
    transform: translate(-50%, -50%) scale(1.05);
    background: rgb(0 0 0 / 20%);
    border-color: rgb(255 255 255 / 30%);
  }
}

.c-mobile-player-item__play-icon {
  width: 1.4rem;
  height: 1.4rem;
  margin-left: 3px;
  pointer-events: none;
}

.c-mobile-player-item__play-btn.is-loading {
  cursor: default;
  pointer-events: auto;

  .c-mobile-player-item__play-icon {
    display: none;
  }

  &::after {
    content: "";
    width: 28px;
    height: 28px;
    border: 3px solid rgb(255 255 255 / 30%);
    border-top-color: #fff;
    border-radius: 50%;
    animation: c-mobile-player-spin 0.8s linear infinite;
    pointer-events: none;
  }

  &:active {
    transform: translate(-50%, -50%);
    background: rgb(0 0 0 / 10%);
    border-color: rgb(255 255 255 / 16%);
  }
}

@keyframes c-mobile-player-spin {
  to {
    transform: rotate(360deg);
  }
}

.c-mobile-player-item__title {
  position: absolute;
  bottom: 72px;
  left: 0;
  z-index: 3;
  box-sizing: border-box;
  width: 100%;
  padding: 0 24px;
  pointer-events: none;
}

.c-mobile-player-item__title-text {
  display: -webkit-box;
  overflow: hidden;
  font-size: 16px;
  font-weight: bold;
  line-height: 24px;
  color: #fff;
  letter-spacing: 1px;
  text-shadow: 0.5px 0.5px 1px rgb(0 0 0 / 70%);
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
