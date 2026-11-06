/** 右上，对齐上传页默认水印位置 */
export const DEFAULT_WATERMARK_LOCATION = '2';

export function resolveWatermarkLocation(location?: string | null): string {
  if (location && location !== '0') {
    return location;
  }
  return DEFAULT_WATERMARK_LOCATION;
}
