<template>
  <div
    class="c-pc-video-swiper"
    :class="{
      'c-pc-video-swiper--iframe': isIframe && !isEmbed,
      'c-pc-video-swiper--embed': isEmbed,
    }"
  >
    <channel-header v-if="!isIframe && showLegacyChrome" background="none" />

    <div class="c-pc-video-swiper-body">
      <div ref="containerRef" class="c-pc-video-swiper-body-container">
        <div class="video-player-wrap" :style="containerStyles">
          <div class="c-pc-video-swiper-body-inner" @wheel="onWheel">
            <!-- <error-panel v-if="errorCode" :error-code="errorCode" /> -->
            <swiper
              ref="swiperRef"
              class="c-pc-video-swiper__wrap"
              direction="vertical"
              :modules="[Mousewheel]"
              :mousewheel="true"
              no-swiping-class="kwplayer-control"
              @swiper="onSwiper"
              @active-index-change="onActiveIndexChange"
              @touch-start="hideTips"
              @slide-change="hideTips"
            >
              <template v-if="albumVideos.length && isNoPrev" #wrapper-start>
                <span class="c-pc-video-swiper__start">
                  <span class="c-pc-video-swiper__start-content">{{ $t('slide.firstTips') }}</span>
                </span>
              </template>

              <template v-if="albumVideos.length && isNoNext" #wrapper-end>
                <span class="c-pc-video-swiper__end">
                  <span class="c-pc-video-swiper__end-content">{{ $t('slide.lastTips') }}</span>
                </span>
              </template>

              <swiper-slide
                v-for="(item, index) in albumVideos"
                :key="item.sourceVideoId"
                v-slot="{ isActive }"
              >
                <pc-video-item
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

          <pc-swiper-controller
            v-if="albumVideos.length"
            :prev-disabled="prevDisabled"
            :next-disabled="nextDisabled"
            @to-prev="toPrevSlide"
            @to-next="toNextSlide"
          />
        </div>
      </div>
    </div>
  </div>

  <pc-swiper-tips />
</template>

<script setup lang="ts">
import { Mousewheel } from 'swiper/modules';
import 'swiper/swiper-bundle.css';
import { Swiper, SwiperSlide } from 'swiper/vue';
import { useVideoSlide } from './hooks/use-video-slide';
import ChannelHeader from '~/components/channel/channel-header/channel-header.vue';
import { useCatalogPublicSiteQuery } from '~/hooks/business/use-catalog-public-site';
import PcVideoItem from '~/components/slide/video-item/pc-video-item.vue';
// import ErrorPanel from '~/components/slide/error-panel/error-panel.vue';
import PcSwiperTips from '~/components/slide/swiper-tips/pc-swiper-tips.vue';
import { useWindowResize } from '~/hooks/use-window/use-window-resize';
import PcSwiperController from '~/components/slide/swiper-controller/pc-swiper-controller.vue';

const browserStore = useBrowserStore();
const { isIframe } = storeToRefs(browserStore);

const catalogSite = await useCatalogPublicSiteQuery();
const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);
const isCatalog = computed(
  () =>
    catalogSite.value.isCatalog ||
    brandChannel.value?.catalogSchemaVersion === 1,
);
const showLegacyChrome = computed(
  () =>
    !isCatalog.value &&
    (catalogSite.value.resolved || brandChannel.value?.catalogSchemaVersion === 0),
);

const slideStore = useSlideStore();
const { isEmbed, albumVideos, isNoPrev, isNoNext, activeIndex } = storeToRefs(slideStore);

const containerRef = ref<HTMLDivElement>()
const containerStyles = ref<Record<string, string>>({});

const handleResize = () => {
  if (!containerRef.value) return
  const { width, height } = containerRef.value.getBoundingClientRect();
  const fullHeight = width / height >= 16 / 9

  let renderWidth = fullHeight ? `${(height * 16) / 9}px` : `${width}px`;
  let renderHeight = fullHeight ? `${height}px` : `${(width * 9) / 16}px`;

  if (isIframe.value && !isEmbed.value) {
    renderWidth = '100%';
    renderHeight = '100%';
  }

  containerStyles.value = {
    width: renderWidth,
    height: renderHeight,
  }
}

useWindowResize(handleResize, {
  autoCallback: true,
});

const {
  onActiveIndexChange,
  prevDisabled,
  nextDisabled,
  onSwiper,
  hideTips,
  toPrevSlide,
  toNextSlide,
  onWheel,
} = useVideoSlide();
</script>

<style lang="scss">
.c-pc-video-swiper {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  position: absolute;
}

.c-pc-video-swiper-body {
  box-sizing: border-box;
  display: flex;
  flex: 1;
  padding: 0 68px 68px;
  overflow: hidden;
}

.c-pc-video-swiper-body-container {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.video-player-wrap {
  position: relative;
  flex-shrink: 0;
}

.c-pc-video-swiper-body-inner {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;

  // background-color: rgb(105 20 207 / 60%);
  border-radius: 8px;
}

.c-pc-video-swiper__wrap {
  width: 100%;
  height: 100%;
}

.c-pc-video-swiper__start,
.c-pc-video-swiper__end {
  position: relative;
  height: 0;
  color: #fff
}

.c-pc-video-swiper__start-content {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: 40px;
  line-height: 40px;
  text-align: center;
}

.c-pc-video-swiper__end-content {
  position: absolute;
  top: 0;
  width: 100%;
  height: 30px;
  line-height: 30px;
  text-align: center;
}

.c-pc-video-swiper-controller--light {
  background-color: rgba(#000, 0.2);
}

@media screen and (width <= 768px) {
  .c-pc-video-swiper-body-container {
    padding: 0;
  }
}

.c-pc-video-swiper--iframe {
  .c-pc-video-swiper-body {
    padding: 0;
  }

  .c-pc-video-item__wrap {
    height: 100%;
    aspect-ratio: initial;
  }

  video {
    background: #3a0080;
  }
}

.c-pc-video-swiper--embed {
  .c-pc-video-swiper-body {
    padding-top: 0;
    padding-bottom: 0;
  }
}
</style>
