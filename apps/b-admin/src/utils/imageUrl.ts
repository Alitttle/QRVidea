/** 去掉 query/hash 后路径以 .gif 结尾则视为 GIF（转 WebP 会丢帧动画，故不追加 OSS 处理参数）。 */
function isLikelyGifUrl(url: string): boolean {
  const pathOnly = url.split(/[?#]/)[0] || '';
  return /\.gif$/i.test(pathOnly);
}

/**
 * 为图片 URL 添加 OSS WebP 格式处理参数
 * @param url 原始图片 URL
 * @returns 添加了 x-oss-process=image/format,webp 参数的 URL
 */
export function addWebpProcess(url: string): string {
  if (!url) return url;
  if (isLikelyGifUrl(url)) return url;

  const webpFormat = 'image/format,webp';

  // 检查 URL 中是否已有 x-oss-process 参数
  const xOssProcessRegex = /[?&]x-oss-process=([^&]*)/i;
  const match = url.match(xOssProcessRegex);

  if (match && match[1] && match[0]) {
    // 如果已经有 x-oss-process 参数
    const existingValue = match[1];
    const fullMatch = match[0];

    // 检查是否已经包含 image/format,webp
    if (existingValue.includes(webpFormat)) {
      // 已经包含，直接返回原 URL
      return url;
    }

    // 没有包含，需要在现有值后面添加 ,image/format,webp
    const newValue = `${existingValue},${webpFormat}`;
    // 替换整个 x-oss-process=xxx 部分
    return url.replace(
      xOssProcessRegex,
      fullMatch.replace(existingValue, newValue)
    );
  }

  // 没有 x-oss-process 参数，需要添加新的参数
  const hasQuery = url.includes('?');
  const separator = hasQuery ? '&' : '?';

  return `${url}${separator}x-oss-process=${webpFormat}`;
}

export function addWebpProcessForMobile(url: string) {
  if (!url) return url;
  if (isLikelyGifUrl(url)) return url;
  return `${addWebpProcess(url)},image/resize,w_750`;
}
