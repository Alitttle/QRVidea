import { createHmac, timingSafeEqual } from 'node:crypto';

export type MediaTicket = {
  v: 1;
  owner: string;
  kind:
    | 'video'
    | 'material'
    | 'preview'
    | 'asset-preview'
    | 'album'
    | 'page'
    | 'column';
  id: string;
  path: string;
  hls: boolean;
  /** SCF-generated derivatives live in private S3, rather than nginx-vod. */
  staticHls?: boolean;
  passwordHash?: string;
  exp: number;
};

export function canonicalMediaPath(value: string): string {
  const segments = value
    .replace(/^\//, '')
    .split('/')
    .map((part) => decodeURIComponent(part));
  if (
    segments.length < 2 ||
    segments.some(
      (part) =>
        !part || part === '.' || part === '..' || /[\\/\x00-\x1f]/.test(part),
    )
  )
    throw Error('Invalid media path');
  return '/' + segments.map(encodeURIComponent).join('/');
}

export function signMediaTicket(ticket: MediaTicket, secret: string): string {
  if (
    !secret ||
    secret === 'change-me-in-private-deploy' ||
    secret.startsWith('CHANGE_ME')
  )
    throw Error('Media signing secret is not configured');
  const data = Buffer.from(JSON.stringify(ticket)).toString('base64url');
  return (
    data +
    '.' +
    createHmac('sha256', secret)
      .update('qrveo-media-v1:' + data)
      .digest('base64url')
  );
}

export function readMediaTicket(
  token: string,
  secret: string,
  now = Date.now(),
): MediaTicket {
  if (!token || token.length > 4096) throw Error('Invalid media ticket');
  const [data, signature, extra] = token.split('.');
  if (!data || !signature || extra !== undefined || !/^[\w-]+$/.test(signature))
    throw Error('Invalid media ticket');
  const actual = Buffer.from(signature, 'base64url');
  const expected = createHmac('sha256', secret)
    .update('qrveo-media-v1:' + data)
    .digest();
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw Error('Invalid media signature');
  const ticket = JSON.parse(
    Buffer.from(data, 'base64url').toString(),
  ) as MediaTicket;
  if (
    ticket.v !== 1 ||
    ![
      'video',
      'material',
      'preview',
      'asset-preview',
      'album',
      'page',
      'column',
    ].includes(ticket.kind) ||
    typeof ticket.owner !== 'string' ||
    !ticket.owner ||
    typeof ticket.id !== 'string' ||
    !ticket.id ||
    typeof ticket.hls !== 'boolean' ||
    (ticket.staticHls !== undefined && (ticket.staticHls !== true || !ticket.hls || !/\/scf\/[\w-]+\/[\w-]+\/\d+_\d+_0\.mp4(?:\/cover\.jpg)?$/.test(ticket.path))) ||
    !Number.isSafeInteger(ticket.exp) ||
    ticket.exp * 1000 <= now ||
    canonicalMediaPath(ticket.path) !== ticket.path
  )
    throw Error('Expired or invalid media ticket');
  return ticket;
}

export function mediaTicketAllows(ticket: MediaTicket, path: string): boolean {
  const canonical = canonicalMediaPath(path);
  if (canonical === ticket.path) return true;
  // A VOD grant covers only derivatives of this one MP4, never sibling videos.
  return (
    ticket.hls &&
    canonical.startsWith(ticket.path + '/') &&
    /^[\w.-]+\.(?:m3u8|ts|m4s|mp4|jpg|key)$/.test(
      canonical.slice(ticket.path.length + 1),
    )
  );
}

export const mediaPasswordHash = (password: string, secret: string) =>
  createHmac('sha256', secret)
    .update('qrveo-watch-password:' + password.trim())
    .digest('base64url');
