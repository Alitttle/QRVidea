import {
  fetchRemoteVideoDetail,
  normalizeVodRouteParam,
  type VideoDetailResponse,
} from "../../../../utils/vod-video-detail";

export default defineEventHandler(async (event): Promise<VideoDetailResponse> => {
  const videoId = normalizeVodRouteParam(getRouterParam(event, "videoId"));
  const lang = normalizeVodRouteParam(getRouterParam(event, "lang"));
  const { serviceApiDomain, serviceApiReferer } = useRuntimeConfig(event);

  if (!videoId || !lang) {
    throw createError({
      statusCode: 400,
      statusMessage: "videoId and lang are required",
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
    lang,
    noCache: true,
  });

  return response;
});
