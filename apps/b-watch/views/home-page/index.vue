<template>
  <page-container>
    <!-- schemaVersion===1：SSOT CatalogPageView 旁路；绝不回退旧 channel-header -->
    <div v-if="useCatalogHome" class="p-home-page p-home-page--catalog">
      <catalog-public-shell
        :shell="catalogShell || undefined"
        :pages="catalogPages"
        :show-navigation="catalogShowNavigation"
        :show-footer="catalogShowFooter"
        :page-bg-color="catalogPageBgColor"
      >
        <catalog-public-renderer
          v-if="catalogContent"
          :content="catalogContent"
          :page-id="catalogPageId"
          :catalog-id="catalogId"
          :pages="catalogPages"
          :series-entry-by-page-id="seriesEntryByPageId"
          :contacts="catalogShell?.contacts"
        />
      </catalog-public-shell>
    </div>

    <!-- schemaVersion===0 或接口失败：完全走现有 channel-box -->
    <div v-else-if="brandChannel" class="p-home-page">
      <!-- <div class="p-home-page__banner">
        <img :src="brandChannel.banner" alt="banner" />
      </div> -->
      <channel-header />

      <div class="g-page-container">
        <!-- 盒子列表 -->
        <channel-box-list
          v-if="firstVisibleBoxList.length > 0"
          :channel-box-list="firstVisibleBoxList"
          :has-hero-box-in-page="hasHeroBoxInPage"
          :need-load-more="false"
        />
        <channel-box-list
          v-if="showDeferredSections"
          :channel-box-list="boxList"
          :has-hero-box-in-page="hasHeroBoxInPage"
          :render-start-index="firstVisibleBoxCount"
        />

        <!-- 页脚 -->
        <channel-footer v-if="showDeferredSections" />
      </div>
    </div>
  </page-container>
</template>

<script setup lang="ts">
import CatalogPublicRenderer from "~/components/catalog/catalog-public-renderer.vue";
import CatalogPublicShell from "~/components/catalog/catalog-public-shell.vue";
import ChannelHeader from "~/components/channel/channel-header/channel-header.vue";
import PageContainer from "~/components/common/page-container/index.vue";
import ChannelBoxList from "~/components/channel/channel-box-list/channel-box-list.vue";
import ChannelFooter from "~/components/channel/channel-footer/index.vue";
import { useHomePage } from "~/hooks/business/use-home-page";
import {
  EMPTY_CATALOG_CONTENT,
  parsePublishedContent,
  resolveCatalogId,
  useVideoCatalogPublic,
  type PublicCatalogPageSummary,
} from "~/hooks/business/use-video-catalog-public";
import { useChannelSetting } from "~/components/channel/channel-setting/use-channel-setting";
import { useLocation } from "~/hooks/use-location";
import { ChannelBoxType } from "~/interface/box-type";
import type {
  CatalogShellDocument,
  PageBlock,
  PageContentDocument,
} from "@kingsway/video-catalog";

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const { checkCname } = useLocation();
const { getAddScript, patchChannelSettingFromBrandChannel, patchChannelSettingFromCatalogSite, channelSetting } =
  useChannelSetting();
const addScript = ref<any[]>([]);

const { initHomePageData, homePageData, hydrateFromCatalogSite, hydrateFromChannelSetting } =
  useHomePage(addScript);
const { shouldUseCatalogHome, fetchPublicPage } = useVideoCatalogPublic();

const useCatalogHome = ref(false);
const catalogContent = ref<PageContentDocument | null>(null);
const catalogShell = ref<CatalogShellDocument | null>(null);
const catalogPageId = ref<string | number | undefined>();
const catalogId = ref<string | number | undefined>();
const catalogPages = ref<PublicCatalogPageSummary[]>([]);
const seriesEntryByPageId = ref<Record<string, PageBlock>>({});
const catalogShowNavigation = ref(true);
const catalogShowFooter = ref(true);
const catalogPageBgColor = ref("");

const brandStore = useBrandStore();

function applyCatalogPageBg(color?: string) {
  const next = (color || "").trim();
  catalogPageBgColor.value = next;
  if (next) {
    brandStore.setBrandBgColor(next);
  }
}

