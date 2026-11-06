import type { RouteLocationNormalizedLoaded, RouteParamsGeneric } from 'vue-router';
import type { VideoDetail } from "~/interface/video";
import type { RouterName } from "~/router/router-name";

export const useVideoStore = defineStore('video', () => {
  /** 视频 id */
  const videoId = ref('');

  /** 视频详情 */
  const videoDetail = ref<VideoDetail>();

  /** 视频标题 */
  const videoTitle = computed(() => {
    return videoDetail.value?.sourceVideoName;
  });

  /** 视频描述 */
  const videoDescription = computed(() => {
    return videoDetail.value?.description || '';
  });

  /** 关联文档 */
  const videoPdfUrl = computed(() => {
    return videoDetail.value?.pdfUrl || '';
  });

  const videoPdfTitle = computed(() => {
    return videoDetail.value?.pdfTitle || '';
  });

  /** 视频总计 */
  const videoSummary = computed(() => {
    return videoDetail.value?.summary;
  });

  /** SEO 页面信息 */
  const seoPage = computed(() => {
    return videoDetail.value?.player?.seoPage;
  });

  function getVideoThumbnailUrl(detail?: VideoDetail | null) {
    return detail?.thumbnailUrl || detail?.player?.thumbnailUrl;
  }

  /** 设置视频详情 */
  function setVideoDetail(detail?: VideoDetail) {
    videoId.value = detail?.sourceVideoId || detail?.videoId || '';
    videoDetail.value = detail;
  }

  const fromRouter = ref<{ name: RouterName; params?: RouteParamsGeneric }>();

  function setFromRouter(from: RouteLocationNormalizedLoaded) {
    const name = from.name as RouterName | undefined;
    const params = from.params;

    if (!name) {
      fromRouter.value = undefined;
    } else {
      fromRouter.value = {
        name,
        params,
      };
    }
  }

  return {
    videoId,
    videoDetail,
    videoTitle,
    videoDescription,
    videoPdfUrl,
    videoPdfTitle,
    videoSummary,
    seoPage,
    setVideoDetail,
    getVideoThumbnailUrl,
    fromRouter,
    setFromRouter,
  };
});
