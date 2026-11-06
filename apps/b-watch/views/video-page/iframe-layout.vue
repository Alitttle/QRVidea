<template>
  <div class="p-iframe-layout">
    <iframe-player />
    <video-watch-stats v-if="!isAdminPreview" overlay />
  </div>
</template>

<script setup lang="ts">
import IframePlayer from '~/components/video/video-player/iframe-player.vue';
import VideoWatchStats from '~/components/video/video-watch-stats.vue';

const route = useRoute();
const isAdminPreview = computed(() => String(route.query.preview) === '1');
</script>

<style lang="scss">
.p-iframe-layout {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}
</style>