async function loadSeriesEntryMap(content: PageContentDocument | null) {
  const fromHome = catalogDecision.home?.series_entry_blocks;
  if (fromHome && Object.keys(fromHome).length) {
    seriesEntryByPageId.value = fromHome;
    return;
  }
  const entries = (content?.blocks || []).filter(
    (b) => b.kind === "series_entry" && b.seriesEntryPageId,
  );
  if (!entries.length) {
    seriesEntryByPageId.value = {};
    return;
  }
  const pageById = new Map(
    (catalogPages.value || []).map((p) => [String(p.pageId), p]),
  );
  const map: Record<string, PageBlock> = {};
  await Promise.all(
    entries.map(async (entry) => {
      const pageId = String(entry.seriesEntryPageId);
      const summary = pageById.get(pageId);
      if (!summary?.slug) return;
      try {
        const page = await fetchPublicPage(summary.slug);
        const doc = parsePublishedContent(page?.published_content);
        const sv = doc?.blocks?.find((b) => b.kind === "series_video");
        if (sv) map[pageId] = sv;
      } catch {
        // ignore single page failure
      }
    }),
  );
  seriesEntryByPageId.value = map;
}

// 先软探测 catalog；失败或 schemaVersion!==1 时绝不阻断旧站
const catalogDecision = await shouldUseCatalogHome();
useCatalogHome.value = catalogDecision.useCatalog;
catalogContent.value = catalogDecision.content;
catalogShell.value = catalogDecision.shell;
catalogPageId.value = catalogDecision.home?.pageId ?? undefined;
catalogPages.value = catalogDecision.home?.pages || [];
catalogShowNavigation.value = catalogDecision.home?.showNavigation !== 0;
catalogShowFooter.value = catalogDecision.home?.showFooter !== 0;
applyCatalogPageBg(catalogDecision.home?.pageBackgroundColor);

if (useCatalogHome.value) {
  await loadSeriesEntryMap(catalogContent.value);
  catalogId.value = resolveCatalogId(
    catalogDecision.home,
    brandChannel.value,
  );
  const site = catalogDecision.home?.site;
  const siteId =
    catalogDecision.home?.brandChannelId || catalogDecision.home?.catalogId;
  try {
    if (site && siteId) {
      hydrateFromCatalogSite(site, siteId);
      patchChannelSettingFromCatalogSite(site, siteId);
    }
    const resolvedAddScript = await getAddScript({
      skipCnameCheck: true,
    });
    addScript.value = resolvedAddScript;
    if (!homePageData.value && channelSetting.value) {
      hydrateFromChannelSetting(channelSetting.value);
    }
  } catch {
    catalogId.value = resolveCatalogId(catalogDecision.home, brandChannel.value);
  }
} else {
  await checkCname();
  const homePageData = await initHomePageData(true, {
    skipCnameCheck: true,
  });

  // channel-home-page 对 v1 已返回画册 JSON；确认 v1 后只走画册壳，绝不渲染旧盒子
  if (homePageData?.brandChannel?.catalogSchemaVersion === 1) {
    const retry = await shouldUseCatalogHome(homePageData.brandChannel);
    useCatalogHome.value = true;
    catalogContent.value = retry.content || EMPTY_CATALOG_CONTENT;
    catalogShell.value = retry.shell;
    catalogPageId.value = retry.home?.pageId ?? undefined;
    catalogPages.value = retry.home?.pages || [];
    catalogShowNavigation.value = retry.home?.showNavigation !== 0;
    catalogShowFooter.value = retry.home?.showFooter !== 0;
    applyCatalogPageBg(retry.home?.pageBackgroundColor);
    catalogId.value = resolveCatalogId(retry.home, homePageData.brandChannel);
    await loadSeriesEntryMap(catalogContent.value);
  }

  patchChannelSettingFromBrandChannel(homePageData?.brandChannel);
  const resolvedAddScript = await getAddScript({
    skipCnameCheck: true,
  });
  addScript.value = resolvedAddScript;
}

const boxList = computed(() => brandChannel.value?.channelBox || []);
const firstVisibleBoxCount = computed(() => (isMobile.value ? 1 : 2));
const firstVisibleBoxList = computed(() =>
  boxList.value.slice(0, firstVisibleBoxCount.value),
);
const hasHeroBoxInPage = computed(() =>
  boxList.value.some((item) => item.type === ChannelBoxType.HeroBox),
);
const showDeferredSections = ref(false);

onMounted(() => {
  if (useCatalogHome.value) {
    return;
  }

  const show = () => {
    showDeferredSections.value = true;
  };

  if (!isMobile.value) {
    show();
    return;
  }

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(show, { timeout: 2000 });
    return;
  }

  setTimeout(show, 1200);
});
</script>

<style lang="scss">
.p-home-page--catalog {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.p-home-page--catalog .c-catalog-public-shell {
  flex: 1 1 auto;
}

.p-home-page__banner {
  width: 100%;
  max-height: 160px;
  min-height: 72px;
  aspect-ratio: 1440 / 160;
  overflow: hidden;
  position: relative;

  img {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    vertical-align: middle;
    object-fit: cover;
  }
}
</style>
