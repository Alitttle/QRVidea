export type WatchPageWatermark = {
  url: string;
  location: string;
};

/** 1 左上 2 右上 3 左下 4 右下，缺省与后台默认一致为右上 */
export function resolveWatchPageWatermarkLocation(
  location?: string | null,
): string {
  if (location === '1' || location === '2' || location === '3' || location === '4') {
    return location;
  }
  return '2';
}

export function resolveWatchPageWatermark(
  watermark?: WatchPageWatermark | null,
): WatchPageWatermark | null {
  const url = watermark?.url?.trim() || '';
  if (!url) {
    return null;
  }
  return {
    url,
    location: resolveWatchPageWatermarkLocation(watermark?.location),
  };
}
