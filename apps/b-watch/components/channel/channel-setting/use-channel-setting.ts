import type { PublicCatalogSite } from "~/hooks/business/use-video-catalog-public";
import type {
  BrandChannel,
  ChannelContactInfo,
  ChannelFooter,
  ChannelSetting,
} from "~/interface/brand-channel";
export const useChannelSetting = () => {
  const channelStore = useChannelStore();
  const { brandChannel } = storeToRefs(channelStore);

  const channelSetting = useState<ChannelSetting | null>(
    "channel-setting",
    () => null,
  );

  function canBuildChannelSettingFromBrandChannel(
    data?: BrandChannel | null,
  ): data is BrandChannel {
    return Boolean(
      data?.brandChannelId &&
        data.classify &&
        data.classify.classifyId !== undefined &&
        data.brand &&
        data.channelContact &&
        data.channelFooter,
    );
  }

  function patchChannelSettingFromBrandChannel(data?: BrandChannel | null) {
    if (!canBuildChannelSettingFromBrandChannel(data)) {
      return false;
    }

    channelSetting.value = {
      brandChannelId: data.brandChannelId,
      banner: data.banner,
      picture: data.picture,
      description: data.description,
      googleAnalyticsId: data.googleAnalyticsId || "",
      channelFooter: data.channelFooter,
      brand: data.brand,
      channelContact: data.channelContact,
      classify: {
        classifyId: data.classify.classifyId || 0,
        classifyName: data.classify.classifyName,
      },
    };
    return true;
  }

  function patchChannelSettingFromCatalogSite(
    site?: PublicCatalogSite | null,
    brandChannelId?: number,
  ) {
    if (!site?.brand?.id || !brandChannelId) {
      return false;
    }
    channelSetting.value = {
      brandChannelId,
      banner: site.banner || "",
      picture: site.picture || "",
      description: site.description || "",
      googleAnalyticsId: site.googleAnalyticsId || "",
      channelFooter: {
        id: 0,
        notice: "",
        isOpenPrivacyPolicy: false,
        privacyPolicyOpenType: "url",
        privacyPolicy: "",
        isOpenTermsOfUse: false,
        useTermsOpenType: "url",
        useTerms: "",
      } satisfies ChannelFooter,
      brand: site.brand,
      channelContact: {} as ChannelContactInfo,
      classify: {
        classifyId: brandChannelId,
        classifyName: site.classifyName || site.brand.name || "",
      },
    };
    return true;
  }

  function buildAddScript() {
    if (!channelSetting.value?.googleAnalyticsId) {
      return [];
    }

    const gaId = channelSetting.value.googleAnalyticsId;
    return [
      {
        innerHTML: `
        (function () {
          var GA_ID = '${gaId}';
          var loaded = false;
          window.dataLayer = window.dataLayer || [];
          window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};

          function loadGa() {
            if (loaded) return;
            loaded = true;

            var script = document.createElement('script');
            script.async = true;
            script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
            document.head.appendChild(script);

            window.gtag('js', new Date());
            window.gtag('config', GA_ID);
          }

          if (document.readyState === 'complete') {
            if ('requestIdleCallback' in window) {
              window.requestIdleCallback(loadGa, { timeout: 2000 });
            } else {
              setTimeout(loadGa, 1500);
            }
            return;
          }

          window.addEventListener('load', function () {
            if ('requestIdleCallback' in window) {
              window.requestIdleCallback(loadGa, { timeout: 2000 });
            } else {
              setTimeout(loadGa, 1500);
            }
          }, { once: true });
        })();
      `,
        type: "text/javascript",
      },
    ];
  }

  async function initChannelSetting(_options?: { skipCnameCheck?: boolean }) {
    if (channelSetting.value) {
      return channelSetting;
    }

    if (patchChannelSettingFromBrandChannel(brandChannel.value)) {
      return channelSetting;
    }

    // 墨西哥 node 没有 /brand-channel/get-channel-setting，请求只会 404。
    channelSetting.value = null;
    return channelSetting;
  }

  async function getAddScript(options?: { skipCnameCheck?: boolean }) {
    if (!channelSetting.value) {
      patchChannelSettingFromBrandChannel(brandChannel.value);
    }

    await initChannelSetting(options);
    return buildAddScript();
  }

  return {
    channelSetting,
    patchChannelSettingFromBrandChannel,
    patchChannelSettingFromCatalogSite,
    initChannelSetting,
    getAddScript,
  };
};
