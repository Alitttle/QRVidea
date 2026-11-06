<template>
  <page-container :error-data="useCatalogPage || isCatalogSite ? undefined : errorData">
    <!-- schemaVersion===1：published page 旁路（复用 /category/:slug） -->
    <div
      v-if="useCatalogPage && catalogContent"
      class="p-category-page p-category-page--catalog"
    >
      <catalog-public-shell
        :shell="catalogShell || undefined"
        :pages="catalogPages"
        :full-bleed="isCatalogSwipe"
        :show-navigation="isCatalogSwipe ? false : catalogShowNavigation"
        :show-footer="isCatalogSwipe ? false : catalogShowFooter"
        :page-bg-color="catalogPageBgColor"
      >
        <catalog-public-swipe-renderer
          v-if="isCatalogSwipe"
          :content="catalogContent"
          :page-id="catalogPageId"
          :slide-theme="catalogSlideTheme"
          :slide-accent-color="catalogSlideAccent"
          :sidebar-inquiry="catalogSidebarInquiry"
          :sidebar-whatsapp="catalogSidebarWhatsapp"
          :sidebar-share="catalogSidebarShare"
          :contacts="catalogShell?.contacts"
        />
        <catalog-public-renderer
          v-else
          :content="catalogContent"
          :page-id="catalogPageId"
          :catalog-id="catalogId"
          :pages="catalogPages"
          :contacts="catalogShell?.contacts"
        />
      </catalog-public-shell>
    </div>

    <!-- v1 站点缺页：画册壳 + 404，绝不回退旧盒子 -->
    <div
      v-else-if="isCatalogSite"
      class="p-category-page p-category-page--catalog"
    >
      <catalog-public-shell
        :shell="catalogShell || undefined"
        :pages="catalogPages"
        :show-navigation="catalogShowNavigation"
        :show-footer="catalogShowFooter"
        :page-bg-color="catalogPageBgColor"
      >
        <div class="p-category-page__missing">
          <div class="p-category-page__missing-code">404</div>
          <div class="p-category-page__missing-title">
            {{ $t('error.title404') }}
          </div>
          <div class="p-category-page__missing-desc">
            {{ $t('error.desc404') }}
          </div>
        </div>
      </catalog-public-shell>
    </div>

    <!-- 旧站 channel category -->
    <div v-else-if="categoryData" class="p-category-page">
      <channel-header />

      <div class="g-page-container">
        <!-- 顺序渲染子盒子；origin-box 用 OriginBox，其它类型按各自组件渲染 -->
        <template
          v-if="
            Array.isArray(categoryData.children) && categoryData.children.length
          "
        >
          <channel-box-list
            :channel-box-list="categoryData.children"
            :parent-box="categoryData"
          ></channel-box-list>
        </template>
        <!-- 没有children则回退为原始 origin 结构 -->
        <origin-box v-else :channel-box="categoryData" />
      </div>

      <!-- 页脚 -->
      <channel-footer />
    </div>
  </page-container>
</template>

<script setup lang="ts">
import type {
  CatalogShellDocument,
  PageContentDocument,
} from "@kingsway/video-catalog";
import CatalogPublicRenderer from "~/components/catalog/catalog-public-renderer.vue";
import CatalogPublicShell from "~/components/catalog/catalog-public-shell.vue";
import ChannelHeader from "~/components/channel/channel-header/channel-header.vue";
import PageContainer from "~/components/common/page-container/index.vue";
import OriginBox from "~/components/channel/channel-box/origin-box.vue";
import { useChannelNavigation } from "~/hooks/business/use-channel-navigation";
import {
  resolveCatalogId,
  useVideoCatalogPublic,
  type PublicCatalogPageSummary,
} from "~/hooks/business/use-video-catalog-public";
import { useHeadTag } from "~/hooks/use-head-tag";
import { useLocation } from "~/hooks/use-location";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import { useRouterParams } from "~/hooks/use-router-params";
import { useWindowScroll } from "~/hooks/use-window/use-window-scroll";
import type { ChannelCategoryInfo } from "~/interface/brand-channel";
import { RouterName } from "~/router/router-name";
import { debugLogger } from "~/utils/logger";
import ChannelBoxList from "~/components/channel/channel-box-list/channel-box-list.vue";
import ChannelFooter from "~/components/channel/channel-footer/index.vue";
import { useChannelSetting } from "~/components/channel/channel-setting/use-channel-setting";
import VideoColumn from "~/components/video/video-column/video-column.vue";

const CatalogPublicSwipeRenderer = defineAsyncComponent(
  () => import("~/components/catalog/catalog-public-swipe-renderer.vue"),
);

const brandStore = useBrandStore();
const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

const { checkCname } = useLocation();

const { getMetas, getLinks } = useHeadTag();

const { routerParams } = useRouterParams<{ categoryId: string }>();

