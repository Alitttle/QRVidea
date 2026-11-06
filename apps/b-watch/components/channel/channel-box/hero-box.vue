<template>
  <max-div
    v-if="channelBox && channelBox.setting"
    class="c-hero-box"
    :outer-style="boxStyle"
  >
    <hero-box-content
      :channel-box="channelBox"
      :media-list="mediaList"
      :media-total-count="mediaTotalCount"
      :deprioritize-media-images="
        prioritizeBackgroundImage && Boolean(optimizedBackgroundImageUrl)
      "
      :style="padding"
      @more-click="handleMoreClick"
      @preview="handleVideoPreview"
      @cta-click="handleCTAClick"
    />
  </max-div>

  <video-preview-overlay
    v-if="isPreviewVisible"
    :is-visible="isPreviewVisible"
    :video-list="videoList"
    :current-index="previewCurrentIndex"
    @close="handlePreviewClose"
    @load-more="getNextList"
  />
</template>

<script setup lang="ts">
import { defineAsyncComponent } from "vue";
import HeroBoxContent from "./hero-box-layout/hero-box-content.vue";
import type { ChannelBoxInfo } from "~/interface/brand-channel";
import {
  BackgroundType,
  type HeroBoxSetting,
  AdditionalContentType,
  TitlePosition,
} from "~/interface/box-type";
import {
  useOffsetList,
  type ListResponse,
} from "~/hooks/use-pagination/use-offset-list";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import { useProjectEnv } from "~/hooks/use-project-env";
import type { VideoBasicInfo } from "~/interface/video";
import { ClassifyType } from "~/interface/classify";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { useBoxStyle } from "~/components/video/video-column/use-box-style";
import MaxDiv from "~/components/max-div/index.vue";
import { buildCosImageUrl } from "~/components/common/image/url-utils";

const VideoPreviewOverlay = defineAsyncComponent(
  () => import("~/components/preview/video-preview-overlay.vue"),
);

const props = defineProps({
  channelBox: PropUtils.object<ChannelBoxInfo>().isRequired,
  prioritizeBackgroundImage: PropUtils.bool.def(false),
});

const { getProjectEnv } = useProjectEnv();
const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const channelBox = computed(() => props.channelBox);
const setting = computed(() => channelBox.value.setting as HeroBoxSetting);
const videoList = ref<VideoBasicInfo[]>([
  ...(channelBox.value.videos?.list || []),
]);
const imageList = computed(
  () => setting.value.boxAdditionalContentImages || [],
);

const mediaList = computed(() => {
  if (setting.value.boxAdditionalContentType === AdditionalContentType.Video) {
    return videoList.value;
  } else if (
    setting.value.boxAdditionalContentType === AdditionalContentType.Image
  ) {
    return imageList.value;
  }
  return [];
});

const mediaTotalCount = computed(() => {
  if (setting.value.boxAdditionalContentType === AdditionalContentType.Video) {
    return channelBox.value.videos?.total || videoList.value.length;
  }

  return mediaList.value.length;
});

const isNoMore = ref(
  channelBox.value.videos
    ? channelBox.value.videos.total <= videoList.value.length
    : false,
);

const { padding } = useBoxStyle({
  list: channelBox.value.videos?.list || [],
  ratio: setting.value.thumbnailRatio,
  isTitleTop: setting.value.boxTitlePosition === TitlePosition.Top,
  boxType: channelBox.value.type,
});

/**
 * Hero/Magic 首屏背景图会直接参与 LCP。
 * 这里使用稳定的宽度档位，避免 hydration 后因为布局修正再次切换图片尺寸。
 */
const backgroundImageWidth = computed(() => {
  return isMobile.value ? 828 : 1280;
});

const optimizedBackgroundImageUrl = computed(() => {
  if (
    setting.value.boxBackgroundType !== BackgroundType.Image ||
    !setting.value.boxBackgroundImage
  ) {
    return "";
  }

  return buildCosImageUrl(setting.value.boxBackgroundImage, {
    useWebp: true,
    width: backgroundImageWidth.value,
  });
});

// 盒子样式
const boxStyle = computed(() => {
  const styles: Record<string, string> = {};

  if (
    setting.value.boxBackgroundType === BackgroundType.Image &&
    optimizedBackgroundImageUrl.value
  ) {
    styles.backgroundImage = `url(${optimizedBackgroundImageUrl.value})`;
    styles.backgroundSize = "cover";
    styles.backgroundPosition = "center";
  } else if (
    setting.value.boxBackgroundType === BackgroundType.Color &&
    setting.value.boxBackgroundColor
  ) {
    styles.background = (
      setting.value.boxBackgroundGradient || "linear-gradient(to right, [])"
    ).replaceAll(
      "[]",
      setting.value.boxBackgroundColor
        .map((color) => color || "transparent")
        .join(", "),
    );
  }

  return styles;
});

useHead(() => {
  if (!props.prioritizeBackgroundImage || !optimizedBackgroundImageUrl.value) {
    return {};
  }

  return {
    link: [
      {
        rel: "preload",
        as: "image",
        href: optimizedBackgroundImageUrl.value,
        fetchpriority: "high",
        crossorigin: "",
      },
    ],
  };
});

const { getNextList } = useOffsetList(
  async (params) => {
    const reqParams = {
      classifyId: channelBox.value.channelBoxId,
      classifyType: ClassifyType.ChannelBox,
      size: params.size,
      offset: params.offset,
    };

    const { data } = await getKingswayApi().get<ListResponse<VideoBasicInfo>>(
      "/brand-channel/get-more-video-list",
      { params: reqParams },
    );

    return data;
  },
  {
    list: videoList,
    isNoMore,
    size: 8,
  },
);

// 处理更多按钮点击
function handleMoreClick() {
  getNextList();
}

/** 预览相关状态 */
const isPreviewVisible = ref(false);
const previewCurrentIndex = ref(0);

// 处理视频预览
function handleVideoPreview(data: {
  videoInfo: VideoBasicInfo;
  index: number;
}) {
  // 只处理视频类型的内容
  if (setting.value.boxAdditionalContentType === AdditionalContentType.Video) {
    previewCurrentIndex.value = data.index;
    isPreviewVisible.value = true;
  }
}

// 处理预览关闭
function handlePreviewClose() {
  isPreviewVisible.value = false;
}

function handleCTAClick() {
  if (setting.value.ctaLink) {
    window.open(setting.value.ctaLink, "_blank");
  }
}
</script>

<style lang="scss" scoped>
.c-hero-box {
  overflow: hidden;
  position: relative;
}
</style>
