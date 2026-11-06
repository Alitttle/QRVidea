<template>
  <div class="c-video-column__single-list">
    <list-video-card
      v-for="video in videoList"
      :key="video.videoId"
      class="c-video-column__single-list__item"
      :video-info="video"
      :image-priority="ImagePriority.deferred"
      :extra-query="extraQuery"
    />
  </div>
</template>

<script setup lang="ts">
import type { VideoBasicInfo } from "~/interface/video";
import { ImagePriority } from "~/components/common/image/types";
import ListVideoCard from "~/components/video/video-card/list-video-card.vue";
import { PropUtils } from "~/utils/vue-utils/props-utils";

defineProps({
  videoList: PropUtils.array<VideoBasicInfo>(),
  /** 路由附带 query（来源 channelBoxId） */
  extraQuery: PropUtils.object<Record<string, string | number | undefined>>(),
});
</script>

<style lang="scss" scoped>
.c-video-column__single-list {
  display: flex;
  flex-direction: column;
}

.c-video-column__single-list__item {
  & + & {
    margin-top: 16px;
  }
}
</style>