const categoryId = computed(() => {
  return routerParams.value.categoryId;
});

const { getProjectEnv } = useProjectEnv();

const { getKingswayApi, errorData } = useAxios(useAxiosArgs(getProjectEnv));

const { shouldUseCatalogPage, parsePublishedShell } = useVideoCatalogPublic();

const useCatalogPage = ref(false);
const catalogContent = ref<PageContentDocument | null>(null);
const catalogShell = ref<CatalogShellDocument | null>(null);
const catalogPageId = ref<string | number | undefined>();
const catalogId = ref<string | number | undefined>();
const catalogPageType = ref("content_showcase");
const catalogSlideTheme = ref("dark");
const catalogSlideAccent = ref("");
const catalogSidebarInquiry = ref(false);
const catalogSidebarWhatsapp = ref(false);
const catalogSidebarShare = ref(false);
const catalogShowNavigation = ref(true);
const catalogShowFooter = ref(true);
const catalogPageBgColor = ref("");
const catalogPages = ref<PublicCatalogPageSummary[]>([]);
const isCatalogSwipe = computed(
  () => catalogPageType.value === "swipe_showcase",
);

const catalogDecision = await shouldUseCatalogPage(
  categoryId.value,
  brandChannel.value,
);

if (
  catalogDecision.schemaVersion !== 1 &&
  catalogDecision.home?.catalogSchemaVersion !== 1
) {
  await checkCname();
}

const isCatalogSite = computed(
  () =>
    useCatalogPage.value ||
    catalogDecision.schemaVersion === 1 ||
    catalogDecision.home?.catalogSchemaVersion === 1,
);

if (
  catalogDecision.schemaVersion === 1 ||
  catalogDecision.home?.catalogSchemaVersion === 1
) {
  const homeForShell = catalogDecision.home;
  catalogShell.value = parsePublishedShell(homeForShell?.published_shell);
  catalogPages.value = homeForShell?.pages || [];
  catalogShowNavigation.value = homeForShell?.showNavigation !== 0;
  catalogShowFooter.value = homeForShell?.showFooter !== 0;
  catalogPageBgColor.value = homeForShell?.pageBackgroundColor || "";
  catalogId.value = resolveCatalogId(homeForShell, brandChannel.value);
  if (catalogPageBgColor.value) {
    brandStore.setBrandBgColor(catalogPageBgColor.value);
  }
}

if (catalogDecision.useCatalog && catalogDecision.content) {
  // 历史 slug → 当前 slug 301
  if (
    catalogDecision.page?.needRedirect &&
    catalogDecision.page.redirectSlug &&
    catalogDecision.page.redirectSlug !== categoryId.value
  ) {
    await navigateTo(
      {
        name: RouterName.CategoryPage,
        params: {
          categoryId: catalogDecision.page.redirectSlug,
        },
      },
      {
        redirectCode: 301,
      },
    );
  }

  useCatalogPage.value = true;
  catalogContent.value = catalogDecision.content;
  catalogPageId.value = catalogDecision.page?.pageId;
  catalogPageType.value = String(
    catalogDecision.page?.type || "content_showcase",
  );
  catalogSlideTheme.value =
    catalogDecision.page?.slideTheme === "light" ? "light" : "dark";
  catalogSlideAccent.value = catalogDecision.page?.slideAccentColor || "";
  catalogId.value = resolveCatalogId(
    catalogDecision.page,
    brandChannel.value,
  );

  const homeForShell = catalogDecision.home;
  catalogShell.value = parsePublishedShell(homeForShell?.published_shell);
  catalogPages.value = homeForShell?.pages || [];
  if (!catalogId.value) {
    catalogId.value = resolveCatalogId(homeForShell, brandChannel.value);
  }

  // 刷屏页与内容页都跟随客户联系开关
  catalogSidebarInquiry.value =
    !!catalogShell.value?.contacts?.inquiryForm?.enabled;
  catalogSidebarWhatsapp.value =
    !!catalogShell.value?.contacts?.whatsappSettings?.enabled;
  catalogSidebarShare.value =
    !!catalogShell.value?.contacts?.share?.enabled;
  catalogShowNavigation.value =
    catalogDecision.page?.showNavigation !== 0;
  catalogShowFooter.value = catalogDecision.page?.showFooter !== 0;
  catalogPageBgColor.value =
    catalogDecision.page?.pageBackgroundColor ||
    homeForShell?.pageBackgroundColor ||
    "";
  if (catalogPageBgColor.value) {
    brandStore.setBrandBgColor(catalogPageBgColor.value);
  }
}

