<template>
  <component
    :is="isCatalog ? CatalogPublicShell : 'div'"
    v-bind="catalogShellProps"
    :class="{ 'p-pc-video-layout-page': !isCatalog }"
  >
    <channel-header v-if="showLegacyChrome" show-lang-switch />
    <max-div class="p-pc-video-layout-page__content">
      <div
        v-if="videoDetail"
        class="p-pc-video-layout"
        :class="{ 'is-catalog': isCatalog }"
      >
        <div class="g-page-container p-pc-video-layout__body">
          <div class="p-pc-video-layout__body-main">
            <div class="p-pc-video-layout__player-section">
              <div class="p-pc-video-layout__player-wrap">
                <pc-player />
              </div>
              <div class="p-pc-video-layout__player-info">
                <div class="p-pc-video-layout__player-info-top">
                  <h1 class="p-pc-video-layout__player-title g-multi-truncate">
                    {{ videoTitle }}
                  </h1>
                  <cta-button />
                </div>
                <video-watch-stats />
                <description-text
                  v-if="videoDescription"
                  class="p-pc-video-layout__player-description"
                  :content="videoDescription"
                  :clamp-lines="3"
                />
              </div>
            </div>

            <pc-summary />

            <!-- 字幕预览 -->
            <div
              v-if="seoPage?.isOpenTranscription"
              class="p-pc-video-layout__transcript p-pc-video-layout__container"
            >
              <div class="p-pc-video-layout__container-title">
                {{ $t("video.transcript") }}
              </div>

              <transcription-list />
            </div>
          </div>
        </div>
      </div>
    </max-div>
    <div v-if="showLegacyChrome" class="p-pc-video-layout__footer">
      <channel-footer />
    </div>
  </component>
</template>

<script setup lang="ts">
const CatalogPublicShell = defineAsyncComponent(
  () => import("~/components/catalog/catalog-public-shell.vue"),
);
import ChannelHeader from "~/components/channel/channel-header/channel-header.vue";
import CtaButton from "~/components/video/video-cta/cta-button.vue";
import PcSummary from "~/components/video/video-summary/pc-summary.vue";
import PcPlayer from "~/components/video/video-player/pc-player.vue";
import TranscriptionList from "~/components/video/transcription/transcription-list.vue";
import MaxDiv from "~/components/max-div/index.vue";
import ChannelFooter from "~/components/channel/channel-footer/index.vue";
import VideoWatchStats from "~/components/video/video-watch-stats.vue";
import DescriptionText from "~/components/common/description/index.vue";
import { useCatalogPublicSiteQuery } from "~/hooks/business/use-catalog-public-site";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  brandShell: PropUtils.bool.def(false),
});

const videoStore = useVideoStore();
const { videoDetail, videoTitle, videoDescription, seoPage } =
  storeToRefs(videoStore);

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
    !props.brandShell &&
    !isCatalog.value &&
    (catalogSite.value.resolved ||
      brandChannel.value?.catalogSchemaVersion === 0),
);
const catalogShellProps = computed(() =>
  isCatalog.value
    ? {
        shell: catalogSite.value.shell || undefined,
        pages: catalogSite.value.pages,
        showNavigation: catalogSite.value.showNavigation,
        showFooter: catalogSite.value.showFooter,
      }
    : {},
);
</script>

<style lang="scss">
.p-pc-video-layout-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.p-pc-video-layout-page__content {
  flex: 1;
}

.p-pc-video-layout {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  color: #100146;
  padding-top: 86px;

  &.is-catalog {
    padding-top: 16px;
  }
}

@media (min-width: 1280px) {
  .p-pc-video-layout {
    min-width: 1280px;
  }
}

.p-pc-video-layout__body {
  padding-top: 16px !important;
  display: flex;
  justify-content: center;
  position: relative;
  z-index: 10;
}

.p-pc-video-layout__body-main {
  width: 100%;
  max-width: 960px;
}

.p-pc-video-layout__player-section {
  overflow: hidden;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 0 32px 0 rgb(0 0 0 / 8%);
}

.p-pc-video-layout__player-wrap {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #ccc;
}

.p-pc-video-layout__player-info {
  padding: 16px;
}

.p-pc-video-layout__player-info .video-watch-stats {
  margin-top: 8px;
}

.p-pc-video-layout__player-info-top {
  display: flex;
  align-items: center;
  height: 40px;
}

.p-pc-video-layout__player-title {
  --line-clamp: 1;

  flex: 1;
  font-size: 18px;
  font-weight: bold;
  word-break: break-word;
  margin: 0;
}

.p-pc-video-layout__player-description {
  margin-top: 8px;
}

.p-pc-video-layout__container {
  --horizontal-padding: 16px;
  --vertical-padding: 16px;

  box-sizing: border-box;
  background: #fff;
  border-radius: 8px;
  padding-bottom: var(--vertical-padding);
  box-shadow: 0 0 32px 0 rgb(0 0 0 / 8%);

  & + & {
    margin-top: 16px;
  }
}

.p-pc-video-layout__container-title {
  margin-top: 0;
  margin-bottom: 8px;
  font-size: 18px;
  font-weight: bold;
  line-height: 40px;
  padding-top: var(--vertical-padding);
  padding-left: var(--horizontal-padding);
  padding-right: var(--horizontal-padding);
}

.p-pc-video-layout__transcript {
  display: flex;
  flex-direction: column;
  max-height: 70vh;
  overflow: hidden;
}

.p-pc-video-layout__footer {
  margin-top: auto;
  padding-top: 64px;
}
</style>
