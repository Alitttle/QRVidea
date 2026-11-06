export type VodDomainPair = {
  mp4: string;
  m3u8: string;
};

export type BuildEncodedVideoThumbUrlOptions = {
  timestamp?: number;
  domains?: VodDomainPair;
  /**
   * 私有化：将 mp4 URL 的 origin 替换为 nginx-vod 基址（保留 pathname）。
   * 服务端拉取截帧时应传集群内地址（如 http://nginx-vod:8080）。
   */
  hlsBaseUrl?: string;
};

/** 从编码 mp4 URL 构造 CDN / nginx-vod 首帧截图地址，规则与 global-live-server 一致 */
export function buildEncodedVideoThumbUrl(
  mp4Url: string,
  width: number,
  options?: BuildEncodedVideoThumbUrlOptions,
): string {
  const timestamp = options?.timestamp ?? 1000;
  const mp4Domain = options?.domains?.mp4 ?? 'video.kingswayvideo.com';
  const m3u8Domain = options?.domains?.m3u8 ?? 'video-hls.kingswayvideo.com';

  let hlsMp4Url = mp4Url;
  if (options?.hlsBaseUrl) {
    const parsed = new URL(hlsMp4Url);
    const base = options.hlsBaseUrl.replace(/\/$/, '');
    hlsMp4Url = `${base}${parsed.pathname}`;
  } else if (hlsMp4Url.includes(`://${mp4Domain}/`)) {
    hlsMp4Url = hlsMp4Url.replace(`://${mp4Domain}/`, `://${m3u8Domain}/`);
  }

  const parsed = new URL(hlsMp4Url);
  return `${parsed.protocol}//${parsed.host}${parsed.pathname}/thumb-${timestamp}-w${width}.jpg`;
}

/** 从编码产物路径解析宽高，例如 608_1080_0.mp4 */
export function parseEncodedMp4Dimensions(
  mp4Url: string,
): { width: number; height: number } | null {
  const match = mp4Url.match(/(\d+)_(\d+)_\d+\.mp4(?:\?|$|\/)/);
  if (!match) {
    return null;
  }
  return {
    width: Number(match[1]),
    height: Number(match[2]),
  };
}
