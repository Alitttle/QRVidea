import { createHmac } from 'node:crypto';
import { createRustfsPostPolicy } from './rustfs-post-policy';

describe('scoped RustFS upload authorization', () => {
  const options = {
    endpoint: 'https://videa.qrveo.com/', bucket: 'vod-material', region: 'us-east-1',
    accessKey: 'fixture-public-id', secretKey: 'fixture-server-secret',
    dir: 'user-a/uploadmaterial/unique-grant/', expiresIn: 3600, maxBytes: 1024,
    now: new Date('2026-11-06T00:00:00Z'),
  };

  it('signs a bounded directory grant without returning the server secret', () => {
    const grant = createRustfsPostPolicy(options);
    const policy = JSON.parse(Buffer.from(grant.fields.policy, 'base64').toString());
    expect(grant.url).toBe('https://videa.qrveo.com/vod-material');
    expect(JSON.stringify(grant)).not.toContain(options.secretKey);
    expect(policy.expiration).toBe('2026-11-06T01:00:00.000Z');
    expect(policy.conditions).toContainEqual(['starts-with', '$key', options.dir]);
    expect(policy.conditions).toContainEqual(['content-length-range', 1, 1024]);
    expect(policy.conditions).toContainEqual({ bucket: options.bucket });
    let key: Buffer = Buffer.from(`AWS4${options.secretKey}`);
    for (const part of ['20261106', options.region, 's3', 'aws4_request']) {
      key = createHmac('sha256', key).update(part).digest();
    }
    expect(grant.fields['x-amz-signature']).toBe(
      createHmac('sha256', key).update(grant.fields.policy).digest('hex'),
    );
  });

  it.each(['', '/', 'user/../', 'user/./'])('rejects unsafe scope %s', dir => {
    expect(() => createRustfsPostPolicy({ ...options, dir })).toThrow();
  });
  it('rejects unbounded size and expiry', () => {
    expect(() => createRustfsPostPolicy({ ...options, maxBytes: 0 })).toThrow();
    expect(() => createRustfsPostPolicy({ ...options, expiresIn: 3601 })).toThrow();
  });
});
