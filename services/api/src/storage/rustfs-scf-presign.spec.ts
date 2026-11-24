import { RustfsProvider } from './rustfs.provider';

describe('SCF public task-scoped transfer signatures', () => {
  const provider = Object.create(RustfsProvider.prototype) as RustfsProvider;
  beforeEach(() =>
    Object.assign(provider, {
      scfTransferClient: undefined,
      rustfs: {
        publicEndpoint: 'https://videa.qrveo.com',
        region: 'us-east-1',
        accessKey: 'fixture',
        secretKey: 'fixture-secret',
        buckets: { video: 'vod-upload', mp4: 'vod-mp4' },
      },
    }),
  );
  it('uses public HTTPS, ten-minute expiry and binds upload content length without empty checksums', async () => {
    const get = new URL(
      await provider.presignScfTransfer('video', 'upload/source.mp4'),
    );
    expect(get.origin + get.pathname).toBe(
      'https://videa.qrveo.com/vod-upload/upload/source.mp4',
    );
    expect(get.searchParams.get('X-Amz-Expires')).toBe('600');
    const put = new URL(
      await provider.presignScfTransfer(
        'mp4',
        'owner/video/scf/job/exec/640_360_0.mp4',
        123,
      ),
    );
    expect(put.pathname).toContain('/vod-mp4/owner/video/scf/job/exec/');
    expect(put.searchParams.get('X-Amz-SignedHeaders')).toContain(
      'content-length',
    );
    expect(put.searchParams.has('x-amz-checksum-crc32')).toBe(false);
    expect(put.href).not.toContain('fixture-secret');
  });
  it('rejects plaintext endpoints, traversal and invalid output sizes', async () => {
    await expect(
      provider.presignScfTransfer('video', '../source'),
    ).rejects.toThrow('Invalid SCF object key');
    for (const size of [undefined, 0, -1, NaN, 11 * 1024 ** 3])
      await expect(
        provider.presignScfTransfer('mp4', 'output', size),
      ).rejects.toThrow('Invalid SCF output size');
    Object.assign(provider, {
      rustfs: { publicEndpoint: 'http://rustfs:9000' },
    });
    await expect(
      provider.presignScfTransfer('video', 'source'),
    ).rejects.toThrow('public HTTPS');
  });
});
