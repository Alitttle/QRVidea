<template>
  <div class="p-mobile-video-layout">
    <!-- <mobile-player @click-description="showPopup" /> -->
    <mobile-swiper 
      @click-description="showPopup" 
      @active-video-change="handleActiveVideoChange"
    />
    <video-watch-stats overlay />

  </div>

  <mobile-popup v-if="popupMounted" v-model:visible="visible" height="75%">
    <div class="p-mobile-video-layout__popup">
      <div class="p-mobile-video-layout__title">{{ videoTitle }}</div>
      <cta-button class="p-mobile-video-layout__cta-button" />
      <div
        v-if="videoDescription"
        class="p-mobile-video-layout__description"
      >
        <SafeHtml :html="videoDescription" />
      </div>
      <a
        v-if="videoPdfUrl"
        class="p-mobile-video-layout__related-doc"
        :href="videoPdfUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span class="p-mobile-video-layout__related-doc-label">
          {{ $t("video.relatedDoc") }}
        </span>
        <span class="p-mobile-video-layout__related-doc-title">
          {{ videoPdfTitle || $t("video.relatedDoc") }}
        </span>
      </a>
      <div
        v-if="!hasMoreBody"
        class="p-mobile-video-layout__empty"
      >
        {{ $t("common.noData") }}
      </div>
      <div
        v-if="seoPage?.isOpenSummary || seoPage?.isOpenTranscription"
        class="p-mobile-video-layout__tabs"
      >
        <div
          v-if="seoPage?.isOpenSummary"
          class="p-mobile-video-layout__tab-item"
          :class="{
            'is-active': currentTab === 'summary',
          }"
          @click="currentTab = 'summary'"
        >
          {{ $t("video.summary") }}
        </div>
        <div
          v-if="seoPage?.isOpenTranscription"
          class="p-mobile-video-layout__tab-item"
          :class="{
            'is-active': currentTab === 'transcript',
          }"
          @click="currentTab = 'transcript'"
        >
          {{ $t("video.transcript") }}
        </div>
      </div>

      <mobile-summary v-if="currentTab === 'summary'" />

      <div
        v-if="currentTab === 'transcript'"
        class="p-mobile-video-layout__transcript"
      >
        <transcription-list />
      </div>
    </div>
  </mobile-popup>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from "vue";
import MobileSwiper from "./mobile-swiper.vue";
import VideoWatchStats from "~/components/video/video-watch-stats.vue";
import { hasWatchMoreBody } from "./watch-more-content";

// 描述弹窗（含简介/字幕/CTA）初始隐藏，异步化以移出首屏 JS/CSS 关键路径
const MobilePopup = defineAsyncComponent(
  () => import("~/components/common/mobile-popup/mobile-popup.vue"),
);

// 简介/字幕/CTA 仅在用户点开描述弹窗后才渲染，异步化以移出首屏 JS/CSS 关键路径
const MobileSummary = defineAsyncComponent(
  () => import("~/components/video/video-summary/mobile-summary.vue"),
);
const TranscriptionList = defineAsyncComponent(
  () => import("~/components/video/transcription/transcription-list.vue"),
);
const CtaButton = defineAsyncComponent(
  () => import("~/components/video/video-cta/cta-button.vue"),
);

const emit = defineEmits({
  'active-video-change': (_title: string) => true,
});

const videoStore = useVideoStore();
const { videoTitle, videoDescription, videoPdfUrl, videoPdfTitle, seoPage } =
  storeToRefs(videoStore);

const hasMoreBody = computed(() =>
  hasWatchMoreBody({
    description: videoDescription.value,
    pdfUrl: videoPdfUrl.value,
    isOpenSummary: seoPage.value?.isOpenSummary,
    isOpenTranscription: seoPage.value?.isOpenTranscription,
  }),
);

function handleActiveVideoChange(title: string) {
  emit('active-video-change', title);
}

const visible = ref(false);

// 弹窗首次打开后才挂载，确保其组件与样式不进入首屏 SSR / 渲染阻塞关键路径
const popupMounted = ref(false);

