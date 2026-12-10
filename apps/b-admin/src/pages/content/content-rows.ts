import type { ContentItem, ContentType } from '@/apis/content';
import type { MaterialItem } from '@/types/material';
import type { GetVideoListItem } from '@/types/secure-video';

export interface ContentThumbnailSources {
  image?: string;
  video?: string;
}

export interface ContentRow {
  id: string;
  source: 'content' | 'video' | 'material';
  type: ContentType;
  name: string;
  size: number;
  createdAt: number;
  url: string;
  thumbnail?: ContentThumbnailSources;
  shareable: boolean;
}
export function contentRow(
  item: ContentItem,
  base: string,
  sourceUrl: string
): ContentRow {
  let thumbnail: ContentThumbnailSources | undefined;
  if (item.status === 'active') {
    if (item.type === 'image') thumbnail = { image: sourceUrl };
    if (item.type === 'video') thumbnail = { video: sourceUrl };
  }
  return {
    ...item,
    source: 'content',
    size: Number(item.size),
    createdAt: Number(item.createdAt),
    url:
      item.type === 'link' ? item.url || '' : base + '#/tools/share/' + item.id,
    thumbnail,
    shareable: true
  };
}
export function videoRow(
  item: GetVideoListItem,
  url: string,
  thumbnail?: ContentThumbnailSources
): ContentRow {
  return {
    id: item.video_pool_id,
    source: 'video',
    type: 'video',
    name: item.title,
    size: Number(item.size) || 0,
    createdAt: Number(item.ptime) || 0,
    url,
    thumbnail,
    shareable: [60, 61].includes(Number(item.status))
  };
}
export function materialRow(item: MaterialItem): ContentRow {
  return {
    id: item.materialId,
    source: 'material',
    type: item.type === 'pdf' ? 'file' : item.type,
    name: item.title || item.originalFilename,
    size: Number(item.fileSize) || 0,
    createdAt: new Date(item.ptime || '').getTime() || 0,
    url: item.shareUrl || '',
    thumbnail: item.type === 'image' ? { image: item.fileUrl } : undefined,
    shareable: Boolean(item.shareUrl)
  };
}
export function mergeContentRows(rows: ContentRow[]): ContentRow[] {
  return [
    ...new Map(rows.map((row) => [row.source + ':' + row.id, row])).values()
  ].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}
