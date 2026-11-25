<template>
  <page-container :error-data="errorData">
    <template v-if="layoutInited">
      <!-- preview=1 必须 SSR 就走 iframe 铺满：isIframe 仅客户端为真，否则会下发 PC 16:9 -->
      <watch-brand-shell
        :enabled="showWatchBrandShell"
        :mobile="useMobileWatchLayout"
        :language="lang"
      >
        <iframe-layout v-if="useIframeWatchLayout" />
        <mobile-layout
          v-else-if="useMobileWatchLayout"
          @active-video-change="handleActiveVideoChange"
        />
        <pc-layout v-else :brand-shell="showWatchBrandShell" />
      </watch-brand-shell>
    </template>
  </page-container>
</template>

<script setup lang="ts">
import { type ResolvableScript } from "@unhead/vue";
import { defineAsyncComponent } from "vue";
import {
  getRouterConfig,
  useVideoPageRouter,
  type VideoPageRouterMeta,
} from "./hooks/use-video-page-router";
import { useLangSwitchProvide } from "~/components/common/lang-switch/use-lang-switch";
import PageContainer from "~/components/common/page-container/index.vue";
import WatchBrandShell from "./watch-brand-shell.vue";
import { useLocation } from "~/hooks/use-location";
import { parseChannelBoxId } from "./hooks/standalone-video-watch";
import { useChannelNavigation } from "~/hooks/business/use-channel-navigation";
import { useCatalogPublicSiteQuery } from "~/hooks/business/use-catalog-public-site";
import { useHeadTag } from "~/hooks/use-head-tag";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import { useRouterParams } from "~/hooks/use-router-params";
import type { VideoDetail } from "~/interface/video";
import { RouterName } from "~/router/router-name";
import { debugLogger } from "~/utils/logger";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useChannelSetting } from "~/components/channel/channel-setting/use-channel-setting";
import { buildCosImageUrl } from "~/components/common/image/url-utils";
import { resolveHlsDomain, toM3u8Url as buildM3u8Url } from "~/utils/hls-domain";
import { shouldRedirectClosedQrPreview } from "./qr-preview-guard";
import { LayoutResponse } from "~/stores/use-layout-store";
import { withWatchBase } from "~/utils/watch-base";
import {
  CATALOG_PLAYER_CONTACTS_KEY,
  useCatalogPlayerContactsQuery,
} from "~/hooks/business/use-catalog-player-contacts";

// 异步加载布局组件
const PcLayout = defineAsyncComponent(() => import("./pc-layout.vue"));
const MobileLayout = defineAsyncComponent(() => import("./mobile-layout.vue"));
const IframeLayout = defineAsyncComponent(() => import("./iframe-layout.vue"));

const runtimeConfig = useRuntimeConfig();
const vodHlsDomain = (runtimeConfig.public as { vodHlsDomain?: string })
  .vodHlsDomain;
const hlsDomain = resolveHlsDomain(vodHlsDomain);

const errorStore = useErrorStore();
const videoStore = useVideoStore();
const brandStore = useBrandStore();
const languageStore = useLanguageStore();
const browserStore = useBrowserStore();
const { isMobile, isIframe } = storeToRefs(browserStore);

const layoutStore = useLayoutStore();
const { layoutInited, layoutResponse } = storeToRefs(layoutStore);
const route = useRoute();
const isAdminPreview = computed(
  () => String(route.query.preview) === "1",
);
const isWebsiteEmbed = computed(() => {
  const embed = route.query.embed;
  return embed === "1" || embed === "true";
});
const useMobileWatchLayout = computed(
  () =>
    !isAdminPreview.value &&
    !isWebsiteEmbed.value &&
    (isMobile.value || layoutResponse.value === LayoutResponse.Mini),
);
const useIframeWatchLayout = computed(
  () =>
    isAdminPreview.value ||
    isWebsiteEmbed.value ||
    (isIframe.value && !useMobileWatchLayout.value),
);

const router = useRouter();

const { getLinks, getMetas } = useHeadTag();

const { lang, linkName, userId, paramsList } = useVideoPageRouter();
const { getHostname } = useLocation();

const { getProjectEnv } = useProjectEnv();

