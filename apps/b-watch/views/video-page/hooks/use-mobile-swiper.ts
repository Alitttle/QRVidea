import { debounce } from "lodash-es";
import type { Swiper } from "swiper";
import {
  parseChannelBoxId,
  shouldEnableMobileVideoFeed,
} from "./standalone-video-watch";
import { toast } from "~/components/common/toast";
import type { RelatedVideoInfo } from "~/components/video/related-videos/use-related-videos";
import type { ListResponse } from "~/hooks/use-pagination/use-offset-list";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useRequestApi } from "~/hooks/use-request-api";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import type { VideoBasicInfo, VideoDetail } from "~/interface/video";

export interface MobileSwiperItem extends VideoBasicInfo {
  videoDetail?: VideoDetail;
}

export const useMobileSwiper = () => {
  const { getProjectEnv } = useProjectEnv();

  const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

  const route = useRoute();

  const videoStore = useVideoStore();
  const { videoDetail } = storeToRefs(videoStore);

  const swiperList = ref<MobileSwiperItem[]>([]);
  const sourceCategory = ref<{ classifyId: number; classifyType: string }>();

  const channelBoxIdFromQuery = computed(() =>
    parseChannelBoxId(route.query.channelBoxId ?? route.query.cid),
  );
  const enableFeed = computed(() =>
    shouldEnableMobileVideoFeed(channelBoxIdFromQuery.value),
  );

  function addSwiperItem(item: MobileSwiperItem) {
    const index = swiperList.value.findIndex(
      (_item) => item.videoId === _item.videoId,
    );
    if (index === -1) {
      swiperList.value.push(item);
    }
  }

  /**
   * 把当前视频作为首个 slide 塞进列表。
   * 在 setup 阶段（SSR + 客户端）同步执行，保证首屏第一个 slide 及其封面图
   * 能够被服务端直出，从而让封面图成为可被尽早发现/绘制的 LCP 元素。
   */
  function seedFirstItem() {
    if (videoDetail.value) {
      addSwiperItem({
        videoId: videoDetail.value.sourceVideoId,
        title: videoDetail.value.sourceVideoName,
        duration: `${videoDetail.value.duration}`,
        thumbnailUrl: videoDetail.value.player?.thumbnailUrl || "",
        videoDetail: videoDetail.value,
      });
    }
  }

  seedFirstItem();

  const activeIndex = ref(0);

  const isNoMore = ref(false);

  const { t } = useI18n();

  const onActiveIndexChange = debounce((swiper: Swiper) => {
    activeIndex.value = swiper.activeIndex;
  }, 200);

  async function loadNextList() {
    if (!enableFeed.value) {
      isNoMore.value = true;
      return;
    }
    if (isNoMore.value) {
      return;
    }

    if (sourceCategory.value) {
      const { data } = await getKingswayApi().get<
        ListResponse<VideoBasicInfo>
      >("/brand-channel/get-more-video-list", {
        params: {
          classifyId: sourceCategory.value.classifyId,
          classifyType: sourceCategory.value.classifyType,
          size: 10,
          offset: swiperList.value.length,
        },
      });
      data.list.forEach((item) => {
        addSwiperItem(item);
      });
      if (data.list.length < 10) {
        isNoMore.value = true;
      }
      return;
    }

    const { data } = await getKingswayApi().get<ListResponse<VideoBasicInfo>>(
      "/vod/player/more-all-related-videos",
      {
        params: {
          videoId: videoDetail.value?.sourceVideoId,
          size: 10,
          offset: Math.max(swiperList.value.length, 10),
        },
      },
    );
    data.list.forEach((item) => {
      addSwiperItem(item);
    });
    if (data.list.length < 10) {
      isNoMore.value = true;
    }
  }

  const { request: getRelatedInfo } = useRequestApi(async () => {
    const videoId = videoDetail.value?.sourceVideoId?.trim();
    if (!videoId) {
      return;
    }
    const { data } = await getKingswayApi().get<RelatedVideoInfo>(
      `/vod/player/related/${videoId}`,
      {
        params: {
          channelBoxId: channelBoxIdFromQuery.value,
        },
      },
    );

    if (!data.isOpenRelatedVideo) {
      isNoMore.value = true;
      return;
    }

    const matchedCategory = channelBoxIdFromQuery.value
      ? data.category.list.find(
          (item) => item.channelBoxId === channelBoxIdFromQuery.value,
        )
      : undefined;

    if (matchedCategory) {
      sourceCategory.value = {
        classifyId: matchedCategory.classify.classifyId,
        classifyType: matchedCategory.classify.classifyType,
      };
      const { data: categoryVideos } =
        await getKingswayApi().get<ListResponse<VideoBasicInfo>>(
          "/brand-channel/get-more-video-list",
          {
            params: {
              classifyId: matchedCategory.classify.classifyId,
              classifyType: matchedCategory.classify.classifyType,
              size: 10,
              offset: 0,
            },
          },
        );
      categoryVideos.list.forEach((item) => {
        addSwiperItem(item);
      });
      if (categoryVideos.list.length < 10) {
        isNoMore.value = true;
      }
      return;
    }

    if (data.all) {
      data.all.list.forEach((item) => {
        addSwiperItem(item);
      });
      if (data.all.list.length < 10) {
        isNoMore.value = true;
      }
    }
  });

  onMounted(() => {
    // 首个 slide 已在 setup 阶段（seedFirstItem）写入，这里兜底再确保一次后加载关联视频
    seedFirstItem();
    if (enableFeed.value) {
      getRelatedInfo();
    } else {
      isNoMore.value = true;
    }
  });

  watch(
    () => videoDetail.value?.sourceVideoId,
    (videoId, prev) => {
      if (!enableFeed.value) {
        return;
      }
      if (videoId?.trim() && videoId !== prev) {
        getRelatedInfo();
      }
    },
  );

  // 在切换到后 4 个时，自动加载数据
  watch(
    () => activeIndex.value,
    () => {
      const length = swiperList.value.length;
      if (activeIndex.value >= length - 4) {
        loadNextList();
      }
    },
  );

  let swiper: Swiper | undefined;

  function setSwiper(_swiper: Swiper) {
    swiper = _swiper;
  }

  const prevDisabled = computed(() => {
    return activeIndex.value <= 0;
  });

  const nextDisabled = computed(() => {
    return activeIndex.value >= swiperList.value.length - 1;
  });

  function toPrevSlide() {
    if (prevDisabled.value) {
      return;
    }
    swiper?.slidePrev();
  }

  function toNextSlide() {
    if (nextDisabled.value) {
      return;
    }
    swiper?.slideNext();
  }

  const onWheel = debounce(
    (event: WheelEvent) => {
      if (event.deltaY < 0 && prevDisabled.value) {
        toast.error(t("slide.firstTips"));
      }

      if (event.deltaY > 0 && nextDisabled.value) {
        toast.error(t("slide.lastTips"));
      }
    },
    50,
    { trailing: true },
  );

  return {
    activeIndex,
    onActiveIndexChange,
    nextDisabled,
    setSwiper,
    toPrevSlide,
    toNextSlide,
    onWheel,
    swiperList,
    isNoMore,
  };
};
