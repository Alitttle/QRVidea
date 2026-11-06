<template>
  <div ref="containerRef" class="c-mobile-video-item"></div>
</template>

<script setup lang="ts">
import { useVideoItem, videoItemEmit, videoItemProps } from "./use-video-item";

const props = defineProps(videoItemProps());
const emit = defineEmits(videoItemEmit());

const { containerRef } = useVideoItem({ props, emit });
</script>

<style lang="scss">
.c-mobile-video-item {
  width: 100%;
  height: 100%;

  .kplayer {
    background: none;
  }
}
</style>
