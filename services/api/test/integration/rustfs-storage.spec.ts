import {
  CreateBucketCommand,
  DeleteBucketCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';
import { RustfsProvider } from '../../src/storage/rustfs.provider';
import {
  createRustfsPostPolicy,
  RustfsPostPolicy,
} from '../../src/storage/rustfs-post-policy';
import config from '../../src/config';

// Fixed disposable endpoint and credentials; never use application or production storage settings.
if (process.env.QRVIDEA_RUSTFS_TEST !== '1')
  throw Error(
    'Requires QRVIDEA_RUSTFS_TEST=1 and isolated RustFS on 127.0.0.1:19000',
  );
const endpoint = 'http://127.0.0.1:19000';
const accessKey = 'qrvidea-test-access';
const secretKey = 'qrvidea-test-secret-never-production';
const bucket = `qrvidea-validation-${process.pid}-${Date.now()}`;
const client = new S3Client({
  endpoint,
  region: 'us-east-1',
  forcePathStyle: true,
  credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
});

async function post(
  policy: RustfsPostPolicy,
  key: string,
  bytes: Uint8Array,
  filename = 'fixture.pdf',
) {
  const form = new FormData();
  for (const [name, value] of Object.entries(policy.fields))
    form.append(name, value);
  form.append('key', key);
  form.append('Content-Type', 'application/pdf');
  form.append('file', new Blob([bytes], { type: 'application/pdf' }), filename);
  return fetch(policy.url, { method: 'POST', body: form });
}

describe('bounded upload and replacement against real isolated RustFS', () => {
  let provider: RustfsProvider;
  const original = config.rustfsConfig;
  beforeAll(async () => {
    const health = await fetch(`${endpoint}/health`);
    expect((await health.json()).service).toBe('rustfs-endpoint');
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    config.rustfsConfig = {
      internalEndpoint: endpoint,
      publicEndpoint: endpoint,
      accessKey,
      secretKey,
      region: 'us-east-1',
      buckets: { material: bucket, video: bucket, mp4: bucket },
    };
    provider = new RustfsProvider();
  });
  afterAll(async () => {
    config.rustfsConfig = original;
    const objects = await client.send(
      new ListObjectsV2Command({ Bucket: bucket }),
    );
    if (objects.Contents?.length)
      await client.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: objects.Contents.map(({ Key }) => ({ Key })) },
        }),
      );
    await client.send(new DeleteBucketCommand({ Bucket: bucket }));
    client.destroy();
    (provider as any)?.internalClient.destroy();
    (provider as any)?.publicClient.destroy();
  });

  it('uploads a Unicode filename, reads actual size and signed ranges, and keeps anonymous access private', async () => {
    const grant = (await provider.getMaterialUploadCredential(
      'owner',
      true,
      64,
    ))!;
    const key = `${grant.dir}视频 guía 100% #?.pdf`;
    const bytes = Buffer.from('0123456789abcdef');
    const response = await post(
      grant.postPolicy!,
      key,
      bytes,
      '视频 guía 100% #?.pdf',
    );
    expect({ status: response.status, body: await response.text() }).toEqual({
      status: 204,
      body: '',
    });
    expect(await provider.headObjectSize('material', key)).toBe(bytes.length);
    expect(
      provider.parseObjectRef(
        provider.getPublicUrl({ bucket: 'material', key }),
      ),
    ).toMatchObject({ key });
    expect(
      (await fetch(provider.getPublicUrl({ bucket: 'material', key }))).status,
    ).toBe(403);
    const read = await fetch(
      await provider.presignGet({ bucket: 'material', key }),
      { headers: { Range: 'bytes=3-7' } },
    );
    expect(read.status).toBe(206);
    expect(read.headers.get('content-range')).toBe('bytes 3-7/16');
    expect(await read.text()).toBe('34567');
  });

  it.each(['foreign-prefix', 'oversized', 'expired', 'tampered'] as const)(
    'rejects %s without creating an object',
    async (kind) => {
      const grant = (await provider.getMaterialUploadCredential(
        'owner',
        true,
        8,
      ))!;
      let key = `${grant.dir}${kind}.pdf`;
      let policy = grant.postPolicy!;
      if (kind === 'foreign-prefix') key = `other/uploadmaterial/${kind}.pdf`;
      if (kind === 'expired')
        policy = createRustfsPostPolicy({
          endpoint,
          bucket,
          accessKey,
          secretKey,
          region: 'us-east-1',
          dir: grant.dir,
          maxBytes: 8,
          expiresIn: 1,
          now: new Date(Date.now() - 60000),
        });
      if (kind === 'tampered')
        policy = {
          ...policy,
          fields: { ...policy.fields, 'x-amz-signature': '0'.repeat(64) },
        };
      const response = await post(
        policy,
        key,
        Buffer.alloc(kind === 'oversized' ? 9 : 4, 65),
      );
      expect(await response.text()).toContain('<Code>');
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
      expect(await provider.headObjectSize('material', key)).toBeNull();
    },
  );

  it('accepts the trial video limit of 100 MiB and rejects one extra byte', async () => {
    const limit = 100 * 1024 ** 2;
    const grant = (await provider.getVideoUploadCredential(limit))!;
    const acceptedKey = `${grant.dir}trial-limit.mp4`;
    const accepted = await post(
      grant.postPolicy!,
      acceptedKey,
      Buffer.alloc(limit, 65),
      'trial-limit.mp4',
    );
    expect({ status: accepted.status, body: await accepted.text() }).toEqual({
      status: 204,
      body: '',
    });
    expect(await provider.headObjectSize('video', acceptedKey)).toBe(limit);
    const rejectedKey = `${grant.dir}trial-too-large.mp4`;
    const rejected = await post(
      grant.postPolicy!,
      rejectedKey,
      Buffer.alloc(limit + 1, 65),
      'trial-too-large.mp4',
    );
    expect(rejected.status).toBeGreaterThanOrEqual(400);
    expect(rejected.status).toBeLessThan(500);
    expect(await rejected.text()).toContain('<Code>');
    expect(await provider.headObjectSize('video', rejectedKey)).toBeNull();
  }, 60000);

  it('replaces an existing object at its stable URL and deletes the temporary upload', async () => {
    const target = 'owner/uploadmaterial/原件 guía 100% #?.pdf';
    const stableUrl = await provider.uploadObject({
      bucket: 'material',
      key: target,
      body: Buffer.from('old'),
      contentType: 'application/pdf',
    });
    expect(stableUrl).toBeTruthy();
    const grant = await provider.getMaterialReplaceUploadCredential(
      'owner',
      'material1',
      'pdf',
      64,
    );
    expect(
      (
        await post(
          grant.upload.postPolicy!,
          grant.tempKey,
          Buffer.from('new replacement'),
        )
      ).status,
    ).toBe(204);
    await provider.copyMaterialObject(grant.tempKey, target);
    expect(provider.getPublicUrl({ bucket: 'material', key: target })).toBe(
      stableUrl,
    );
    const read = await fetch(
      await provider.presignGet({ bucket: 'material', key: target }),
    );
    expect(read.status).toBe(200);
    expect(read.headers.get('content-type')).toContain('application/pdf');
    expect(await read.text()).toBe('new replacement');
    expect(await provider.headObjectSize('material', target)).toBe(15);
    expect(
      await provider.deleteObject({ bucket: 'material', key: grant.tempKey }),
    ).toBe(true);
    expect(await provider.headObjectSize('material', grant.tempKey)).toBeNull();
  });
});
