import { request } from '@/request';
import { getStoredAuthToken } from '@/utils/auth-session';
import { TOKEN_KEY } from '@/utils/const';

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
  request.post<ContentItem, { url: string }>('/content/link', { url }, { suppressErrorToast: true });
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

export class ContentUploadError extends Error {
  constructor(
    readonly phase: 'prepare' | 'storage' | 'complete',
    readonly cause: unknown,
    readonly status?: number
  ) {
    super(`Content upload failed during ${phase}`);
  }
}

export async function uploadContent(
  file: File,
  signal: AbortSignal
): Promise<string> {
  const extension = file.name.split('.').at(-1)?.toLowerCase() || '';
  const mime = file.type && file.type !== 'application/octet-stream'
    ? file.type
    : fallbackMime[extension] || 'application/octet-stream';
  const token = getStoredAuthToken();
  const options = {
    suppressErrorToast: true,
    useToken: false,
    headers: { [TOKEN_KEY]: token }
  };
  const grant = await request.post<
    { id: string; upload: { url: string; fields: Record<string, string> } },
    { name: string; size: number; mime: string }
  >('/content/upload', { name: file.name, size: file.size, mime }, options)
    .catch((error) => { throw new ContentUploadError('prepare', error); });
  if (!grant?.id || typeof grant.upload?.url !== 'string' || !grant.upload.fields) {
    throw new ContentUploadError('prepare', undefined);
  }
  try {
    if (signal.aborted || getStoredAuthToken() !== token) throw new DOMException('Aborted', 'AbortError');
    const body = new FormData();
    for (const [key, value] of Object.entries(grant.upload.fields))
      body.append(key, value);
    body.append('file', file);
    const uploaded = await fetch(grant.upload.url, {
      method: 'POST',
      body,
      signal,
      credentials: 'omit'
    }).catch((error) => { throw new ContentUploadError('storage', error); });
    if (!uploaded.ok) throw new ContentUploadError('storage', undefined, uploaded.status);
    if (signal.aborted || getStoredAuthToken() !== token) throw new DOMException('Aborted', 'AbortError');
    await request.post<ContentItem, undefined>(
      `/content/${grant.id}/complete`,
      undefined,
      options
    ).catch((error) => { throw new ContentUploadError('complete', error); });
    return grant.id;
  } catch (error) {
    if (getStoredAuthToken() === token) {
      void request.post<null, undefined>(`/content/${grant.id}/cancel`, undefined, options)
        .catch(() => undefined);
    }
    throw error;
  }
}
