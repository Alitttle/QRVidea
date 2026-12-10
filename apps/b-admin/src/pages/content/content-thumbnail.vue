<template>
  <span class="content-thumbnail" aria-hidden="true">
    <img
      v-if="imageSrc"
      :src="imageSrc"
      alt=""
      loading="lazy"
      decoding="async"
      @error="failedImage = imageSrc"
    />
    <video
      v-else-if="videoSrc"
      :src="videoSrc"
      muted
      playsinline
      preload="metadata"
      @error="failedVideo = videoSrc"
    />
    <plv-icon v-else-if="type === 'audio'" class="plv-admin-icon-audio" />
    <component :is="typeIcons[type]" v-else />
  </span>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Icon as PlvIcon } from '@polyv/polyv-ui/lib-admin';
import {
  PwcIconFile,
  PwcIconImage,
  PwcIconLink,
  PwcIconVideo
} from '@polyv/vue-components';
import type { ContentType } from '@/apis/content';
import type { ContentThumbnailSources } from './content-rows';

const props = defineProps<{
  type: ContentType;
  sources?: ContentThumbnailSources;
}>();

const typeIcons = {
  video: PwcIconVideo,
  image: PwcIconImage,
  link: PwcIconLink,
  audio: PwcIconFile,
  file: PwcIconFile
};

const failedImage = ref('');
const failedVideo = ref('');
const imageSrc = computed(() =>
  props.sources?.image !== failedImage.value ? props.sources?.image : ''
);
const videoSrc = computed(() => {
  const url = props.sources?.video;
  if (!url) return '';
  const frame = url.split('#')[0] + '#t=0.1';
  return frame === failedVideo.value ? '' : frame;
});
</script>

<style scoped lang="scss">
.content-thumbnail {
  display: inline-flex;
  flex: 0 0 64px;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 44px;
  overflow: hidden;
  border-radius: 6px;
  background: #eef4f2;
  color: #526e69;
}

img,
video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
