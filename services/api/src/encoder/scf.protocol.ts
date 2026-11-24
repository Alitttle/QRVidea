import { createHmac, timingSafeEqual } from 'node:crypto';

export type ScfVariant = {
  width: number;
  height: number;
  bitrate: number;
  audioBitrate: number;
  br: number;
};
export type ScfOutput = { br: number; size: number; totalBytes: number };
export type ScfJob = {
  jobId: string;
  owner: string;
  videoId: string;
  source: { bucket: 'video'; key: string; bytes: number };
  duration: number;
  variants: ScfVariant[];
  status:
    | 'queued'
    | 'invoking'
    | 'running'
    | 'applying'
    | 'succeeded'
    | 'failing'
    | 'failed';
  attempt: number;
  dispatchId: string;
  executionId?: string;
  deadline: number;
  due: number;
  progress?: number;
  outputs?: ScfOutput[];
  applyUntil?: number;
  error?: string;
};
export function canonicalScfJson(value: unknown): string {
  if (Array.isArray(value))
    return '[' + value.map(canonicalScfJson).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(
          (key) =>
            JSON.stringify(key) +
            ':' +
            canonicalScfJson((value as Record<string, unknown>)[key]),
        )
        .join(',') +
      '}'
    );
  if (
    value === undefined ||
    (typeof value === 'number' && !Number.isFinite(value))
  )
    throw Error('Invalid JSON');
  return JSON.stringify(value);
}
export function signScfCallback(
  secret: string,
  timestamp: string,
  body: unknown,
): string {
  return createHmac('sha256', secret)
    .update(`qrvidea-scf-v1\n${timestamp}\n${canonicalScfJson(body)}`)
    .digest('hex');
}
export function verifyScfCallback(
  secret: string,
  timestamp: string,
  signature: string,
  body: unknown,
  now = Date.now(),
): boolean {
  if (
    secret.length < 32 ||
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(now / 1000 - Number(timestamp)) > 300 ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    return false;
  return timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(signScfCallback(secret, timestamp, body), 'hex'),
  );
}
export function scfSegment(value: string): string {
  if (
    !value ||
    value.length > 200 ||
    /[\\/\x00-\x1f]/.test(value) ||
    value === '.' ||
    value === '..'
  )
    throw Error('Invalid SCF path segment');
  return value;
}
export function scfMp4Key(job: ScfJob, variant: ScfVariant): string {
  return [
    job.owner,
    job.videoId,
    'scf',
    job.jobId,
    job.executionId!,
    `${variant.width}_${variant.height}_0.mp4`,
  ]
    .map(scfSegment)
    .join('/');
}
export function isScfEncoder(): boolean {
  return process.env.VOD_ENCODER_BACKEND === 'scf';
}
