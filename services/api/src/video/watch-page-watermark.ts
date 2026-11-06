import { resolveWatermarkLocation } from './watermark-location';

export type WatchPageWatermark = {
  url: string;
  location: string;
};

export function publicizeWatermarkUrl(
  url: string,
  materialCdnDomain: string,
): string {
  const trimmed = url.trim();
  if (!trimmed) {
    return '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
      .replace(/^http:\/\//i, 'https://')
      .replace(
        'vod-img.oss-cn-shenzhen-internal.aliyuncs.com',
        'img.videocc.net',
      );
  }
  const host = materialCdnDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return `https://${host}/${trimmed.replace(/^\//, '')}`;
}

function extFieldText(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return '';
}

export function resolveWatchPageWatermark(
  ext: Record<string, unknown> | null | undefined,
  materialCdnDomain: string,
): WatchPageWatermark | null {
  const show =
    extFieldText(ext?.watermark_show) ||
    extFieldText(ext?.watermarkshow) ||
    '0';
  const rawUrl = extFieldText(ext?.watermarkurl1);
  if (show !== '1' || !rawUrl) {
    return null;
  }
  const url = publicizeWatermarkUrl(rawUrl, materialCdnDomain);
  if (!url) {
    return null;
  }
  return {
    url,
    location: resolveWatermarkLocation(extFieldText(ext?.watermarklocation)),
  };
}
