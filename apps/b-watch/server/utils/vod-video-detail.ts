type VideoDetailPayload = {
  passwordRequired?: boolean;
  player?: {
    passwordRequired?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

export type VideoDetailResponse = {
  statusCode?: number;
  data?: VideoDetailPayload;
  [key: string]: unknown;
};

/**
 * Nitro `[videoId].get` 会把 `/foo.json` 中的 `foo.json` 整段当作参数；
 * 上游 API 又会再拼 `.json`，必须先去掉后缀，否则会变成 `foo.json.json` → video not found。
 */
export function normalizeVodPathSegment(segment: string): string {
  return segment.replace(/\.json$/i, "");
}

/** Mexico / 路由侧命名；与 normalizeVodPathSegment 等价，并兼容空参数。 */
export function normalizeVodRouteParam(param?: string | null): string {
  return normalizeVodPathSegment(param || "");
}

export function sanitizeVerifiedVideoDetailResponse(
  response: VideoDetailResponse,
) {
  if (response?.statusCode !== 200 || !response.data) {
    return response;
  }

  return {
    ...response,
    data: {
      ...response.data,
      passwordRequired: false,
      player: response.data.player
        ? {
            ...response.data.player,
            passwordRequired: false,
          }
        : response.data.player,
    },
  };
}

export async function fetchRemoteVideoDetail(options: {
  serviceApiDomain: string;
  serviceApiReferer?: string;
  videoId: string;
  lang?: string;
  noCache?: boolean;
}): Promise<VideoDetailResponse> {
  const { serviceApiDomain, serviceApiReferer, videoId, lang, noCache } =
    options;
  const basePath = noCache ? "/vod/video-no-cache" : "/vod/video";
  const normalizedVideoId = normalizeVodRouteParam(videoId);
  const normalizedLang = lang ? normalizeVodRouteParam(lang) : undefined;
  const url = normalizedLang
    ? `${serviceApiDomain}${basePath}/${normalizedVideoId}/${normalizedLang}.json`
    : `${serviceApiDomain}${basePath}/${normalizedVideoId}.json`;

  // 显式返回类型，避免 $fetch 按本路由推断时和 handler 互相引用。
  return await $fetch<VideoDetailResponse>(url, {
    headers: serviceApiReferer ? { Referer: serviceApiReferer } : undefined,
  });
}
