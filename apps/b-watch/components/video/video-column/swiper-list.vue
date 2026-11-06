<template>
  <div class="c-video-column__swiper-list-container">
    <swiper
      class="c-video-column__swiper-list"
      :class="swiperClassName"
      :modules="swiperModules"
      slides-per-view="auto"
      :slides-per-group-auto="true"
      :space-between="0"
      :virtual="virtualOptions"
      :navigation="{
        prevEl: '.c-video-column__swiper-list__prev',
        nextEl: '.c-video-column__swiper-list__next',
      }"
      @init="onInit"
      @active-index-change="onActiveIndexChange"
    >
      <swiper-slide
        v-for="(item, index) in videoList"
        :key="index"
        :virtual-index="index"
      >
        <div
          v-if="shouldRenderSlide(index)"
          class="c-video-column__swiper-item"
        >
          <grid-video-card
            :video-info="item"
            :ratio="ratio"
            :image-priority="getImagePriority(index)"
            :extra-query="extraQuery"
          />
        </div>
      </swiper-slide>

      <!-- 自定义导航按钮 -->
      <template #container-start>
        <div v-show="swiperInited" class="c-video-column__swiper-list__prev">
          <kv-icon-swiper-arrow />
        </div>
      </template>
      <template #container-end>
        <div v-show="swiperInited" class="c-video-column__swiper-list__next">
          <kv-icon-swiper-arrow />
        </div>
      </template>
    </swiper>
  </div>
</template>

<script setup lang="ts">
import "swiper/css";
import { Navigation, Virtual } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/vue";
import type { Swiper as SwiperType } from "swiper/types";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import type { VideoBasicInfo } from "~/interface/video";
import { emitFunc } from "~/utils/vue-utils/emit-utils";
import { ImagePriority } from "~/components/common/image/types";
import { KvIconSwiperArrow } from "~/components/component-icons/map";
import GridVideoCard from "~/components/video/video-card/grid-video-card.vue";
import type { ChannelRatioType } from "~/interface/brand-channel";

const props = defineProps({
  videoList: PropUtils.array<VideoBasicInfo>(),
  /** 显示比例 */
  ratio: PropUtils.oneOfType<ChannelRatioType>([String]),
  largeSlidesPerView: PropUtils.number.def(4),
  /** 路由附带 query（来源 channelBoxId） */
  extraQuery: PropUtils.object<Record<string, string | number | undefined>>(),
});

const emit = defineEmits({
  "to-next": emitFunc<void>(),
});

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const enableVirtual = ref(false);

const swiperModules = computed(() =>
  enableVirtual.value ? [Navigation, Virtual] : [Navigation],
);

const virtualOptions = computed(() => {
  if (!enableVirtual.value) {
    return false;
  }

  return {
    enabled: true,
    addSlidesBefore: 1,
    addSlidesAfter: Math.max(2, initialRenderCount.value),
  };
});

const initialRenderCount = computed(() =>
  isMobile.value ? 2 : props.largeSlidesPerView,
);

const swiperClassName = computed(() => ({
  "c-video-column__swiper-list--ratio-9-16": props.ratio === "9:16",
  "c-video-column__swiper-list--ratio-16-9": props.ratio !== "9:16",
}));

const swiperInited = ref(false);

function shouldRenderSlide(index: number) {
  return (
    !enableVirtual.value ||
    swiperInited.value ||
    index < initialRenderCount.value
  );
}

function getImagePriority(_index: number) {
  return ImagePriority.deferred;
}

const activeIndex = ref(0);

function onActiveIndexChange(swiper: SwiperType) {
  activeIndex.value = swiper.activeIndex;
  if (activeIndex.value >= props.videoList.length - 9) {
    emit("to-next");
  }
}

function onInit() {
  swiperInited.value = true;
}

onMounted(() => {
  enableVirtual.value = true;
});
</script>

<style lang="scss">
.c-video-column__swiper-list-container {
  position: relative;
  overflow: visible;
}

.swiper {
  position: unset !important;
}

/*
 * 不要 width:100%+40px 再配 padding:20px。
 * Swiper 用 clientWidth（含 padding）当视口，卡片按内容区算 4 列，
 * 右边就会露出第五张一条。箭头半压进 MaxDiv 的 72px 留白即可。
 */
.c-video-column__swiper-list {
  min-height: 200px;
  box-sizing: border-box;
  width: 100%;
  margin: -36px 0;
  padding: 0;
}

.c-video-column__swiper-list .swiper-slide {
  flex-shrink: 0;
  width: calc((100% - 18px * 3) / 4) !important;
  margin-right: 18px;
}

.c-video-column__swiper-list--ratio-9-16 .swiper-slide {
  width: calc((100% - 18px * 4) / 5) !important;
}

.c-video-column__swiper-list .swiper-slide:last-child {
  margin-right: 0;
}

.c-video-column__swiper-item {
  padding: 36px 0;
}

.c-video-column__swiper-item--hide {
  opacity: 0;
}

.c-video-column__swiper-list .swiper-slide:hover,
.c-video-column__swiper-list .swiper-slide:focus-within {
  z-index: 11;
}

.c-video-column__swiper-list__prev {
  left: 0;
  transform: translate(-50%, -120%) !important;
}

.c-video-column__swiper-list__next {
  right: 0;
  transform: translate(50%, -120%) !important;
}

.c-video-column__swiper-list__prev span {
  transform: rotate(180deg);
}

.c-video-column__swiper-list__prev,
.c-video-column__swiper-list__next {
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
  border-radius: 50%;
  transform: translateY(-120%);
  transition: all 0.3s;
  box-shadow:
    0 4px 4px rgb(0 0 0 / 30%),
    0 0 4px rgb(0 0 0 / 20%);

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

@media (max-width: 1279px) and (min-width: 750px) {
  .c-video-column__swiper-list .swiper-slide {
    width: calc((100% - 16px * 2) / 3) !important;
    margin-right: 16px;
  }

  .c-video-column__swiper-list--ratio-9-16 .swiper-slide {
    width: calc((100% - 16px * 3) / 4) !important;
  }
}

@media (max-width: 749px) {
  .c-video-column__swiper-list .swiper-slide {
    width: calc((100% - 12px) / 2) !important;
    margin-right: 12px;
  }
}
</style>
