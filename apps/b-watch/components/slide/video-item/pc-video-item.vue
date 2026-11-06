<template>
  <div class="c-pc-video-item">
    <div ref="containerRef" class="c-pc-video-item__wrap"></div>
  </div>
</template>

<script setup lang="ts">
import { useVideoItem, videoItemProps } from './use-video-item';

const props = defineProps(videoItemProps());

const { containerRef } = useVideoItem({ props });
</script>

<style lang="scss">
.c-pc-video-item {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
}

.c-pc-video-item__wrap {
  flex-shrink: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
