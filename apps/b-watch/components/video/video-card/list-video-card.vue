<template>
  <url-nuxt-link
    ref="nuxtLinkRef"
    class="c-list-video-card-wrap"
    :to="routeTo"
    :target="linkTarget"
  >
    <div ref="videoCardRef" class="c-list-video-card">
      <div class="c-list-video-card__cover">
        <image-cover
          :src="videoCover"
          :alt="videoTitle"
          :width="106"
          :sizes="coverImageSizes"
          :need-image-bg="false"
          :loading="coverLoading"
          :fetch-priority="coverFetchPriority"
          bg-color="#f8f8f9"
        />
      </div>

      <div class="c-list-video-card__title g-multi-truncate">
        {{ videoTitle }}
      </div>
    </div>
  </url-nuxt-link>
</template>

<script setup lang="ts">
import { useVideoCard, videoCardProps, videoCardEmits } from "./use-video-card";
import { getImageSizesPreset } from "~/components/common/image/sizes-presets";
import {
  getFetchPriorityByPriority,
  getLoadingActionByPriority,
  ImagePriority,
} from "~/components/common/image/types";
import ImageCover from "~/components/common/image-cover/index.vue";

const props = defineProps(videoCardProps());

const emit = defineEmits(videoCardEmits());

const {
  nuxtLinkRef,
  videoCardRef,
  videoTitle,
  videoCover,
  linkTarget,
  routeTo,
} = useVideoCard({ props, emit });

const coverLoading = computed(() =>
  getLoadingActionByPriority(
    props.isLcpImage ? ImagePriority.critical : props.imagePriority,
  ),
);
const coverFetchPriority = computed(() =>
  getFetchPriorityByPriority(
    props.isLcpImage ? ImagePriority.critical : props.imagePriority,
  ),
);
const coverImageSizes = computed(() =>
  getImageSizesPreset("list", props.ratio),
);
</script>

<style lang="scss">
.c-list-video-card-wrap {
  text-decoration: none;
  display: block;
}

.c-list-video-card {
  border-radius: 8px;
  background: #fff;
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  align-items: center;
}

.c-list-video-card__cover {
  width: 106px;
  height: 60px;
  flex-shrink: 0;
  border-radius: 2px;
  overflow: hidden;
  position: relative;
  margin-right: 12px;
}

.c-list-video-card__title {
  font-size: 16px;
  line-height: 24px;
  font-weight: bold;
  color: var(--primary-text-color);
  word-break: break-word;
}
</style>
