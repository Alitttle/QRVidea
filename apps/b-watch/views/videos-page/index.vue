<template>
  <page-container>
    <component
      :is="isCatalog ? CatalogPublicShell : 'div'"
      v-bind="catalogShellProps"
    >
    <channel-header v-if="showLegacyChrome" />
    <max-div>
      <div
        v-if="homePageData"
        class="p-videos"
        :class="{ 'is-catalog': isCatalog }"
      >
        <div class="g-page-container">
          <section-list
            v-if="classifyId && defaultVideoData"
            class="p-videos__section-list"
            :title="$t('homeTab.videos')"
            mini-concise
          >
            <sort-switch v-model:sort-type="sortType" />

            <video-column
              ref="videoColumnRef"
              :classify-id="classifyId"
              :classify-type="classifyType"
              :default-list="defaultVideoData.list"
              :default-no-more="defaultVideoData.list.length < pageSize"
              default-layout-type="grid"
              :sort-type="sortType"
              :page-size="pageSize"
              ratio="16:9"
              @request-callback="checkScrollVisible"
            />
          </section-list>
        </div>
      </div>
    </max-div>
    </component>
  </page-container>
</template>

<script setup lang="ts">
import CatalogPublicShell from "~/components/catalog/catalog-public-shell.vue";
import ChannelHeader from "~/components/channel/channel-header/channel-header.vue";
import { useCatalogPublicSiteQuery } from "~/hooks/business/use-catalog-public-site";
import { useChannelSetting } from "~/components/channel/channel-setting/use-channel-setting";
import PageContainer from "~/components/common/page-container/index.vue";
import SectionList from "~/components/common/section-list/index.vue";
import SortSwitch from "~/components/common/sort-switch/sort-switch.vue";
import type { SortType } from "~/components/common/sort-switch/types";
import VideoColumn from "~/components/video/video-column/video-column.vue";
import { useHomePage } from "~/hooks/business/use-home-page";
import { useLocation } from "~/hooks/use-location";
import type { ListResponse } from "~/hooks/use-pagination/use-offset-list";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import { useWindowScroll } from "~/hooks/use-window/use-window-scroll";
import { ClassifyType } from "~/interface/classify";
import type { VideoBasicInfo } from "~/interface/video";
import { debugLogger } from "~/utils/logger";
import MaxDiv from "~/components/max-div/index.vue";

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

const { checkCname } = useLocation();

const { getAddScript, patchChannelSettingFromBrandChannel, patchChannelSettingFromCatalogSite } =
  useChannelSetting();
const addScript = ref<any[]>([]);

const { homePageData, initHomePageData, hydrateFromCatalogSite } =
  useHomePage(addScript);

const { getProjectEnv } = useProjectEnv();

const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

const classifyId = computed(() => brandChannel.value?.brandChannelId);

const classifyType = ref(ClassifyType.ChannelVideos);

const sortType = ref<SortType>("curated");

const pageSize = ref(12);

const catalogSite = await useCatalogPublicSiteQuery();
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

if (catalogSite.value.isCatalog && catalogSite.value.site && catalogSite.value.brandChannelId) {
  hydrateFromCatalogSite(
    catalogSite.value.site,
    catalogSite.value.brandChannelId,
  );
  patchChannelSettingFromCatalogSite(
    catalogSite.value.site,
    catalogSite.value.brandChannelId,
  );
} else {
  const resolvedHomePageData = await initHomePageData();
  patchChannelSettingFromBrandChannel(resolvedHomePageData?.brandChannel);
}
addScript.value = await getAddScript({
  skipCnameCheck: true,
});

const { data: defaultVideoData } = await useAsyncData(async () => {
  await checkCname();

  const { data } = await getKingswayApi().get<ListResponse<VideoBasicInfo>>(
    "/brand-channel/get-more-video-list",
    {
      params: {
        classifyId: classifyId.value,
        classifyType: classifyType.value,
        size: pageSize.value,
        sortType: sortType.value,
      },
      catchError: true,
    },
  );
  debugLogger("defaultVideoData", data);
  return data;
});

const videoColumnRef = ref<InstanceType<typeof VideoColumn>>();

const { checkScrollVisible } = useWindowScroll(
  () => {
    videoColumnRef.value?.getNextList();
  },
  {
    nearBottom: true,
  },
);
</script>

<style lang="scss">
.p-videos {
  .c-section-list {
    margin-top: 0;
  }

  &.is-catalog .g-page-container {
    padding-top: 24px;
  }
}
</style>
