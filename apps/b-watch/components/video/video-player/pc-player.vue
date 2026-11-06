<template>
  <div class="c-pc-player-wrap">
    <div
      ref="containerRef"
      class="c-pc-player"
      :class="{ 'is-poster-phase': posterCovering }"
    ></div>
    <img
      v-if="posterCovering"
      class="c-pc-player__poster"
      :src="posterUrl"
      fetchpriority="high"
      decoding="async"
      alt=""
    />
    <!-- 无封面时仍需展示播放按钮，否则 is-poster-phase 会一直隐藏播放器 -->
    <button
      v-if="posterVisible"
      type="button"
      class="c-pc-player__play-btn"
      aria-label="Play"
      @click="handlePlayClick"
    >
      <img :src="playIconSrc" class="c-pc-player__play-icon" alt="" />
    </button>
    <div v-if="posterCovering && posterTitle" class="c-pc-player__title">
      <div class="c-pc-player__title-text">
        {{ posterTitle }}
      </div>
    </div>
    <VideoWatermark :watermark="watermark" />
  </div>
</template>

<script setup lang="ts">
import { playerEmit, usePlayer } from './use-player';
import VideoWatermark from './video-watermark.vue';
import playIconSrc from "~/assets/icons/play-icon.svg";

const emit = defineEmits(playerEmit());

const { containerRef, posterUrl, posterTitle, posterVisible, posterCovering, handlePlayClick, watermark } =
  usePlayer({
    emit,
  });
</script>

<style lang="scss">
.c-pc-player-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

.c-pc-player {
  width: 100%;
  height: 100%;
  overflow: hidden;

  &.is-poster-phase {
    visibility: hidden;
    pointer-events: none;
  }
}

.c-pc-player__poster {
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

.c-pc-player__play-btn {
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

  &:hover,
  &:active {
    transform: translate(-50%, -50%) scale(1.3);
    background: rgba(0, 0, 0, 0.2);
    border-color: rgba(255, 255, 255, 0.3);
  }
}

.c-pc-player__play-icon {
  width: 1.8rem;
  height: 1.8rem;
  margin-left: 3px;
  pointer-events: none;
}

.c-pc-player__title {
  position: absolute;
  bottom: 72px;
  left: 0;
  z-index: 3;
  box-sizing: border-box;
  width: 100%;
  padding: 0 24px;
  pointer-events: none;
}

.c-pc-player__title-text {
  display: -webkit-box;
  overflow: hidden;
  font-size: 18px;
  font-weight: bold;
  line-height: 24px;
  color: #fff;
  letter-spacing: 1px;
  text-shadow: 0.5px 0.5px 1px rgba(0, 0, 0, 0.7);
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}
</style>
