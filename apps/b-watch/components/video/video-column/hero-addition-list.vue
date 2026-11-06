<template>
  <div class="c-hero-addition-list__container" :style="{ ...maxWidth }">
    <swiper
      class="c-hero-addition-list"
      :class="swiperClassName"
      :style="{ ...maxWidth, ...fallbackStyle, margin: 'auto' }"
      :modules="swiperModules"
      :slides-per-view="swiperSlidesPerView"
      :slides-per-group="slidesPerGroup"
      :slides-per-group-auto="useAutoSlides"
      :space-between="spaceBetween"
      :virtual="virtualOptions"
      :navigation="{
        prevEl: '.c-hero-addition-list__prev',
        nextEl: '.c-hero-addition-list__next',
      }"
      @init="onInit"
      @active-index-change="onActiveIndexChange"
    >
      <swiper-slide
        v-for="(item, index) in list"
        :key="getItemKey(item, index)"
        :virtual-index="index"
      >
        <div
          v-if="shouldRenderSlide(index)"
          class="c-hero-addition-list__slide-item"
        >
          <!-- 视频卡片 -->
          <template v-if="isVideoItem(item)">
            <desktop-grid-video-card
              v-if="useDesktopPreviewCard"
              :video-info="item"
              :ratio="ratio"
              :need-show-title="
                boxType !== ChannelBoxType.HeroBox &&
                boxType !== ChannelBoxType.MagicBox
              "
              :index="index"
              :image-priority="getImagePriority(index)"
              :image-sizes="imageSizes"
              :enable-preview="true"
              @preview="handleVideoPreview"
            />
            <hero-video-card
              v-else
              :video-info="item"
              :ratio="ratio"
              :need-show-title="
                boxType !== ChannelBoxType.HeroBox &&
                boxType !== ChannelBoxType.MagicBox
              "
              :index="index"
              :image-priority="getImagePriority(index)"
              :image-sizes="imageSizes"
              @preview="handleVideoPreview"
            />
          </template>
          <!-- 图片卡片 -->
          <grid-image-card
            v-else
            :image-src="item"
            :ratio="ratio"
            :image-priority="getImagePriority(index)"
            :image-sizes="imageSizes"
          />
        </div>
      </swiper-slide>

      <!-- 自定义导航按钮 -->
      <template #container-start>
        <div v-show="swiperInited" class="c-hero-addition-list__prev">
          <kv-icon-swiper-arrow />
        </div>
      </template>
      <template #container-end>
        <div v-show="swiperInited" class="c-hero-addition-list__next">
          <kv-icon-swiper-arrow />
        </div>
      </template>
    </swiper>
  </div>
</template>

<script setup lang="ts">
import "swiper/css";
import { defineAsyncComponent } from "vue";
import { Navigation, Virtual } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/vue";
import type { Swiper as SwiperType } from "swiper/types";
import { useBoxStyle } from "./use-box-style";
import HeroVideoCard from "~/components/video/video-card/hero-video-card.vue";
import GridImageCard from "@/components/video/video-card/grid-image-card.vue";
import { KvIconSwiperArrow } from "~/components/component-icons/map";
import { getImageSizesPreset } from "~/components/common/image/sizes-presets";
import type { VideoBasicInfo } from "~/interface/video";
import { LayoutResponse } from "~/stores/use-layout-store";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import {
  AdditionalContentType,
  ChannelBoxType,
  ThumbnailRatio,
} from "~/interface/box-type";
import { ImagePriority } from "~/components/common/image/types";

const DesktopGridVideoCard = defineAsyncComponent(
  () => import("~/components/video/video-card/grid-video-card.vue"),
);

const props = defineProps({
  list: PropUtils.array<VideoBasicInfo | string>().def([]),
  totalCount: PropUtils.number.def(0),
  ratio: PropUtils.enum<ThumbnailRatio>().def(ThumbnailRatio.Ratio169),
  isTitleTop: PropUtils.bool.def(false),
  boxType: PropUtils.enum<ChannelBoxType>().def(ChannelBoxType.HeroBox),
  additionType: PropUtils.enum<AdditionalContentType>().def(
    AdditionalContentType.Video,
  ),
  deprioritizeImages: PropUtils.bool.def(false),
  mobilePeekCount: PropUtils.number,
  style: PropUtils.object().def({}),
});

const emit = defineEmits<{
  moreClick: [];
  preview: [{ videoInfo: VideoBasicInfo; index: number }];
}>();

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);
const useDesktopPreviewCard = computed(
  () => layoutResponse.value !== LayoutResponse.Mini,
);

const { slidesPerView, maxWidth } = useBoxStyle(props);

const imageSizes = computed(() =>
  getImageSizesPreset(
    slidesPerView.value <= 1 ? "single" : "muti",
    props.ratio,
  ),
);

const enableVirtual = ref(false);

