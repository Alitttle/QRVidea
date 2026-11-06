<template>
  <div class="c-grid-image-card">
    <div class="c-grid-image-card__cover" :style="coverStyle">
      <div class="c-grid-image-card__cover__content">
        <image-cover
          :src="imageSrc"
          :alt="imageAlt"
          :width="650"
          :sizes="resolvedImageSizes"
          :ratio="ratio"
          bg-color="#f8f8f9"
          :need-image-bg="needImageBg"
          :loading="coverLoading"
          :fetch-priority="coverFetchPriority"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CSSProperties } from "vue";
import ImageCover from "~/components/common/image-cover/index.vue";
import { getImageSizesPreset } from "~/components/common/image/sizes-presets";
import {
  getFetchPriorityByPriority,
  getLoadingActionByPriority,
  ImagePriority,
} from "~/components/common/image/types";
import { ThumbnailRatio } from "~/interface/box-type";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  imageSrc: PropUtils.string.def(""),
  imageAlt: PropUtils.string.def(""),
  imageSizes: PropUtils.string,
  ratio: PropUtils.enum<ThumbnailRatio>().def(ThumbnailRatio.Ratio169),
  isLcpImage: PropUtils.bool.def(false),
  imagePriority: PropUtils.enum<ImagePriority>().def(ImagePriority.deferred),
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
const resolvedImageSizes = computed(() => {
  if (props.imageSizes) {
    return props.imageSizes;
  }

  return getImageSizesPreset("single", props.ratio);
});

const needImageBg = computed(() => props.ratio === ThumbnailRatio.Ratio916);

const coverStyle = computed(() => {
  const styles: CSSProperties = {};

  if (props.ratio === "9:16") {
    styles.aspectRatio = "9 / 16";
  }

  return styles;
});
</script>

<style lang="scss">
.c-grid-image-card {
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
  box-sizing: border-box;
  box-shadow: 9px 0 36px rgb(178 176 189 / 12%);
  cursor: pointer;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.c-grid-image-card__cover {
  aspect-ratio: 16 / 9;
  overflow: hidden;
  position: relative;
}

.c-grid-image-card__cover__content {
  width: 100%;
  height: 100%;
}

.c-grid-image-card__title {
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  color: var(--primary-text-color);
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
