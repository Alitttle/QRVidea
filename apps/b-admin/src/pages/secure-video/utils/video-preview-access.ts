import type { GetVideoListItem } from '@/types/secure-video';

export function canShareVideo(status: number | string | undefined): boolean {
  const value = Number(status);
  return value === 60 || value === 61;
}

export function canPreviewBeforePublish(status: number | string | undefined): boolean {
  return [50, 51, 52].includes(Number(status));
}

export function getOwnerPreviewMp4(
  videos: GetVideoListItem[],
  videoId: string
): string {
  const row = videos.find((video) => video.video_pool_id === videoId);
  if (!canPreviewBeforePublish(row?.status) && !canShareVideo(row?.status)) return '';

  const ext = row?.ext;
  if (!ext) return '';
  const options = [
    ext.default_videolink,
    ext.mp4_link3,
    ext.mp4_link2,
    ext.mp4_link1
  ];
  return options.find((url) => url && /\.mp4(?:[?#]|$)/i.test(url)) || '';
}
