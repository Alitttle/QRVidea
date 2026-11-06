import { createHmac } from 'node:crypto';

export type RustfsPostPolicy = {
  url: string;
  fields: Record<string, string>;
};

/** A signed upload grant contains no signing secret and can only write its prefix. */
export function createRustfsPostPolicy(options: {
  endpoint: string;
  bucket: string;
  region: string;
  accessKey: string;
  secretKey: string;
  dir: string;
  expiresIn: number;
  maxBytes: number;
  now?: Date;
}): RustfsPostPolicy {
  if (!options.dir || options.dir.startsWith('/') || !options.dir.endsWith('/') ||
      options.dir.split('/').some(part => part === '.' || part === '..') ||
      !Number.isSafeInteger(options.maxBytes) || options.maxBytes < 1 ||
      options.expiresIn < 1 || options.expiresIn > 3600) {
    throw new Error('Invalid upload policy scope');
  }
  const now = options.now || new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const date = amzDate.slice(0, 8);
  const region = options.region || 'us-east-1';
  const credential = `${options.accessKey}/${date}/${region}/s3/aws4_request`;
  const fields = {
    'x-amz-algorithm': 'AWS4-HMAC-SHA256',
    'x-amz-credential': credential,
    'x-amz-date': amzDate,
    success_action_status: '204',
  };
  const policy = Buffer.from(JSON.stringify({
    expiration: new Date(now.getTime() + options.expiresIn * 1000).toISOString(),
    conditions: [
      { bucket: options.bucket },
      ...Object.entries(fields).map(([key, value]) => ({ [key]: value })),
      ['starts-with', '$key', options.dir],
      ['starts-with', '$Content-Type', ''],
      ['content-length-range', 1, options.maxBytes],
    ],
  })).toString('base64');
  const hmac = (key: string | Buffer, value: string) =>
    createHmac('sha256', key).update(value).digest();
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${options.secretKey}`, date), region), 's3'), 'aws4_request');
  return {
    url: `${options.endpoint.replace(/\/+$/, '')}/${encodeURIComponent(options.bucket)}`,
    fields: { ...fields, policy, 'x-amz-signature': hmac(signingKey, policy).toString('hex') },
  };
}
