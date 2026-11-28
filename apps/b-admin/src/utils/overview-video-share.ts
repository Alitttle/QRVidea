import { resolveApiHost } from '@/utils/vod-private-runtime';

const base = () => resolveApiHost('/backend-api').replace(/\/$/, '') + '/media/overview-video-share';

const videoMimeByExtension: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ogv: 'video/ogg',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
  '3gp': 'video/3gpp'
};

export function isSharedVideoId(id: string): boolean {
  return /^v-[a-f0-9]{32}$/.test(id);
}

export async function uploadSharedVideo(file: File, signal: AbortSignal): Promise<string> {
  const extension = file.name.split('.').at(-1)?.toLowerCase() || '';
  const mime = file.type.startsWith('video/') ? file.type : videoMimeByExtension[extension];
  const response = await fetch(base(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, size: file.size, mime }),
    credentials: 'omit',
    signal
  });
  if (!response.ok) throw new Error('Unable to prepare the video share');
  const { id, upload } = await response.json() as {
    id: string;
    upload: { url: string; fields: Record<string, string> };
  };
  if (!isSharedVideoId(id)) throw new Error('Invalid video share ID');
  const body = new FormData();
  for (const [key, value] of Object.entries(upload.fields)) body.append(key, value);
  body.append('file', file);
  const uploaded = await fetch(upload.url, { method: 'POST', body, signal, credentials: 'omit' });
  if (!uploaded.ok) throw new Error('Unable to upload the video share');
  return id;
}

export async function readSharedVideo(id: string, signal: AbortSignal) {
  const url = base() + '/' + id;
  const response = await fetch(url, { credentials: 'omit', signal });
  if (!response.ok) return null;
  const metadata = await response.json() as { name: string; size: number };
  return { ...metadata, type: 'video' as const, url: url + '/source' };
}
