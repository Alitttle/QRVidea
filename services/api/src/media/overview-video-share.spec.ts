import { BadRequestException, NotFoundException } from '@nestjs/common';
import type Redis from 'ioredis';
import { RustfsProvider } from '../storage/rustfs.provider';
import type { StorageProviderFactory } from '../storage/storage-provider.factory';
import { OverviewVideoShareService } from './overview-video-share.service';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    rustfsConfig: {
      publicEndpoint: 'https://share-storage.example',
      buckets: { video: 'vod-upload' },
      accessKey: 'test-key',
      secretKey: 'test-secret',
    },
  },
}));

describe('OverviewVideoShareService', () => {
  const example = { name: 'test.mp4', mime: 'video/mp4', size: 1024 };
  const id = 'v-' + 'a'.repeat(32);
  const evalReserve = jest.fn().mockResolvedValue(1);
  const get = jest.fn().mockResolvedValue(JSON.stringify(example));
  const head = jest.fn().mockResolvedValue(example.size);
  const remove = jest.fn().mockResolvedValue(true);
  const due = jest.fn().mockResolvedValue([id]);
  const zrem = jest.fn();
  const provider = Object.assign(Object.create(RustfsProvider.prototype), {
    headObjectSize: head, deleteObject: remove,
  });
  const redis = { eval: evalReserve, get, zrangebyscore: due, zrem } as unknown as Redis;
  const service = new OverviewVideoShareService(redis, {
    getProvider: () => provider,
  } as unknown as StorageProviderFactory);

  beforeEach(() => jest.clearAllMocks());

  it('scopes a short upload grant to one video object and its declared byte count', async () => {
    const grant = await service.prepare(example);
    const key = 'overview-video-share/' + grant.id;
    const policy = JSON.parse(Buffer.from(grant.upload.fields.policy, 'base64').toString());
    expect(grant.upload.fields.key).toBe(key);
    expect(policy.conditions).toEqual(expect.arrayContaining([
      { key }, { 'Content-Type': example.mime }, ['content-length-range', 1024, 1024],
    ]));
    expect(evalReserve).toHaveBeenCalledTimes(1);
  });

  it('rejects active content, oversized files, and exhausted capacity', async () => {
    await expect(service.prepare({ ...example, mime: 'text/html' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.prepare({ ...example, size: 512 * 1024 ** 2 + 1 })).rejects.toBeInstanceOf(BadRequestException);
    expect(evalReserve).not.toHaveBeenCalled();
    evalReserve.mockResolvedValueOnce(0);
    await expect(service.prepare(example)).rejects.toMatchObject({ status: 429 });
  });

  it('accepts images so a scanned code can show the picture on another phone', async () => {
    const image = { name: 'qridea.png', mime: 'image/png', size: 2_048 };
    const grant = await service.prepare(image);
    const policy = JSON.parse(Buffer.from(grant.upload.fields.policy, 'base64').toString());
    expect(policy.conditions).toEqual(expect.arrayContaining([
      { key: 'overview-video-share/' + grant.id }, { 'Content-Type': 'image/png' },
    ]));
    // SVG 可以内嵌脚本，不能因为开了图片就一起放进来。
    await expect(service.prepare({ ...image, mime: 'image/svg+xml' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reads only completed, unexpired remote shares', async () => {
    await expect(service.describe(id)).resolves.toEqual(example);
    head.mockResolvedValueOnce(null);
    await expect(service.describe(id)).rejects.toBeInstanceOf(NotFoundException);
    get.mockResolvedValueOnce(null);
    await expect(service.source(id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.source('../video')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('cleans expired objects and retries a failed storage deletion later', async () => {
    remove.mockResolvedValueOnce(false);
    await service.cleanupExpired();
    expect(zrem).not.toHaveBeenCalled();
    await service.cleanupExpired();
    expect(remove).toHaveBeenCalledWith({ bucket: 'video', key: 'overview-video-share/' + id });
    expect(zrem).toHaveBeenCalledWith(expect.stringContaining('cleanup'), id);
  });
});
