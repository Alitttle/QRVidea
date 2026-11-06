<template>
  <div class="c-hero-video-card-wrap" @click="handleCardClick">
    <div class="c-hero-video-card">
      <div class="c-hero-video-card__cover" :style="coverStyle">
        <image-cover
          :src="videoCover"
          :alt="videoTitle"
          :width="650"
          :sizes="resolvedImageSizes"
          :ratio="ratio"
          bg-color="#f8f8f9"
          :need-image-bg="needImageBg"
          :loading="coverLoading"
          :fetch-priority="coverFetchPriority"
        />

        <div v-if="needShowPlayButton" class="c-hero-video-card__play-btn">
          <img :src="playImg" alt="play" />
        </div>

        <div class="c-hero-video-card__duration">
          <span>{{ videoDuration }}</span>
        </div>
      </div>

      <div v-if="needShowTitle" class="c-hero-video-card__bottom">
        <div class="c-hero-video-card__title g-multi-truncate">
          {{ videoTitle }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CSSProperties } from "vue";
import { formatSeconds } from "@polyv/utils/es/date";
import { getImageSizesPreset } from "~/components/common/image/sizes-presets";
import {
  getFetchPriorityByPriority,
  getLoadingActionByPriority,
  ImagePriority,
} from "~/components/common/image/types";
import ImageCover from "~/components/common/image-cover/index.vue";
import type { VideoBasicInfo } from "~/interface/video";
import type { ChannelRatioType } from "~/interface/brand-channel";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import playImg from "~/assets/images/play/play.png";

const props = defineProps({
  videoInfo: PropUtils.object<VideoBasicInfo>().isRequired,
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]).def("16:9"),
  needShowTitle: PropUtils.bool.def(true),
  isLcpImage: PropUtils.bool.def(false),
  imagePriority: PropUtils.enum<ImagePriority>().def(ImagePriority.deferred),
  imageSizes: PropUtils.string,
  index: PropUtils.number.def(0),
  needShowPlayButton: PropUtils.bool.def(true),
});

const emit = defineEmits<{
  preview: [{ videoInfo: VideoBasicInfo; index: number }];
}>();

const videoTitle = computed(() => props.videoInfo.title);
const videoCover = computed(() => props.videoInfo.thumbnailUrl);
const videoDuration = computed(() => {
  const duration = Number(props.videoInfo.duration);
  return formatSeconds(duration, { segments: "auto" });
});

function handleCardClick() {
  emit("preview", {
    videoInfo: props.videoInfo,
    index: props.index || 0,
  });
}

const coverStyle = computed(() => {
  const styles: CSSProperties = {};

  if (props.ratio === "9:16") {
    styles.aspectRatio = "9 / 16";
  }

  return styles;
});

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
const needImageBg = computed(() => true);
const resolvedImageSizes = computed(() => {
  if (props.imageSizes) {
    return props.imageSizes;
  }

  return getImageSizesPreset("single", props.ratio);
});
</script>

<style lang="scss" scoped>
.c-hero-video-card-wrap {
  text-decoration: none;
  display: block;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 9px 0 36px rgb(178 176 189 / 12%);
  height: 100%;
}

.c-hero-video-card {
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.c-hero-video-card__cover {
  aspect-ratio: 16 / 9;
  overflow: hidden;
  position: relative;
}

.c-hero-video-card__duration {
  height: 22px;
  line-height: 22px;
  background: rgb(0 0 0 / 60%);
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 0 4px;
  font-size: 14px;
  color: #fff;
  border-radius: 2px;
  font-family: --app-font-family;
}

.c-hero-video-card__play-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgb(0 0 0 / 45%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
  pointer-events: none;

  img {
    width: 18px;
    height: 18px;
  }
}

.c-hero-video-card__bottom {
  height: 77px;
  padding: 12px 12px 0;
  box-sizing: border-box;
  flex-shrink: 0;
}

.c-hero-video-card__title {
  font-size: 15px;
  line-height: 1.5em;
  font-weight: bold;
  overflow: hidden;
  color: var(--primary-text-color);
}

.g-layout--middle {
  .c-hero-video-card__title {
    font-size: 14px;
    line-height: 20px;
  }

  .c-hero-video-card__bottom {
    height: 65px;
  }
}

.g-layout--mini {
  .c-hero-video-card {
    box-shadow: 5px 0 20px 0 rgb(178 176 189 / 12%);
  }

  .c-hero-video-card__duration {
    height: 18px;
    line-height: 18px;
    font-size: 12px;
    padding: 0 2px;
    right: 4px;
    bottom: 4px;
    font-family: --app-font-family;
  }

  .c-hero-video-card__bottom {
    padding: 8px;
    height: initial;
  }

  .c-hero-video-card__title {
    font-weight: initial;
    font-size: 12px;
    line-height: 18px;
  }
}
</style>
