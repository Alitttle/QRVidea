<template>
  <div class="c-video-column__grid-list">
    <grid-video-card
      v-for="(video, index) in videoList"
      :key="video.videoId"
      :video-info="video"
      :index="index"
      :ratio="ratio"
      :image-priority="getImagePriority(index)"
      :extra-query="extraQuery"
    />
  </div>
</template>

<script setup lang="ts">
import type { VideoBasicInfo } from "~/interface/video";
import { ImagePriority } from "~/components/common/image/types";
import GridVideoCard from "~/components/video/video-card/grid-video-card.vue";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import type { ChannelRatioType } from "~/interface/brand-channel";

const props = defineProps({
  videoList: PropUtils.array<VideoBasicInfo>(),
  /** 显示比例 */
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]),
  /** 路由附带 query（来源 channelBoxId） */
  extraQuery: PropUtils.object<Record<string, string | number | undefined>>(),
});

const gridColumns = computed(() => {
  if (props.ratio === "9:16") {
    return 5;
  }

  return 4;
});

const middleGridColumns = computed(() => {
  if (props.ratio === "9:16") {
    return 4;
  }

  return 3;
});

function getImagePriority(_index: number) {
  return ImagePriority.deferred;
}
</script>

<style lang="scss" scoped>
.c-video-column__grid-list {
  display: grid;
  grid-template-columns: repeat(v-bind(gridColumns), 1fr);
  gap: 24px;
}

.g-layout--middle {
  .c-video-column__grid-list {
    grid-template-columns: repeat(v-bind(middleGridColumns), 1fr);
  }
}

.g-layout--small {
  .c-video-column__grid-list {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
