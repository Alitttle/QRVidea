import { CopyObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { RustfsProvider } from './rustfs.provider';
import { CosService } from '../cos/cos.service';
import config from '../config';

describe('private material replacement uses bounded S3 operations', () => {
  const originalMode = config.deployMode;
  const provider = Object.create(RustfsProvider.prototype) as RustfsProvider;
  const cos = Object.create(CosService.prototype) as CosService;
  const send = jest.fn();
  beforeEach(() => {
    config.deployMode = 'private';
    send.mockReset().mockResolvedValue({});
    Object.assign(provider, {
      internalClient: { send },
      rustfs: {
        publicEndpoint: 'https://storage.test',
        region: 'us-east-1',
        accessKey: 'fixture-access',
        secretKey: 'fixture-never-send-secret',
        buckets: { material: 'vod-material' },
      },
    });
    Object.assign(cos, { storageFactory: { getProvider: () => provider } });
  });
  afterAll(() => {
    config.deployMode = originalMode;
  });

  it.each([
    ['image', 50],
    ['audio', 200],
    ['pdf', 100],
  ] as const)(
    'issues a unique temporary prefix and type limit for %s',
    async (type, mb) => {
      const result = await cos.getMaterialReplaceUpload({
        userId: 'owner',
        materialId: 'file1',
        targetKey: 'owner/uploadmaterial/original.pdf',
        type,
      });
      expect(result.success).toBe(true);
      const data = result.data!;
      expect(data.maxFileSize).toBe(mb * 1024 ** 2);
      expect(data.upload.provider).toBe('rustfs');
      expect(JSON.stringify(data)).not.toContain('fixture-never-send-secret');
      const upload = data.upload as any;
      expect(data.tempKey).toMatch(
        /^owner\/uploadmaterial\/\d{8}\/replace-tmp\/file1-[\w-]+\/replacement\.pdf$/,
      );
      expect(data.tempKey.startsWith(upload.dir)).toBe(true);
      const policy = JSON.parse(
        Buffer.from(upload.postPolicy.fields.policy, 'base64').toString(),
      );
      expect(policy.conditions).toContainEqual([
        'starts-with',
        '$key',
        upload.dir,
      ]);
      expect(policy.conditions).toContainEqual([
        'content-length-range',
        1,
        data.maxFileSize,
      ]);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('caps an audio replacement at 100 MB for trials and rejects a foreign target', async () => {
    const args = {
      userId: 'owner',
      materialId: 'file1',
      targetKey: 'owner/uploadmaterial/a.mp3',
      type: 'audio' as const,
      maxBytes: 100 * 1024 ** 2,
    };
    expect((await cos.getMaterialReplaceUpload(args)).data!.maxFileSize).toBe(
      args.maxBytes,
    );
    expect(
      (
        await cos.getMaterialReplaceUpload({
          ...args,
          targetKey: 'other/uploadmaterial/a.mp3',
        })
      ).success,
    ).toBe(false);
  });

  it('copies to the original stable key, preserving metadata, then supports temporary cleanup', async () => {
    const source = 'owner/uploadmaterial/replace-tmp/file1/guía 100%.pdf';
    const target = 'owner/uploadmaterial/original.pdf';
    await cos.replaceMaterialObject(source, target);
    expect(send.mock.calls[0][0]).toBeInstanceOf(CopyObjectCommand);
    expect(send.mock.calls[0][0].input).toEqual({
      Bucket: 'vod-material',
      Key: target,
      CopySource:
        'vod-material/' + source.split('/').map(encodeURIComponent).join('/'),
      MetadataDirective: 'COPY',
    });
    await cos.deleteMaterialObject(source);
    expect(send.mock.calls[1][0]).toBeInstanceOf(DeleteObjectCommand);
    expect(send.mock.calls[1][0].input).toEqual({
      Bucket: 'vod-material',
      Key: source,
    });
  });

  it('propagates storage copy errors instead of reporting a successful replacement', async () => {
    send.mockRejectedValueOnce(new Error('storage unavailable'));
    await expect(
      cos.replaceMaterialObject('owner/temp.pdf', 'owner/original.pdf'),
    ).rejects.toThrow('storage unavailable');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
