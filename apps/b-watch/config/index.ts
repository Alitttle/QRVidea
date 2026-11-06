import { DEFAULT_HLS_DOMAIN } from "../utils/hls-domain";

export { DEFAULT_HLS_DOMAIN };

export const assetConfig = {
  /** 腾讯 cos 域名 */
  cosDomain: "https://static.kingswayvideo.com",
  /**
   * HLS 切片域名。
   * 私有化：优先读 NUXT_PUBLIC_VOD_HLS_DOMAIN（构建期 / SSR process.env）；
   * 客户端请用 resolveHlsDomain(useRuntimeConfig().public.vodHlsDomain)。
   */
  get hlsDomain(): string {
    const fromEnv =
      typeof process !== "undefined"
        ? process.env.NUXT_PUBLIC_VOD_HLS_DOMAIN?.trim()
        : undefined;
    return (fromEnv || DEFAULT_HLS_DOMAIN).replace(/\/$/, "");
  },
};