const { getKingswayApi, errorData } = useAxios(useAxiosArgs(getProjectEnv));

const { formatTo } = useRouterParams();

const { getAddScript } = useChannelSetting();
const addScript = await getAddScript();

function toM3u8Url(url?: string) {
  return buildM3u8Url(url, hlsDomain);
}

function normalizeVideoDetail(detail: VideoDetail | null | undefined) {
  if (!detail) {
    return detail;
  }
  const fallbackM3u8 = toM3u8Url(detail.sourceVideoUrl);
  if (!detail.m3u8Url && fallbackM3u8) {
    detail.m3u8Url = fallbackM3u8;
  }
  if (detail.resolutions?.length) {
    detail.resolutions = detail.resolutions.map((item) => {
      if (item.m3u8Url) {
        return item;
      }
      return {
        ...item,
        m3u8Url: detail.m3u8Url || "",
      };
    });
  }
  return detail;
}

const catalogSite = await useCatalogPublicSiteQuery();

const catalogContacts = await useCatalogPlayerContactsQuery();
provide(CATALOG_PLAYER_CONTACTS_KEY, catalogContacts);

// 获取视频详情
const { data } = await useAsyncData(
  // `linkName-${getHostname()}-${linkName.value}`,
  async () => {
    const meta = route.meta as VideoPageRouterMeta;
    if (meta.videoDetail) {
      return meta.videoDetail;
    }

    const paths = [...paramsList.value];
    // 打印测试目标ID
    if (
      import.meta.server &&
      paths.join("/") === "798a7bd0f64111eeb6b55ba9d948752c"
    ) {
      const host = useRequestHeaders(["host"])?.host;
      const ip = useRequestHeaders(["x-forwarded-for"])?.["x-forwarded-for"];
      console.info(
        `
         ID: 798a7bd0f64111eeb6b55ba9d948752c
         时间: ${new Date().toISOString()}
         Host: ${host}
         IP: ${ip}
         路由: ${route.fullPath}
         params: ${JSON.stringify(route.params)}
         query: ${JSON.stringify(route.query)}
         paramsList: ${paramsList.value}
         userId: ${userId.value}
         lang: ${lang.value}
         linkName: ${linkName.value}
        `,
      );
    }
    // 对于带有 userId 访问的地址，添加 v2 路径
    if (userId.value) {
      paths.unshift("v2");
    }

    const url = `/vod/video/${paths.join("/")}.json`;
    let data: VideoDetail;
    try {
      const res = await getKingswayApi().get<VideoDetail>(url, {
        catchError: true,
      });
      data = res.data;
    } catch (err) {
      if (shouldRedirectClosedQrPreview(errorData.errorCode)) {
        errorStore.setError(undefined);
        await navigateTo("/forbidden");
        return null;
      }
      throw err;
    }

    // 修改过 linkName，访问旧地址时需要重定向到新地址
    if (data.needRedirect && data.currentLinkName) {
      const newRouter = getRouterConfig({
        userId: userId.value,
        lang: lang.value,
        linkName: data.currentLinkName,
      });

      // 触发 301 重定向，让 seo 识别到旧地址已经迁移到新地址
      navigateTo(
        {
          name: newRouter.name,
          params: newRouter.params,
        },
        {
          redirectCode: 301,
        },
      );

      return null;
    }

    // console.info('data', data);

    normalizeVideoDetail(data);
    debugLogger("videoDetail", data);
    errorStore.setError(undefined);
    return data;
  },
);

videoStore.setVideoDetail(data.value || undefined);
brandStore.setBrandInfo(data.value?.brand);

watch(data, () => {
  videoStore.setVideoDetail(data.value || undefined);
  brandStore.setBrandInfo(data.value?.brand);
});

onMounted(() => {
  window.ssrData = data.value;
});

// 处理移动端视频切换时的标题更新
function handleActiveVideoChange(title: string) {
  if (typeof document !== "undefined" && title) {
    document.title = title;
    // 创建一个iframe，加载后立即移除(钉钉等浏览器不会更新title)
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    document.body.appendChild(iframe);
    iframe.onload = () => {
      document.body.removeChild(iframe);
    };
  }
}

