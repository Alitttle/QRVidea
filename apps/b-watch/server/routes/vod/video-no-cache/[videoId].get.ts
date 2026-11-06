import {
  fetchRemoteVideoDetail,
  normalizeVodRouteParam,
  type VideoDetailResponse,
} from "../../../utils/vod-video-detail";

export default defineEventHandler(async (event): Promise<VideoDetailResponse> => {
  const videoId = normalizeVodRouteParam(getRouterParam(event, "videoId"));
  const { serviceApiDomain, serviceApiReferer } = useRuntimeConfig(event);

  if (!videoId) {
    throw createError({
      statusCode: 400,
      statusMessage: "videoId is required",
    });
  }

  if (!serviceApiDomain) {
    throw createError({
      statusCode: 500,
      statusMessage: "NUXT_SERVICE_API_DOMAIN is not configured",
    });
  }

  const response = await fetchRemoteVideoDetail({
    serviceApiDomain,
    serviceApiReferer,
    videoId,
    noCache: true,
  });

  return response;
});
