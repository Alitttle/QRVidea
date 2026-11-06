import type { Ref } from "vue";
import { useHeadTag } from "~/hooks/use-head-tag";
import { useLocation } from "~/hooks/use-location";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import type {
  BrandChannel,
  ChannelContactInfo,
  ChannelFooter,
  ChannelSetting,
} from "~/interface/brand-channel";
import { debugLogger } from "~/utils/logger";
import { useChannelNavigation } from "~/hooks/business/use-channel-navigation";
import { useProjectEnv } from "~/hooks/use-project-env";
import {
  isPublicCatalogHomePayload,
  type PublicCatalogHomeData,
  type PublicCatalogSite,
} from "~/hooks/business/use-video-catalog-public";

export interface HomePageData {
  brandChannel: BrandChannel;
}

const emptyContact = {} as ChannelContactInfo;
const emptyFooter: ChannelFooter = {
  id: 0,
  notice: "",
  isOpenPrivacyPolicy: false,
  privacyPolicyOpenType: "url",
  privacyPolicy: "",
  isOpenTermsOfUse: false,
  useTermsOpenType: "url",
  useTerms: "",
};

function brandChannelFromCatalogSite(
  site: PublicCatalogSite,
  brandChannelId: number,
): BrandChannel | null {
  if (!site.brand?.id) return null;
  return {
    brandChannelId,
    googleAnalyticsId: site.googleAnalyticsId || "",
    catalogSchemaVersion: 1,
    classify: {
      classifyId: brandChannelId,
      classifyName: site.classifyName || site.brand.name || "",
    },
    description: site.description || "",
    banner: site.banner || "",
    picture: site.picture || "",
    brand: site.brand,
    channelContact: emptyContact,
    boxTotal: 0,
    channelBox: [],
    channelFooter: emptyFooter,
  };
}

export const useHomePage = (addScript: any[] | Ref<any[]>) => {
  const brandStore = useBrandStore();
  const channelStore = useChannelStore();

  const { initChannelNavigation } = useChannelNavigation();

  const { getLinks, getMetas } = useHeadTag();

  const { checkCname } = useLocation();

  const homePageData = ref<HomePageData>();

  const { getProjectEnv } = useProjectEnv();

  const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

  function applyBrandChannel(channel?: BrandChannel | null) {
    if (!channel) return;
    homePageData.value = { brandChannel: channel };
    brandStore.setBrandInfo(channel.brand);
    channelStore.setBrandChannel(channel);
  }

  function hydrateFromCatalogSite(site: PublicCatalogSite, brandChannelId: number) {
    applyBrandChannel(brandChannelFromCatalogSite(site, brandChannelId));
  }

  function hydrateFromChannelSetting(setting: ChannelSetting) {
    applyBrandChannel({
      brandChannelId: setting.brandChannelId,
      googleAnalyticsId: setting.googleAnalyticsId || "",
      catalogSchemaVersion: 1,
      classify: setting.classify,
      description: setting.description,
      banner: setting.banner,
      picture: setting.picture,
      brand: setting.brand,
      channelContact: setting.channelContact,
      boxTotal: 0,
      channelBox: [],
      channelFooter: setting.channelFooter,
    });
  }

  async function initHomePageData(
    notCnameNeedSetError = true,
    options?: {
      skipCnameCheck?: boolean;
      /** false 时失败不写入 errorStore（catalog v1 软加载用） */
      catchError?: boolean;
    },
  ) {
    if (!options?.skipCnameCheck) {
      await checkCname(notCnameNeedSetError);
    }

    const catchError = options?.catchError !== false;

    const { data } = await useAsyncData(async () => {
      const { data } = await getKingswayApi().get<
        HomePageData | PublicCatalogHomeData
      >("/brand-channel/channel-home-page", {
        catchError,
      });
      debugLogger("homePageData", data);
      return data;
    });

    const payload = data.value;
    if (isPublicCatalogHomePayload(payload)) {
      const siteId = payload.brandChannelId || payload.catalogId;
      if (payload.site && siteId) {
        hydrateFromCatalogSite(payload.site, siteId);
      }
      channelStore.$patch({ channelNavigation: [] });
      return homePageData.value;
    }

    await initChannelNavigation();

    const channel = (payload as HomePageData | undefined)?.brandChannel;
    if (channel) {
      applyBrandChannel(channel);
    }

    return homePageData.value;
  }

  useHead(() => ({
    title: homePageData.value?.brandChannel?.classify?.classifyName,
    link: getLinks(),
    meta: getMetas({
      title: homePageData.value?.brandChannel?.classify?.classifyName,
      description: homePageData.value?.brandChannel?.description,
      image: homePageData.value?.brandChannel?.picture,
    }),
    script: unref(addScript),
  }));

  return {
    homePageData,
    initHomePageData,
    hydrateFromCatalogSite,
    hydrateFromChannelSetting,
  };
};