const currentLanguage = ref("Spanish");
const languageList = ref<string[]>([]);
if (lang.value) {
  const config = languageStore.getLanguageConfig(lang.value);
  if (config) {
    currentLanguage.value = config.name;
  }
}
if (data.value?.player?.languageList) {
  languageList.value = data.value.player.languageList;
}
// 拦截语言切换
useLangSwitchProvide({
  currentLanguage,
  languageList,
  switchCallback: (config) => {
    const routerConfig = getRouterConfig({
      userId: userId.value,
      linkName: linkName.value,
      lang: config.abbreviation,
    });
    const routerTo = formatTo({
      name: RouterName.VideoVod,
      params: routerConfig.params,
    });
    router.push(routerTo);
  },
});

// 设置页面 head
useHead(() => {
  const scripts: ResolvableScript[] = [];

  if (data.value?.googleSEOVideoObject) {
    scripts.push({
      type: "application/ld+json",
      innerHTML: JSON.stringify(data.value.googleSEOVideoObject),
    });
  }

  scripts.push(...addScript);

  // 关键资源预加载：让封面图（LCP）与播放器脚本尽早进入网络队列，
  // 不必等待客户端注水后再发起请求，显著缩短 LCP 的 “资源加载延迟”。
  const preloadLinks: ReturnType<typeof getLinks> = [];

  // quality 80：与 mobile-player-item 的封面保持一致（命中同一份缓存），约减半体积、加快 LCP
  const posterUrl = buildCosImageUrl(
    data.value?.player?.thumbnailUrl || data.value?.thumbnailUrl,
    { quality: 80 },
  );
  if (posterUrl) {
    preloadLinks.push({
      rel: "preload",
      as: "image",
      href: posterUrl,
      fetchpriority: "high",
    });
  }

  const playerScriptUrl = getProjectEnv("NUXT_PUBLIC_PLAYER_SCRIPT_URL");
  if (playerScriptUrl) {
    // 注意：实际加载走 @just4/load-script 注入的普通 <script>（无 crossorigin），
    // 这里 preload 也必须不带 crossorigin，否则 credentials 模式不匹配会导致预加载失效。
    preloadLinks.push({
      rel: "preload",
      as: "script",
      href: playerScriptUrl,
    });
  }

  // 提前与 HLS 切片域名建连，缩短点播起播时的握手耗时
  if (hlsDomain) {
    preloadLinks.push({
      rel: "preconnect",
      href: hlsDomain,
      crossorigin: "anonymous",
    });
  }

  return {
    title: data.value?.sourceVideoName || "",
    link: [
      ...preloadLinks,
      ...getLinks({
        icoUrl:
          catalogSite.value.shell?.settings?.faviconUrl ||
          data.value?.favicon ||
          withWatchBase("/qrvidea.svg#mark", runtimeConfig.app.baseURL),
      }),
    ],
    meta: getMetas({
      title: data.value?.sourceVideoName || "",
      // 没有专门的 SEO 描述时回退到视频标题，避免可被收录页面缺少 meta description
      description: data.value?.description || data.value?.sourceVideoName || "",
      image: videoStore.getVideoThumbnailUrl(data.value),
      resolutions: data.value?.resolutions,
      googleSEOVideoObject: data.value?.googleSEOVideoObject,
    }),
    script: scripts,
  };
});

const channelStore = useChannelStore();
const showWatchBrandShell = computed(() => {
  const hostname = getHostname();
  return (
    (hostname === "videa.qrveo.com" ||
      hostname === "localhost" ||
      hostname === "127.0.0.1") &&
    !isIframe.value &&
    !useIframeWatchLayout.value &&
    !userId.value &&
    parseChannelBoxId(route.query.channelBoxId) === undefined &&
    !catalogSite.value.isCatalog &&
    channelStore.brandChannel?.catalogSchemaVersion !== 1 &&
    Boolean(data.value)
  );
});
if (
  !catalogSite.value.isCatalog &&
  channelStore.brandChannel?.catalogSchemaVersion !== 1
) {
  const { initChannelNavigation } = useChannelNavigation();
  await initChannelNavigation();
}
</script>

<style lang="scss">
.p-video {
  padding: 20px;
}
</style>