const swiperModules = computed(() =>
  enableVirtual.value ? [Navigation, Virtual] : [Navigation],
);

const spaceBetween = computed(() => {
  const sizes: Record<LayoutResponse, number> = {
    [LayoutResponse.Mini]: 12,
    [LayoutResponse.Middle]: 16,
    [LayoutResponse.Large]: 18,
  };

  return sizes[layoutResponse.value];
});

const useAutoSlides = computed(
  () => props.isTitleTop && layoutResponse.value !== LayoutResponse.Mini,
);

const breakpointSlidesPerView = computed(() => {
  if (props.isTitleTop) {
    if (props.boxType === ChannelBoxType.HeroBox) {
      return {
        mini: props.mobilePeekCount || 1.3,
        middle: 3,
        large: 3,
      };
    }

    return {
      mini: props.mobilePeekCount || 1.7,
      middle: props.ratio === ThumbnailRatio.Ratio916 ? 4 : 3,
      large: props.ratio === ThumbnailRatio.Ratio916 ? 5 : 4,
    };
  }

  if (props.boxType === ChannelBoxType.HeroBox) {
    return {
      mini: props.mobilePeekCount || 1.3,
      middle: 1,
      large: 1,
    };
  }

  return {
    mini: props.mobilePeekCount || 1.7,
    middle: 1,
    large: 1,
  };
});

const availableSlideCount = computed(() => {
  if (props.isTitleTop && props.boxType === ChannelBoxType.HeroBox) {
    return Math.max(props.list.length, props.totalCount || 0);
  }

  return props.list.length;
});

const effectiveBreakpointSlidesPerView = computed(() => ({
  mini: Math.min(breakpointSlidesPerView.value.mini, availableSlideCount.value),
  middle: Math.min(
    breakpointSlidesPerView.value.middle,
    availableSlideCount.value,
  ),
  large: Math.min(
    breakpointSlidesPerView.value.large,
    availableSlideCount.value,
  ),
}));

const swiperSlidesPerView = computed(() =>
  useAutoSlides.value ? "auto" : slidesPerView.value,
);

const visibleSlidesPerView = computed(() => {
  if (useAutoSlides.value) {
    return effectiveBreakpointSlidesPerView.value[layoutResponse.value];
  }

  return slidesPerView.value;
});

const slidesPerGroup = computed(() => {
  if (useAutoSlides.value) {
    return 1;
  }

  return Math.max(1, Math.floor(slidesPerView.value));
});

const virtualOptions = computed(() => {
  if (!enableVirtual.value) {
    return false;
  }

  return {
    enabled: true,
    addSlidesBefore: 1,
    addSlidesAfter: Math.max(2, Math.ceil(visibleSlidesPerView.value)),
  };
});

const initialRenderCount = computed(() =>
  Math.max(1, Math.ceil(visibleSlidesPerView.value)),
);

const priorityRenderCount = computed(() =>
  Math.max(1, Math.ceil(visibleSlidesPerView.value)),
);

const fallbackClassName = computed(() => {
  const peekCount = props.mobilePeekCount;

  if (!peekCount || peekCount <= 1) {
    return undefined;
  }

  return `c-hero-addition-list--mobile-peek-${String(peekCount).replace(".", "-")}`;
});

const swiperClassName = computed(() => [
  fallbackClassName.value,
  {
    "c-hero-addition-list--auto": useAutoSlides.value,
    "c-hero-addition-list--ratio-9-16": props.ratio === ThumbnailRatio.Ratio916,
    "c-hero-addition-list--ratio-16-9": props.ratio === ThumbnailRatio.Ratio169,
  },
]);

const fallbackStyle = computed(() => ({
  "--fallback-slides-per-view": String(Math.max(slidesPerView.value, 1)),
  "--fallback-space-between": `${spaceBetween.value}px`,
  "--hero-slides-mini": String(
    Math.max(effectiveBreakpointSlidesPerView.value.mini, 1),
  ),
  "--hero-slides-middle": String(
    Math.max(effectiveBreakpointSlidesPerView.value.middle, 1),
  ),
  "--hero-slides-large": String(
    Math.max(effectiveBreakpointSlidesPerView.value.large, 1),
  ),
}));

const activeIndex = ref(0);

const swiperInited = ref(false);

// 判断是否为视频项目
function isVideoItem(item: VideoBasicInfo | string): item is VideoBasicInfo {
  return typeof item !== "string";
}

// 获取项目的唯一键
function getItemKey(item: VideoBasicInfo | string, index: number): string {
  if (isVideoItem(item)) {
    return item.videoId || `video-${index}`;
  }
  return `image-${item || index}`;
}

function shouldRenderSlide(index: number) {
  return (
    !enableVirtual.value ||
    swiperInited.value ||
    index < initialRenderCount.value
  );
}

