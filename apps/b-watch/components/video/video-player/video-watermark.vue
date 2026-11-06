<template>
  <img
    v-if="resolved"
    class="c-video-watermark"
    :class="`c-video-watermark--${resolved.location}`"
    :src="resolved.url"
    alt=""
  />
</template>

<script setup lang="ts">
import {
  resolveWatchPageWatermark,
  type WatchPageWatermark,
} from '~/utils/watch-page-watermark';

const props = defineProps<{
  watermark?: WatchPageWatermark | null;
}>();

const resolved = computed(() => resolveWatchPageWatermark(props.watermark));
</script>

<style lang="scss">
.c-video-watermark {
  position: absolute;
  z-index: 4;
  max-width: 20%;
  max-height: 20%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}

.c-video-watermark--1 {
  top: 12px;
  left: 12px;
}

.c-video-watermark--2 {
  top: 12px;
  right: 12px;
}

.c-video-watermark--3 {
  bottom: 12px;
  left: 12px;
}

.c-video-watermark--4 {
  bottom: 12px;
  right: 12px;
}
</style>
