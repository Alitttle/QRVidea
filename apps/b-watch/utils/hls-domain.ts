/** 云端默认 HLS 域名（与 config/index DEFAULT_HLS_DOMAIN 保持一致） */
export const DEFAULT_HLS_DOMAIN = "https://video-hls.kingswayvideo.com";

const CLOUD_VIDEO_HOST_MARKER = "://video.kingswayvideo.com/";

/**
 * 解析 HLS 域名：优先 NUXT_PUBLIC_VOD_HLS_DOMAIN（私有化），否则云端默认。
 * @param override 显式覆盖（如来自 useRuntimeConfig().public.vodHlsDomain）
 */
export function resolveHlsDomain(override?: string): string {
  const fromOverride = override?.trim();
  if (fromOverride) {
    return fromOverride.replace(/\/$/, "");
  }

  const fromEnv =
    typeof process !== "undefined"
      ? process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN?.trim()
      : undefined;
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "");
  }

  return DEFAULT_HLS_DOMAIN.replace(/\/$/, "");
}

/**
 * 将源视频 URL 规范为 m3u8。
 * 云端：video.kingswayvideo.com → HLS CDN；私有化：改写到 NUXT_PUBLIC_VOD_HLS_DOMAIN。
 */
export function toM3u8Url(url?: string, hlsDomainOverride?: string): string {
  if (!url) {
    return "";
  }
  if (url.endsWith(".m3u8")) {
    return url;
  }

  let normalizedUrl = url;
  if (normalizedUrl.includes(CLOUD_VIDEO_HOST_MARKER)) {
    const hlsDomain = resolveHlsDomain(hlsDomainOverride);
    const pathAndRest = normalizedUrl.split(CLOUD_VIDEO_HOST_MARKER)[1];
    if (hlsDomain && pathAndRest !== undefined) {
      normalizedUrl = `${hlsDomain}/${pathAndRest}`;
    }
  }

  if (normalizedUrl.endsWith(".mp4")) {
    return `${normalizedUrl}/index.m3u8`;
  }
  return "";
}
