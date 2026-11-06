<template>
  <Teleport to="body">
  <div
    v-if="isVisible"
    class="c-video-preview-overlay"
    @click="handleOverlayClick"
  >
    <div
      class="c-video-preview-overlay__content"
      :class="{
        'p-mobile-video-layout': layoutResponse === LayoutResponse.Mini,
      }"
      @click.stop
    >
      <!-- 视频播放器区域 -->
      <div class="c-video-preview-overlay__player">
        <div class="c-video-preview-overlay__player-container">
          <div
            v-if="currentThumbCss"
            class="c-video-preview-overlay__blur"
            :style="{ backgroundImage: currentThumbCss }"
          />
          <swiper
            class="c-video-preview-overlay__swiper"
            direction="vertical"
            :modules="[Mousewheel]"
            :mousewheel="true"
            :touch-start-prevent-default="false"
            :touch-start-force-prevent-default="false"
            :touch-move-stop-propagation="false"
            no-swiping-class="kwplayer-control"
            :initial-slide="currentIndex"
            @swiper="onSwiper"
            @active-index-change="
              (swiper) => onActiveIndexChange(swiper.activeIndex)
            "
            @slide-change="onSlideChange"
            @touch-start="hideTips"
          >
            <swiper-slide
              v-for="(video, index) in videoList"
              :key="video.videoId"
              v-slot="{ isActive }"
            >
              <mobile-video-item
                v-if="layoutResponse === LayoutResponse.Mini"
                :video-id="video.videoId"
                :is-active="isActive"
                :active-index="activeIndex"
                :slider-index="index"
                :force-mobile="true"
                :show-watch-chrome="true"
                :persist-controls="true"
                :title="video.title"
                @click-description="onClickDescription"
              />
              <pc-video-item
                v-else
                :video-id="video.videoId"
                :is-active="isActive"
                :active-index="activeIndex"
                :slider-index="index"
                :force-mobile="false"
                :persist-controls="true"
              />
            </swiper-slide>
          </swiper>
        </div>

        <!-- 右侧切换按钮 -->
        <div
          v-if="layoutResponse !== LayoutResponse.Mini"
          class="c-video-preview-overlay__controller"
        >
          <pc-swiper-controller
            :prev-disabled="prevDisabled"
            :next-disabled="nextDisabled"
            @to-prev="toPrevSlide"
            @to-next="toNextSlide"
          />
        </div>
      </div>

      <!-- 关闭按钮 -->
      <button class="c-video-preview-overlay__close" @click="handleClose">
        <kv-icon-close />
      </button>
    </div>
  </div>
  <mobile-swiper-tips
    v-if="videoList.length > 1 && layoutResponse === LayoutResponse.Mini"
  />
  <mobile-popup
    v-if="layoutResponse === LayoutResponse.Mini"
    v-model:visible="moreVisible"
    height="75%"
  >
    <div class="c-video-preview-overlay__more">
      <div class="c-video-preview-overlay__more-title">
        {{ currentVideoTitle }}
      </div>
    </div>
  </mobile-popup>
  </Teleport>
</template>

<script setup lang="ts">
import { Mousewheel } from "swiper/modules";
import "swiper/swiper-bundle.css";
import { Swiper, SwiperSlide } from "swiper/vue";
import { catalogCssImageUrl } from "@kingsway/video-catalog";
import PcSwiperController from "~/components/slide/swiper-controller/pc-swiper-controller.vue";
import PcVideoItem from "~/components/slide/video-item/pc-video-item.vue";
import MobileVideoItem from "~/components/slide/video-item/mobile-video-item.vue";
import { KvIconClose } from "~/components/component-icons/map";
import type { VideoBasicInfo } from "~/interface/video";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { emitFunc } from "~/utils/vue-utils/emit-utils";
import MobileSwiperTips from "~/components/slide/swiper-tips/mobile-swiper-tips.vue";
import MobilePopup from "~/components/common/mobile-popup/mobile-popup.vue";
import { useVideoSlide } from "~/views/slide-page/hooks/use-video-slide";

const props = defineProps({
  /** 是否显示预览 */
  isVisible: PropUtils.bool.def(false),
  /** 视频列表 */
  videoList: PropUtils.array<VideoBasicInfo>().def([]),
  /** 当前视频索引 */
  currentIndex: PropUtils.number.def(0),
});

