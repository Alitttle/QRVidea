<template>
  <div ref="containerRef" class="c-mobile-player"></div>
</template>

<script setup lang="ts">
import { playerEmit, usePlayer } from './use-player';

const emit = defineEmits(playerEmit());

const videoStore = useVideoStore();
const { videoDetail } = storeToRefs(videoStore);

const { containerRef } = usePlayer({ emit }, () => {
  const options: Record<string, unknown> = {
    controlBarElem: ['play', 'progress', 'currentTime'],
    fullscreenBtn: true,
    controlBarVisibility: 'always',
    controlBarTransition: 'fade',
    videoInfo: {
      showTitle: true,
      showDescription: true,
      showBrandLogo: false,
      brandLogo: videoDetail.value?.brand?.logo,
      showCta: false,
      showMore: true,
      moreBtnPosition: 'after-description'
    },
    clickMoreCallback: () => {
      emit('click-description');
      return true;
    },
  };

  return options;
});
</script>

<style lang="scss">
.c-mobile-player {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;

  .kplayer {
    background: none !important;
  }
}
</style>
