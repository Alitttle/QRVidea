import { request } from '@/request';

export type ContentType = 'video' | 'image' | 'audio' | 'file' | 'link';
export interface ContentItem {
  id: string;
  type: ContentType;
  name: string;
  mime: string;
  size: number;
  url: string | null;
  status: 'pending' | 'active' | 'deleted';
  createdAt: number;
}
export const getContentList = (params: {
  page: number;
  keyword: string;
  trash: string;
}) =>
  request.get<{ list: ContentItem[]; total: number }, typeof params>(
    '/content',
    params
  );
export const saveContentLink = (url: string) =>
  request.post<ContentItem, { url: string }>('/content/link', { url });
export const changeContent = (
  id: string,
  action: 'delete' | 'restore' | 'purge'
) => request.post<null, undefined>(`/content/${id}/${action}`, undefined);

const fallbackMime: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  m4v: 'video/x-m4v',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  aac: 'audio/aac',
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  zip: 'application/zip'
};
export async function uploadContent(
  file: File,
  signal: AbortSignal
): Promise<string> {
  const mime =
    file.type ||
    fallbackMime[file.name.split('.').at(-1)?.toLowerCase() || ''] ||
    'application/octet-stream';
  const grant = await request.post<
    { id: string; upload: { url: string; fields: Record<string, string> } },
    { name: string; size: number; mime: string }
  >('/content/upload', { name: file.name, size: file.size, mime });
  try {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const body = new FormData();
    for (const [key, value] of Object.entries(grant.upload.fields))
      body.append(key, value);
    body.append('file', file);
    const uploaded = await fetch(grant.upload.url, {
      method: 'POST',
      body,
      signal,
      credentials: 'omit'
    });
    if (!uploaded.ok) throw new Error('Upload failed');
    await request.post<ContentItem, undefined>(
      `/content/${grant.id}/complete`,
      undefined
    );
    return grant.id;
  } catch (error) {
    await request
      .post<
        null,
        undefined
      >(`/content/${grant.id}/cancel`, undefined, { suppressErrorToast: true })
      .catch(() => undefined);
    throw error;
  }
}