const emit = defineEmits({
  close: emitFunc<void>(),
  loadMore: emitFunc<void>(),
});

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);

const { hideTips } = useVideoSlide();
const moreVisible = ref(false);

// 页面滚动锁定处理
let previousBodyOverflow: string | null = null;
let previousBodyPaddingRight: string | null = null;

function getScrollbarWidth(): number {
  if (typeof window === "undefined") {
    return 0;
  }
  return window.innerWidth - document.documentElement.clientWidth;
}

function lockBodyScroll() {
  if (typeof document === "undefined") {
    return;
  }
  // already locked
  if (previousBodyOverflow !== null) {
    return;
  }

  const body = document.body;
  previousBodyOverflow = body.style.overflow || "";
  previousBodyPaddingRight = body.style.paddingRight || "";

  const scrollbarWidth = getScrollbarWidth();
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${scrollbarWidth}px`;
  }
  body.style.overflow = "hidden";
}

function unlockBodyScroll() {
  if (typeof document === "undefined") {
    return;
  }
  // not locked
  if (previousBodyOverflow === null) {
    return;
  }

  const body = document.body;
  body.style.overflow = previousBodyOverflow;
  body.style.paddingRight = previousBodyPaddingRight || "";

  previousBodyOverflow = null;
  previousBodyPaddingRight = null;
}

watch(
  () => props.isVisible,
  (visible) => {
    if (visible) {
      lockBodyScroll();
    } else {
      unlockBodyScroll();
    }
  },
  { immediate: true },
);

// Swiper 实例引用
const swiperRef = ref();

// 当前激活索引
const activeIndex = ref(props.currentIndex);

// 禁用状态计算
const prevDisabled = computed(() => {
  return activeIndex.value <= 0;
});

const nextDisabled = computed(() => {
  return activeIndex.value >= props.videoList.length - 1;
});

// 滑动控制函数
function toPrevSlide() {
  if (prevDisabled.value) {
    return;
  }
  if (swiperRef.value && typeof swiperRef.value.slidePrev === "function") {
    swiperRef.value.slidePrev();
  }
}

function toNextSlide() {
  if (nextDisabled.value) {
    return;
  }
  if (swiperRef.value && typeof swiperRef.value.slideNext === "function") {
    swiperRef.value.slideNext();
  }
}

// Swiper 初始化
function onSwiper(swiper: any) {
  swiperRef.value = swiper;
}

// Swiper 事件处理
function onActiveIndexChange(index: number) {
  activeIndex.value = index;
}

function onSlideChange() {
  // 如果快到末尾，触发 loadMore 加载更新 videoList 列表
  const preLoadMore = 4;
  if (props.videoList.length < activeIndex.value + preLoadMore) {
    emit("loadMore");
  }
}

// 监听当前索引变化，同步到 Swiper
watch(
  () => props.currentIndex,
  (newIndex) => {
    if (newIndex !== activeIndex.value) {
      activeIndex.value = newIndex;
    }
  },
);

// 处理关闭
function handleClose() {
  moreVisible.value = false;
  emit("close");
}

// 处理遮罩层点击
function handleOverlayClick() {
  handleClose();
}

const currentVideoTitle = computed(
  () => props.videoList[activeIndex.value]?.title || "",
);

const currentThumbCss = computed(() =>
  catalogCssImageUrl(
    props.videoList[activeIndex.value]?.thumbnailUrl,
    "stage",
    layoutResponse.value === LayoutResponse.Mini ? "mobile" : "desktop",
  ),
);

function onClickDescription() {
  moreVisible.value = true;
}

// 键盘事件处理
function handleKeydown(event: KeyboardEvent) {
  if (!props.isVisible) {
    return;
  }

  switch (event.key) {
    case "ArrowUp":
      event.preventDefault();
      toPrevSlide();
      break;
    case "ArrowDown":
      event.preventDefault();
      toNextSlide();
      break;
    case "Escape":
      event.preventDefault();
      handleClose();
      break;
  }
}

// 监听键盘事件
onMounted(() => {
  document.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener("keydown", handleKeydown);
  unlockBodyScroll();
});
</script>

<style lang="scss" scoped>
.c-video-preview-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  background-color: rgb(0 0 0 / 80%);
  z-index: 4000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.c-video-preview-overlay__content {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.c-video-preview-overlay__player {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.c-video-preview-overlay__player-container {
  position: relative;
  width: min(90%, 1200px, calc((100vh - 96px) * 16 / 9));
  height: auto;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 8px;
  background: #000;
}

.c-video-preview-overlay__blur {
  display: none;
  position: absolute;
  inset: -24px;
  z-index: 0;
  background: #000 center / cover no-repeat;
  filter: blur(28px);
  transform: scale(1.12);
  pointer-events: none;
}

.c-video-preview-overlay__player-container:has(:deep(.kplayer--pc[data-layout="vertical"])) {
  background: transparent;

  .c-video-preview-overlay__blur {
    display: block;
  }

  :deep(.kplayer),
  :deep(.kplayer-container),
  :deep(.kplayer-video-wrap),
  :deep(.kwplayer-video-fullscreen) {
    background: transparent !important;
  }

  :deep(.kplayer-video-wrap__bg) {
    display: none !important;
  }

  :deep(video) {
    object-fit: contain !important;
  }
}

.g-layout--mini {
  .c-video-preview-overlay {
    background-color: #000;
  }

  .c-video-preview-overlay__player-container {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    aspect-ratio: auto;
    border-radius: 0;
  }
}

.c-video-preview-overlay__swiper {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.c-video-preview-overlay__swiper :deep(.swiper-wrapper),
.c-video-preview-overlay__swiper :deep(.swiper-slide) {
  height: 100%;
}

.c-video-preview-overlay__player-container :deep(.kplayer) {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  aspect-ratio: auto !important;
}

.c-video-preview-overlay__player-container :deep(.kwplayer-control--pc) {
  transform: none !important;
}

.c-video-preview-overlay__player-container :deep(.kwplayer-control__progress),
.c-video-preview-overlay__player-container :deep(.kwplayer-control__bottom) {
  opacity: 1 !important;
  visibility: visible !important;
}

.c-video-preview-overlay__player-container :deep(.kwplayer-control__bottom) {
  display: flex !important;
  height: 48px !important;
}

.c-video-preview-overlay__controller {
  right: 20px;
  top: 50%;
  z-index: 10;
  margin-left: 20px;
  transform: translateY(50%);
}

.c-video-preview-overlay__controller :deep(.c-pc-video-swiper-controller) {
  position: static;
  left: auto;
  margin-left: 0;
}

.c-video-preview-overlay__close {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 40px;
  height: 40px;
  border: none;
  background-color: rgb(0 0 0 / 50%);
  color: white;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  transition: background-color 0.3s;
  z-index: 1000;

  &:hover {
    background-color: rgb(0 0 0 / 70%);
  }
}

.c-video-preview-overlay__more {
  padding: 0 16px;
}

.c-video-preview-overlay__more-title {
  font-size: 14px;
  font-weight: bold;
  line-height: 22px;
  color: #100146;
}

.p-mobile-video-layout {
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: #100146;
  position: absolute;
  top: 0;
  left: 0;

  :deep(.kplayer--mobile[data-layout="horizontal"]) {
    $margin-top: -20%;

    background-color: transparent !important;

    .kplayer-video-wrap,
    .kplayer-state-wrap,
    .kwplayer-video-fullscreen {
      margin-top: $margin-top;
      background: transparent !important;
    }

    .kplayer-video-wrap__bg {
      display: none !important;
    }

    .kplayer-poster {
      margin-top: $margin-top;
      bottom: initial;
      height: 100%;
      object-fit: contain;
    }

    video {
      object-fit: contain !important;
    }
  }

  .c-video-preview-overlay__player-container:has(:deep(.kplayer--mobile[data-layout="horizontal"])) {
    background: transparent !important;

    .c-video-preview-overlay__blur {
      display: block;
    }
  }

  :deep(.kplayer--mobile[data-layout="vertical"]) {
    .kplayer-video-wrap video {
      object-fit: cover;
    }

    .kplayer-poster {
      background-size: cover;
    }
  }

  .c-video-preview-overlay__player {
    width: 100% !important;
    height: 100% !important;
    max-width: 100% !important;
    background: #000 !important;
  }

  .c-video-preview-overlay__close {
    left: 12px;
  }

  .c-video-preview-overlay__player-container {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    aspect-ratio: auto;
    border-radius: 0;
  }

  .c-video-preview-overlay__content {
    padding: 0;
  }
}

:deep(.kplayer--pc[data-ctrl-hidden="true"]) {
  .kwplayer-control__top {
    display: none !important;
  }
}
</style>
