<template>
  <div class="c-mobile-video-swiper" @click="hideTips">
    <!-- <error-panel v-if="errorCode" :error-code="errorCode" /> -->
    <swiper
      class="c-mobile-video-swiper__wrap"
      direction="vertical"
      no-swiping-class="kwplayer-control"
      :touch-start-prevent-default="false"
      :touch-start-force-prevent-default="false"
      :touch-move-stop-propagation="false"
      @swiper="onSwiper"
      @active-index-change="onActiveIndexChange"
      @touch-start="hideTips"
    >
      <template v-if="albumVideos.length && isNoPrev" #wrapper-start>
        <span class="c-mobile-video-swiper__start">
          <span class="c-mobile-video-swiper__start-content">{{
            $t("slide.firstTips")
          }}</span>
        </span>
      </template>

      <template v-if="albumVideos.length && isNoNext" #wrapper-end>
        <span class="c-mobile-video-swiper__end">
          <span class="c-mobile-video-swiper__end-content">{{
            $t("slide.lastTips")
          }}</span>
        </span>
      </template>

      <swiper-slide
        v-for="(item, index) in albumVideos"
        :key="item.sourceVideoId"
        v-slot="{ isActive }"
      >
        <mobile-video-item
          :video-id="item.sourceVideoId"
          :is-active="isActive"
          :active-index="activeIndex"
          :slider-index="index"
          :title="item.sourceVideoName"
          :video-detail="item"
        />
      </swiper-slide>
    </swiper>
  </div>

  <mobile-swiper-tips v-if="albumVideos.length > 1" />
</template>

<script setup lang="ts">
import "swiper/swiper-bundle.css";
import { Swiper, SwiperSlide } from "swiper/vue";
// import ErrorPanel from './components/error-panel.vue';
import { useVideoSlide } from "./hooks/use-video-slide";
import MobileSwiperTips from "~/components/slide/swiper-tips/mobile-swiper-tips.vue";
import MobileVideoItem from "~/components/slide/video-item/mobile-video-item.vue";

const slideStore = useSlideStore();
const { albumVideos, isNoPrev, isNoNext, activeIndex } =
  storeToRefs(slideStore);

const { onActiveIndexChange, onSwiper, hideTips } = useVideoSlide();
</script>

<style lang="scss">
.c-mobile-video-swiper {
  position: absolute;
}

.c-mobile-video-swiper,
.c-mobile-video-swiper__wrap {
  width: 100%;
  height: 100%;
  background: #000 !important;

  .c-error-panel__img {
    width: 60%;
  }

  .c-error-panel__text {
    font-size: 14px;
  }
}

.c-mobile-video-swiper__start,
.c-mobile-video-swiper__end {
  position: relative;
  height: 0;
  color: #fff;
}

.c-mobile-video-swiper__start-content {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: 30px;
  line-height: 30px;
  text-align: center;
}

.c-mobile-video-swiper__end-content {
  position: absolute;
  top: 0;
  width: 100%;
  height: 30px;
  line-height: 30px;
  text-align: center;
}

</style>