function shouldPrioritizeImage(index: number) {
  if (!swiperInited.value) {
    return index < priorityRenderCount.value;
  }

  return (
    index >= activeIndex.value &&
    index < activeIndex.value + priorityRenderCount.value
  );
}

function getImagePriority(index: number) {
  if (props.deprioritizeImages) {
    return index === 0 ? ImagePriority.visible : ImagePriority.deferred;
  }

  if (index === 0) {
    return ImagePriority.critical;
  }

  if (shouldPrioritizeImage(index)) {
    return ImagePriority.visible;
  }

  return ImagePriority.deferred;
}

function onActiveIndexChange(swiper: SwiperType) {
  activeIndex.value = swiper.activeIndex;
  // 当滑动到接近末尾时触发moreClick事件
  if (
    activeIndex.value >= props.list.length - visibleSlidesPerView.value * 2 &&
    props.additionType === AdditionalContentType.Video
  ) {
    emit("moreClick");
  }
}

function onInit(swiper: SwiperType) {
  activeIndex.value = swiper.activeIndex;
  swiperInited.value = true;
}

onMounted(() => {
  enableVirtual.value = true;
});

// 处理视频预览事件
function handleVideoPreview(data: {
  videoInfo: VideoBasicInfo;
  index: number;
}) {
  emit("preview", data);
}
</script>

<style lang="scss" scoped>
:deep(.swiper) {
  position: unset !important;
}

.c-hero-addition-list__container {
  margin: auto;
  position: relative;
  overflow: visible;
}

.c-hero-addition-list {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  margin: -36px 0;
  padding: 0;
}

:deep(.swiper-slide:hover),
:deep(.swiper-slide:focus-within) {
  z-index: 11;
}

:deep(.c-hero-addition-list--auto) {
  --hero-slides-per-view-current: var(--hero-slides-large);
}

:deep(.c-hero-addition-list--auto .swiper-slide) {
  flex-shrink: 0;
  width: calc(
    (
        100% -
          (
            var(--fallback-space-between) *
              (var(--hero-slides-per-view-current) - 1)
          )
      ) /
      var(--hero-slides-per-view-current)
  ) !important;
}

:deep(.c-hero-addition-list:not(.swiper-initialized) .swiper-slide) {
  flex-shrink: 0;
  width: calc(
    (
        100% -
          (
            var(--fallback-space-between) *
              (var(--fallback-slides-per-view) - 1)
          )
      ) /
      var(--fallback-slides-per-view)
  ) !important;
}

:deep(.c-hero-addition-list:not(.swiper-initialized) .swiper-wrapper) {
  gap: var(--fallback-space-between);
}

:deep(.c-hero-addition-list--auto:not(.swiper-initialized) .swiper-slide) {
  width: calc(
    (
        100% -
          (
            var(--fallback-space-between) *
              (var(--hero-slides-per-view-current) - 1)
          )
      ) /
      var(--hero-slides-per-view-current)
  ) !important;
}

.c-hero-addition-list__prev {
  left: 0;
  transform: translate(-50%, -50%) !important;
}

.c-hero-addition-list__next {
  right: 0;
  transform: translate(50%, -50%) !important;
}

.c-hero-addition-list__prev span {
  transform: rotate(180deg);
}

.c-hero-addition-list__prev,
.c-hero-addition-list__next {
  position: absolute;
  top: 50%;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  cursor: pointer;
  background: var(--brand-color);
  color: var(--brand-text-color);
  border: none;
  border-radius: 50%;
  transform: translateY(-50%);
  transition: all 0.3s;
  box-shadow:
    0 4px 4px rgb(0 0 0 / 30%),
    0 0 4px rgb(0 0 0 / 20%);

  &:hover {
    transform: translateY(-50%) translateY(-2px);
    box-shadow: 0 4px 12px rgb(0 0 0 / 15%);
  }

  &.is-hide,
  &.swiper-button-disabled {
    opacity: 0;
    pointer-events: none;
  }

  span {
    font-size: 20px;
    display: flex;
  }
}

// 确保卡片高度一致
:deep(.c-grid-video-card),
:deep(.c-hero-video-card),
:deep(.c-grid-image-card) {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: transparent;
}

:deep(.c-hero-video-card__bottom) {
  height: 77px !important; // 强制设置固定高度
  flex-shrink: 0;
}

.g-layout--mini {
  .c-hero-addition-list {
    width: 100%;
    margin: -36px 0;
    padding: 0;
  }

  .c-hero-addition-list__prev {
    left: 6px;
  }

  .c-hero-addition-list__next {
    right: 6px;
  }
}

@media (max-width: 1279px) and (min-width: 750px) {
  :deep(.c-hero-addition-list--auto) {
    --hero-slides-per-view-current: var(--hero-slides-middle);
  }
}

@media (max-width: 749px) {
  :deep(.c-hero-addition-list--auto) {
    --hero-slides-per-view-current: var(--hero-slides-mini);
  }
}
</style>
