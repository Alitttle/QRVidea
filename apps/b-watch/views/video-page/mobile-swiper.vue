<template>
  <div class="p-mobile-video-layout__swiper">
    <swiper
      class="p-mobile-video-layout__swiper__wrap"
      direction="vertical"
      no-swiping-class="kwplayer-control"
      :allow-touch-move="swiperList.length > 1"
      :touch-start-prevent-default="false"
      :touch-start-force-prevent-default="false"
      :touch-move-stop-propagation="false"
      @swiper="setSwiper"
      @active-index-change="onActiveIndexChange"
      @touch-start="hideTips"
      @slide-change="hideTips"
    >
      <template v-if="swiperList.length" #wrapper-start>
        <span class="p-mobile-video-layout__swiper__start">
          <span class="p-mobile-video-layout__swiper__start-content">{{
            $t("slide.firstTips")
          }}</span>
        </span>
      </template>

      <template v-if="swiperList.length && isNoMore" #wrapper-end>
        <span class="p-mobile-video-layout__swiper__end">
          <span class="p-mobile-video-layout__swiper__end-content">{{
            $t("slide.lastTips")
          }}</span>
        </span>
      </template>

      <swiper-slide
        v-for="(item, index) in swiperList"
        :key="item.videoId"
        v-slot="{ isActive }"
      >
        <mobile-player-item
          :video-id="item.videoId"
          :is-active="isActive"
          :active-index="activeIndex"
          :slider-index="index"
          :title="item.title"
          :item-data="item"
          @click-description="emit('click-description')"
        />
      </swiper-slide>
    </swiper>
  </div>

  <mobile-swiper-tips v-if="swiperList.length > 1" />
</template>

<script setup lang="ts">
// 仅引入 swiper 核心样式，避免整包 swiper-bundle.css 进入首屏渲染阻塞关键路径
import "swiper/css";
import { defineAsyncComponent } from "vue";
import { Swiper, SwiperSlide } from "swiper/vue";
import { useMobileSwiper } from "./hooks/use-mobile-swiper";
import MobilePlayerItem from "~/components/video/video-player/mobile-item/mobile-player-item.vue";
import { mobilePlayerItemEmit } from "~/components/video/video-player/mobile-item/use-mobile-player-item";
import { emitter, EmitterEvents } from "~/hooks/use-event-emitter";

// 滑动提示为引导性浮层（仅多视频时出现），异步化以移出首屏渲染阻塞 CSS
const MobileSwiperTips = defineAsyncComponent(
  () => import("~/components/slide/swiper-tips/mobile-swiper-tips.vue"),
);

const emit = defineEmits({
  ...mobilePlayerItemEmit(),
  'active-video-change': (_title: string) => true,
});

const { activeIndex, onActiveIndexChange, setSwiper, swiperList, isNoMore } =
  useMobileSwiper();

function hideTips() {
  emitter.emit(EmitterEvents.SlideHideTips);
}

// 监听 activeIndex 和 swiperList 变化，更新标题
watch([activeIndex, swiperList], ([newIndex]) => {
  const currentVideo = swiperList.value[newIndex];
  if (currentVideo?.title) {
    emit('active-video-change', currentVideo.title);
  }
}, { immediate: true });
</script>

<style lang="scss">
.p-mobile-video-layout__swiper {
  width: 100%;
  height: 100%;
}

.p-mobile-video-layout__swiper__wrap {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000 !important;

  // Swiper 完成初始化前 slide 默认高度为 auto，会出现 0 高度 -> 满高的跳变，
  // 这里提前把每个 slide 固定为容器满高，消除该布局抖动（CLS）。
  .swiper-slide {
    height: 100%;
  }
}

.p-mobile-video-layout__swiper__start,
.p-mobile-video-layout__swiper__end {
  position: relative;
  height: 0;
  color: #fff;
}

.p-mobile-video-layout__swiper__start-content {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: 30px;
  line-height: 30px;
  text-align: center;
}

.p-mobile-video-layout__swiper__end-content {
  position: absolute;
  top: 0;
  width: 100%;
  height: 30px;
  line-height: 30px;
  text-align: center;
}

</style>
