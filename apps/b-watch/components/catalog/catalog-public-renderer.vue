<template>
  <div
    class="c-catalog-public-renderer"
    :class="`is-${device}`"
  >
    <CatalogPageView
      v-if="content"
      :content="content"
      :device="device"
      :series-entry-by-page-id="seriesEntryByPageId"
    >
      <template #video="{ block, video, index }">
        <url-nuxt-link
          v-if="block.kind === 'series_video' && videoDetailRoute(video)"
          class="kvc-video-hit"
          :to="videoDetailRoute(video)!"
          :target="device === 'desktop' ? '_blank' : undefined"
        />
        <button
          v-else
          type="button"
          class="kvc-video-hit"
          @click="openVideoPopup(block, index)"
        >
          <catalog-card-hover-player
            v-if="device === 'desktop'"
            :video-id="video.id"
            :play-url="video.playUrl || ''"
            :cover="video.url"
            :video-name="video.name"
            :ratio="block.videoRatio === '9:16' ? '9:16' : '16:9'"
            :video-width="video.width"
            :video-height="video.height"
          />
        </button>
      </template>
      <template #series-entry-view-all="{ block }">
        <url-nuxt-link
          v-if="seriesEntryRoute(block)"
          class="kvc-series-entry__viewall"
          :to="seriesEntryRoute(block)!"
        >
          {{ $t("category.all") }}
          <svg
            class="kvc-series-entry__viewall-icon"
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M6.47 3.47a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1 0 1.06l-4 4a.75.75 0 1 1-1.06-1.06L9.94 8 6.47 4.53a.75.75 0 0 1 0-1.06Z"
            />
          </svg>
        </url-nuxt-link>
      </template>
    </CatalogPageView>

    <video-preview-overlay
      v-if="overlayVisible"
      :is-visible="overlayVisible"
      :video-list="overlayVideos"
      :current-index="overlayIndex"
      @close="overlayVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import {
  isCatalogLibraryVideoId,
  type CatalogDevice,
  type ContactSettings,
  type MediaItem,
  type PageBlock,
  type PageContentDocument,
} from "@kingsway/video-catalog";
import "@kingsway/video-catalog/render/style.css";
import { CATALOG_PLAYER_CONTACTS_KEY } from "~/hooks/business/use-catalog-player-contacts";
import { type PublicCatalogPageSummary } from "~/hooks/business/use-video-catalog-public";
import type { VideoBasicInfo } from "~/interface/video";
import { RouterName } from "~/router/router-name";
import { LayoutResponse } from "~/stores/use-layout-store";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { getRouterConfig } from "~/views/video-page/hooks/use-video-page-router";

const CatalogPageView = defineAsyncComponent(() =>
  import("@kingsway/video-catalog/render/page").then((mod) => mod.CatalogPageView),
);
const CatalogCardHoverPlayer = defineAsyncComponent(
  () => import("~/components/catalog/catalog-card-hover-player.vue"),
);
const VideoPreviewOverlay = defineAsyncComponent(
  () => import("~/components/preview/video-preview-overlay.vue"),
);

const props = defineProps({
  content: PropUtils.object<PageContentDocument>().isRequired,
  pageId: PropUtils.oneOfType<string | number>([String, Number]),
  catalogId: PropUtils.oneOfType<string | number>([String, Number]),
  pages: PropUtils.array<PublicCatalogPageSummary>().def([]),
  /** 可选：首页 series_entry 内联目标页 series_video */
  seriesEntryByPageId: PropUtils.object<Record<string, PageBlock>>().def({}),
  contacts: PropUtils.object<ContactSettings>(),
});

const catalogPlayerContacts = computed(() => props.contacts ?? null);
provide(CATALOG_PLAYER_CONTACTS_KEY, catalogPlayerContacts);

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const device = computed<CatalogDevice>(() => {
  // iPhone 横屏宽度常 > 750，不能因此切成 PC 16:9，否则一屏铺不满、整页跟着滑。
  if (isMobile.value || layoutResponse.value === LayoutResponse.Mini) {
    return "mobile";
  }
  return "desktop";
});

const overlayVisible = ref(false);
const overlayIndex = ref(0);
const overlayVideos = ref<VideoBasicInfo[]>([]);
provide("catalogOverlayOpen", overlayVisible);

const pageById = computed(() => {
  const map = new Map<string, PublicCatalogPageSummary>();
  for (const page of props.pages || []) {
    if (page?.pageId != null) {
      map.set(String(page.pageId), page);
    }
  }
  return map;
});

function videoLinkName(video: MediaItem) {
  return video.linkName || video.id;
}

function toOverlayVideo(video: MediaItem): VideoBasicInfo {
  return {
    videoId: video.id,
    title: video.name.replace(/\.\w+$/, ""),
    duration: video.duration != null ? String(video.duration) : "",
    thumbnailUrl: video.url,
    linkName: videoLinkName(video),
  };
}

function videoDetailRoute(video: MediaItem) {
  if (!isCatalogLibraryVideoId(video.id)) return null;
  const routerConfig = getRouterConfig({ linkName: videoLinkName(video) });
  return {
    name: routerConfig.name,
    params: routerConfig.params,
  };
}

function openVideoPopup(block: PageBlock, index: number) {
  const list = (block.videos || []).filter((item) => isCatalogLibraryVideoId(item.id));
  if (!list.length) return;
  const clicked = block.videos?.[index];
  const mapped = list.map(toOverlayVideo);
  const start = clicked
    ? Math.max(
        0,
        mapped.findIndex((item) => item.videoId === clicked.id),
      )
    : 0;
  overlayVideos.value = mapped;
  overlayIndex.value = start;
  overlayVisible.value = true;
}

function seriesEntryRoute(block: PageBlock) {
  const page = pageById.value.get(String(block.seriesEntryPageId || ""));
  if (!page?.slug) {
    return null;
  }
  return {
    name: RouterName.CategoryPage,
    params: { categoryId: page.slug },
  };
}
</script>

<style lang="scss">
.c-catalog-public-renderer {
  width: 100%;
}

.c-catalog-public-renderer .kvc-video-hit {
  position: absolute;
  inset: 0;
  z-index: 10;
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
}
</style>
