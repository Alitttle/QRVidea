<template>
  <page-container>
    <pc-video-slide v-if="!isMobile" />
    <mobile-video-slide v-else />
  </page-container>
</template>

<script setup lang="ts">
import PageContainer from "~/components/common/page-container/index.vue";
import { useHeadTag } from "~/hooks/use-head-tag";
import type { SlideRenderInfo } from "~/interface/video-slide";
import { debugLogger } from "~/utils/logger";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import { useRouterParams } from "~/hooks/use-router-params";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useChannelSetting } from "~/components/channel/channel-setting/use-channel-setting";

const PcVideoSlide = defineAsyncComponent(() => import("./pc-video-slide.vue"));
const MobileVideoSlide = defineAsyncComponent(
  () => import("./mobile-video-slide.vue"),
);

const brandStore = useBrandStore();
const slideStore = useSlideStore();
const videoStore = useVideoStore();
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const { getLinks, getMetas } = useHeadTag();

const { getProjectEnv } = useProjectEnv();

const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

const route = useRoute();

const { routerParams } = useRouterParams<{ slideId: string }>();

const slideId = computed(() => routerParams.value.slideId);

const videoId = computed(() => route.query.videoId as string | undefined);

slideStore.$patch({
  classifyId: slideId.value,
});

const { data: renderInfo } = await useAsyncData(
  `slide-${slideId.value}`,
  async () => {
    const { data } = await getKingswayApi().get<SlideRenderInfo>(
      "/vod/video/get-render-info",
      {
        params: {
          classifyId: slideId.value,
          videoId: videoId.value,
        },
        catchError: true,
      },
    );
    debugLogger("renderInfo", data);
    return data;
  },
);

brandStore.setBrandInfo(renderInfo.value?.brand);

if (slideStore.isEmbed) {
  brandStore.setBrandBgColor("#000");
}

const { getAddScript } = useChannelSetting();
const addScript = await getAddScript();

useHead(() => {
  let title = renderInfo.value?.classifyName;
  if (videoId.value && renderInfo.value?.detail?.sourceVideoName) {
    title = renderInfo.value.detail.sourceVideoName;
  }
  return {
    title,
    link: getLinks(),
    meta: getMetas({
      title,
      description: renderInfo.value?.detail?.description,
      image: videoStore.getVideoThumbnailUrl(renderInfo.value?.detail),
      resolutions: renderInfo.value?.detail?.resolutions,
    }),
    script: addScript,
  };
});
</script>
