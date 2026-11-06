import type { Swiper } from "swiper/types";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import type { SlideVideoDetail } from "~/interface/video-slide";

export const useSlideStore = defineStore("slide", () => {
  const route = useRoute();

  const { getProjectEnv } = useProjectEnv();

  const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

  const classifyId = ref("");

  /** 是否嵌入中 */
  const isEmbed = computed(() => !!route.query.embed);

  let swiper: Swiper | undefined;

  function setSwiper(_swiper: Swiper) {
    swiper = _swiper;
  }

  function getSwiper() {
    return swiper;
  }

  const activeIndex = ref(0);

  const albumVideos = ref<SlideVideoDetail[]>([]);
  const isNoPrev = ref(true);
  const isNoNext = ref(false);

  function initStore() {
    swiper = undefined;
    activeIndex.value = 0;
    albumVideos.value = [];
    isNoPrev.value = true;
    isNoNext.value = false;
  }

  const size = 10;

  const inited = ref(false);

  function computedOffset(
    list: SlideVideoDetail[],
    firstOffset: number,
  ): SlideVideoDetail[] {
    return list.map((item, index) => {
      return {
        ...item,
        offset: firstOffset + index,
      };
    });
  }

  async function initAlbumList() {
    if (!classifyId.value) return;

    const params: Record<string, string> = {};

    let videoId: string | undefined = "";

    // 缓存中
    const videoIdStorage = localStorage.getItem(
      `kingsway-video-flow-position-${classifyId.value}`,
    );
    if (videoIdStorage) {
      videoId = videoIdStorage;
    }

    // 地址中带有分享的 url
    if (route.query.videoId) {
      videoId = route.query.videoId as string;
    }

    if (videoId) {
      params.videoId = videoId;
    }

    const { data: slideData } = await getKingswayApi().get<{
      list: SlideVideoDetail[];
      classifyName: string;
      offset: number;
    }>(`/vod/feed/${classifyId.value}.json`, {
      params,
      catchError: true,
    });

    const list = computedOffset(slideData.list, slideData.offset);

    albumVideos.value = list;
    isNoNext.value = list.length < size;
    if (list.length) {
      if (videoId) {
        const index = albumVideos.value.findIndex(
          (item) => item.sourceVideoId === videoId,
        );
        if (index !== -1) {
          nextTick(() => {
            const swiper = getSwiper();
            swiper && swiper.slideTo(index, 300);
          });
        }
      }

      if (slideData.offset > 9) {
        isNoPrev.value = false;
      }
    }
    inited.value = true;
  }

  const isLoadingPrev = ref(false);
  /**
   * 加载上一批
   */
  async function loadPrevList() {
    if (
      isNoPrev.value ||
      albumVideos.value.length === 0 ||
      isLoadingPrev.value
    ) {
      return;
    }

    const firstItem = albumVideos.value[0];
    isLoadingPrev.value = true;

    const swiper = getSwiper();
    const activeIndex = swiper?.activeIndex || 0;

    const currentItem = albumVideos.value[activeIndex];

    let offset = firstItem.offset - 10;
    let _size = size;

    if (offset < 0) {
      offset = 0;
      _size = firstItem.offset;
    }

    try {
      const { data } = await getKingswayApi().get<{ list: SlideVideoDetail[] }>(
        "/vod/video/get-video-list-from-share",
        {
          params: {
            classifyId: classifyId.value,
            size: _size,
            offset,
          },
        },
      );

      const list = computedOffset(data.list, offset);
      albumVideos.value = [...list, ...albumVideos.value];
      isNoPrev.value = offset === 0;
      isLoadingPrev.value = false;

      await nextTick();
      const currentIndex = albumVideos.value.findIndex(
        (item) => item.sourceVideoId === currentItem.sourceVideoId,
      );
      if (currentIndex !== -1) {
        swiper?.slideTo(currentIndex, 0);
      }
    } catch (e) {
      isLoadingPrev.value = false;
    }
  }

  const isLoadingNext = ref(false);
  /**
   * 加载下一批
   */
  async function loadNextList() {
    if (
      isNoNext.value ||
      albumVideos.value.length === 0 ||
      isLoadingNext.value
    ) {
      return;
    }

    const length = albumVideos.value.length;
    const lastItem = albumVideos.value[length - 1];
    isLoadingNext.value = true;

    const offset = lastItem.offset + 1;

    try {
      const { data } = await getKingswayApi().get<{ list: SlideVideoDetail[] }>(
        "/vod/video/get-video-list-from-share",
        {
          params: {
            classifyId: classifyId.value,
            size,
            offset,
          },
        },
      );

      const list = computedOffset(data.list, offset);
      albumVideos.value = [...albumVideos.value, ...list];
      isNoNext.value = list.length < size;
      isLoadingNext.value = false;
    } catch (e) {
      isLoadingNext.value = false;
    }
  }

  return {
    classifyId,
    isEmbed,
    setSwiper,
    getSwiper,
    activeIndex,
    albumVideos,
    isNoPrev,
    isNoNext,
    initStore,
    initAlbumList,
    loadPrevList,
    loadNextList,
  };
});