const { data: categoryData } = await useAsyncData(
  async () => {
    if (useCatalogPage.value || isCatalogSite.value) {
      return null;
    }

    const { data } = await getKingswayApi().get<ChannelCategoryInfo>(
      `/brand-channel/channel-category-home-page/${categoryId.value}`,
      {
        catchError: true,
      },
    );

    if (data.needRedirect && data.categoryUrl) {
      navigateTo(
        {
          name: RouterName.CategoryPage,
          params: {
            categoryId: data.categoryUrl,
          },
        },
        {
          redirectCode: 301,
        },
      );

      return null;
    }

    debugLogger("catgoryData", data);
    return data;
  },
  {
    // server: false,
  },
);

if (!useCatalogPage.value && !isCatalogSite.value) {
  brandStore.setBrandInfo(categoryData.value?.brandChannel?.brand);
}

if (isCatalogSite.value && !useCatalogPage.value) {
  setResponseStatus(404);
}

onMounted(async () => {
  if (useCatalogPage.value) return;
  if (
    catalogDecision.schemaVersion !== 1 &&
    catalogDecision.home?.catalogSchemaVersion !== 1
  ) {
    return;
  }
  const retry = await shouldUseCatalogPage(categoryId.value, brandChannel.value);
  if (!retry.useCatalog || !retry.content) return;
  useCatalogPage.value = true;
  catalogContent.value = retry.content;
  catalogPageId.value = retry.page?.pageId;
  catalogPageType.value = String(retry.page?.type || "content_showcase");
  catalogSlideTheme.value =
    retry.page?.slideTheme === "light" ? "light" : "dark";
  catalogSlideAccent.value = retry.page?.slideAccentColor || "";
  catalogId.value = resolveCatalogId(retry.page, brandChannel.value);
  const homeForShell = retry.home;
  catalogShell.value = parsePublishedShell(homeForShell?.published_shell);
  catalogPages.value = homeForShell?.pages || [];
  catalogSidebarInquiry.value =
    !!catalogShell.value?.contacts?.inquiryForm?.enabled;
  catalogSidebarWhatsapp.value =
    !!catalogShell.value?.contacts?.whatsappSettings?.enabled;
  catalogSidebarShare.value = !!catalogShell.value?.contacts?.share?.enabled;
  catalogShowNavigation.value = retry.page?.showNavigation !== 0;
  catalogShowFooter.value = retry.page?.showFooter !== 0;
  catalogPageBgColor.value =
    retry.page?.pageBackgroundColor || homeForShell?.pageBackgroundColor || "";
});

const { initChannelNavigation } = useChannelNavigation();
const { getAddScript } = useChannelSetting();
if (!isCatalogSite.value) {
  await initChannelNavigation();
}
const addScript = await getAddScript();

useHead(() => ({
  title: useCatalogPage.value
    ? catalogDecision.page?.name ||
      catalogDecision.page?.slug ||
      categoryId.value
    : categoryData.value?.setting.boxTitle,
  link: getLinks({
    icoUrl: useCatalogPage.value
      ? catalogShell.value?.settings?.faviconUrl || undefined
      : undefined,
  }),
  meta: getMetas({
    title: useCatalogPage.value
      ? catalogDecision.page?.name ||
        catalogDecision.page?.slug ||
        categoryId.value
      : categoryData.value?.setting.boxTitle,
    description: useCatalogPage.value
      ? catalogDecision.page?.metaDescription || undefined
      : categoryData.value?.setting.boxDescription,
    needNoIndex:
      useCatalogPage.value && catalogDecision.page?.indexable === 0,
  }),
  script: addScript,
}));

const videoColumnRef = ref<InstanceType<typeof VideoColumn>>();

useWindowScroll(
  () => {
    if (useCatalogPage.value) {
      return;
    }
    videoColumnRef.value?.getNextList();
  },
  {
    nearBottom: true,
  },
);
</script>

<style lang="scss">
.p-category-page--catalog {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.p-category-page--catalog:has(.is-full-bleed.is-mobile) {
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
}

.p-category-page--catalog .c-catalog-public-shell {
  flex: 1 1 auto;
}

.p-category-page__missing {
  box-sizing: border-box;
  min-height: 48vh;
  padding: 72px 24px;
  text-align: center;
  color: #333;
}

.p-category-page__missing-code {
  font-size: 56px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.04em;
}

.p-category-page__missing-title {
  margin-top: 16px;
  font-size: 20px;
}

.p-category-page__missing-desc {
  margin-top: 8px;
  color: #666;
  font-size: 14px;
}

.p-category-page__info {
  background: #fff;
  border-radius: 4px;
  padding: 16px 32px;
}

.p-category-page__info-title {
  line-height: 40px;
  font-size: 18px;
  margin: 0;
}

.p-category-page__info-description {
  margin-top: 8px;
}

.g-layout--middle {
  .p-category-page__info {
    padding: 16px 24px;
  }
}

.g-layout--mini {
  .p-category-page__info {
    padding: 12px;
  }

  .p-category-page__info-title {
    line-height: 22px;
    font-size: 14px;
  }
}
</style>