const currentTab = ref("");

async function showPopup() {
  if (seoPage.value?.isOpenSummary) {
    currentTab.value = "summary";
  } else if (seoPage.value?.isOpenTranscription) {
    currentTab.value = "transcript";
  }

  popupMounted.value = true;
  visible.value = true;
}
</script>

<style lang="scss">
@use "./mobile-watch-critical";

html:has(.p-mobile-video-layout),
html:has(.p-mobile-video-layout) body {
  overflow: hidden;
  height: 100%;
}

.p-mobile-video-layout {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: #100146;
}

.p-mobile-video-layout .kplayer--mobile {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  aspect-ratio: auto !important;
}

.p-mobile-video-layout .kplayer--mobile .kplayer-video-wrap,
.p-mobile-video-layout .kplayer--mobile video,
.p-mobile-video-layout .kplayer--mobile .kplayer-poster {
  max-width: 100% !important;
  max-height: 100% !important;
}

.p-mobile-video-layout .kplayer--mobile[data-layout="horizontal"] .kplayer-video-wrap,
.p-mobile-video-layout .kplayer--mobile[data-layout="horizontal"] .kplayer-state-wrap,
.p-mobile-video-layout .kplayer--mobile[data-layout="horizontal"] .kwplayer-video-fullscreen,
.p-mobile-video-layout .kplayer--mobile[data-layout="horizontal"] .kplayer-poster {
  margin-top: 0;
}

.p-mobile-video-layout .kplayer--mobile[data-layout="horizontal"] .kplayer-video-wrap video,
.p-mobile-video-layout .kplayer--mobile[data-layout="horizontal"] .kplayer-poster {
  object-fit: contain;
  object-position: center;
  width: 100%;
  height: 100%;
}

.p-mobile-video-layout .kplayer--mobile[data-layout="vertical"] .kplayer-video-wrap,
.p-mobile-video-layout .kplayer--mobile[data-layout="vertical"] .kplayer-video-wrap video,
.p-mobile-video-layout .kplayer--mobile[data-layout="vertical"] .kplayer-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.p-mobile-video-layout__popup {
  padding: 0 16px;
}

.p-mobile-video-layout__title {
  font-size: 14px;
  font-weight: bold;
  line-height: 18px;
}

.p-mobile-video-layout__description {
  margin-top: 8px;
  font-size: 12px;
  line-height: 18px;
  color: rgba(#100146, 0.6);
  white-space: pre-wrap;
  word-break: break-word;
}

.p-mobile-video-layout__related-doc {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 16px;
  padding: 12px;
  background: #fff;
  border-radius: 8px;
  text-decoration: none;
}

.p-mobile-video-layout__related-doc-label {
  font-size: 12px;
  line-height: 18px;
  color: rgba(#100146, 0.6);
}

.p-mobile-video-layout__related-doc-title {
  font-size: 14px;
  font-weight: bold;
  line-height: 20px;
  color: #5c00cb;
  word-break: break-word;
}

.p-mobile-video-layout__empty {
  margin-top: 16px;
  font-size: 12px;
  line-height: 18px;
  color: rgba(#100146, 0.6);
  text-align: center;
}

.p-mobile-video-layout__tabs {
  display: flex;
  margin-top: 16px;
}

.p-mobile-video-layout__tab-item {
  position: relative;
  height: 24px;
  padding: 0 8px;
  margin-right: 8px;
  margin-bottom: 16px;
  font-size: 12px;
  line-height: 24px;
  color: rgba(#100146, 0.6);
  text-align: center;

  &.is-active {
    color: #5c00cb;

    &::after {
      position: absolute;
      top: 100%;
      left: 50%;
      width: 32px;
      height: 4px;
      font-weight: bold;
      content: "";
      background: #5c00cb;
      border-radius: 2px;
      transform: translateX(-50%);
    }
  }
}

.p-mobile-video-layout__transcript {
  padding: 8px 0;
  background: #fff;
}

.p-mobile-video-layout__cta-button {
  min-width: 60px;
  max-width: 130px;
  width: fit-content;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 6px;
}
</style>
