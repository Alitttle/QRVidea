import { resolveApiHost } from '@/utils/vod-private-runtime';

const base = () => resolveApiHost('/backend-api').replace(/\/$/, '') + '/media/overview-video-share';

export function getContentMediaUrl(id: string): string {
  return resolveApiHost('/backend-api') + '/media/content/' + encodeURIComponent(id);
}

export function getContentLinkQrUrl(id: string): string {
  return new URL(getContentMediaUrl(id) + '/open', window.location.origin).href;
}

/** 浏览器没有给出 MIME 时按扩展名补全（部分安卓相册、微信内置浏览器会留空）。 */
const mimeByExtension: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ogv: 'video/ogg',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
  '3gp': 'video/3gpp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif'
};

const supported = (mime: string) => mime.startsWith('video/') || mime.startsWith('image/');

/** 兼容旧临时分享（v-）与账号内容（c-）的短链 ID。 */
export function isSharedVideoId(id: string): boolean {
  return /^(?:v|c)-[a-f0-9]{32}$/.test(id);
}

function resolveMime(file: File): string {
  if (supported(file.type)) return file.type;
  const extension = file.name.split('.').at(-1)?.toLowerCase() || '';
  return mimeByExtension[extension] || '';
}

/**
 * 上传到服务端分享空间（RustFS 私有桶 + 短期直传授权）。
 * 二维码只带这个短链 ID，手机通过 /source 由 API 代理取流，不再依赖生成端浏览器。
 */
export async function uploadSharedMedia(file: File, signal: AbortSignal): Promise<string> {
  const mime = resolveMime(file);
  if (!mime) throw new Error('Unsupported share type');
  const response = await fetch(base(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, size: file.size, mime }),
    credentials: 'omit',
    signal
  });
  if (!response.ok) throw new Error('Unable to prepare the share');
  const { id, upload } = await response.json() as {
    id: string;
    upload: { url: string; fields: Record<string, string> };
  };
  if (!isSharedVideoId(id)) throw new Error('Invalid share ID');
  const body = new FormData();
  for (const [key, value] of Object.entries(upload.fields)) body.append(key, value);
  body.append('file', file);
  const uploaded = await fetch(upload.url, { method: 'POST', body, signal, credentials: 'omit' });
  if (!uploaded.ok) throw new Error('Unable to upload the share');
  return id;
}

/** 读取服务端分享的元数据；type 由服务端存的 MIME 决定，图片才能渲染成 <img>。 */
export async function readSharedMedia(id: string, signal: AbortSignal) {
  const url = id.startsWith('c-') ? getContentMediaUrl(id) : base() + '/' + id;
  const response = await fetch(url, { credentials: 'omit', signal });
  if (!response.ok) return null;
  const metadata = await response.json() as { name: string; size: number; mime?: string };
  const mime = metadata.mime || '';
  const type = mime.startsWith('image/') ? 'image' as const : mime.startsWith('audio/') ? 'audio' as const : mime.startsWith('video/') ? 'video' as const : 'file' as const;
  return { name: metadata.name, size: metadata.size, type, url: url + '/source' };
}
