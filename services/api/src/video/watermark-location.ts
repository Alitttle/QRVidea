/** 右上，对齐上传页 `ext.watermarklocation ?? '2'` */
export const DEFAULT_WATERMARK_LOCATION = '2';

export function resolveWatermarkLocation(
  location?: string | number | null,
): string {
  const value = String(location ?? '');
  if (value && value !== '0') {
    return value;
  }
  return DEFAULT_WATERMARK_LOCATION;
}
