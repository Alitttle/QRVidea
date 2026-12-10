import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ContentService } from './content.service';
import { RustfsProvider } from '../storage/rustfs.provider';
import ffmpeg from 'fluent-ffmpeg';

describe('account content', () => {
  const id = 'c-' + 'a'.repeat(32);
  const storageId = 'v-' + 'b'.repeat(32);
  let row: any;
  let service: ContentService;
  const records = {
    findOneBy: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    findAndCount: jest.fn(),
  };
  const shares = { prepare: jest.fn(), describe: jest.fn() };
  const trial = {
    isTrial: jest.fn(),
    reserveUploads: jest.fn(),
    registerQr: jest.fn(),
    assertPublic: jest.fn(),
    releaseUpload: jest.fn(),
  };
  const redis = { zrem: jest.fn(), del: jest.fn() };
  const provider = Object.assign(Object.create(RustfsProvider.prototype), {
    deleteObject: jest.fn(),
    presignGet: jest.fn(),
    headObjectSize: jest.fn(),
  });

  beforeEach(() => {
    jest.resetAllMocks();
    row = {
      id,
      userid: 'owner',
      accountId: 'account',
      type: 'image',
      mime: 'image/png',
      size: 100,
      name: 'photo.png',
      storageId,
      url: null,
      status: 'pending',
      createdAt: Date.now(),
    };
    records.findOneBy.mockImplementation(async (where) =>
      where.id === row.id &&
      (!where.userid || where.userid === row.userid) &&
      (!where.status || where.status === row.status)
        ? { ...row }
        : null,
    );
    records.save.mockImplementation(async (value) => {
      row = { ...value };
      return row;
    });
    shares.prepare.mockResolvedValue({
      id: storageId,
      upload: { url: 'https://storage.example', fields: {} },
    });
    shares.describe.mockResolvedValue({
      name: row.name,
      mime: row.mime,
      size: 100,
    });
    provider.deleteObject.mockResolvedValue(true);
    provider.headObjectSize.mockResolvedValue(100);
    service = new ContentService(
      records as any,
      shares as any,
      { getProvider: () => provider } as any,
      trial as any,
      redis as any,
    );
  });

  it.each([
    ['video/mp4', 'video'],
    ['image/png', 'image'],
    ['audio/mpeg', 'audio'],
    ['application/pdf', 'file'],
  ])(
    'keeps %s uploads pending and owned until storage is verified',
    async (mime, type) => {
      const grant = await service.prepare('owner', 'account', {
        name: 'test',
        mime,
        size: 100,
      });
      expect(grant.id).toMatch(/^c-[a-f0-9]{32}$/);
      expect(row).toMatchObject({
        userid: 'owner',
        accountId: 'account',
        type,
        status: 'pending',
        storageId,
      });
      expect(redis.zrem).not.toHaveBeenCalled();
      await expect(service.describe(grant.id)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    },
  );

  it('checks file completion, removes the anonymous cleanup schedule and keeps QR IDs stable', async () => {
    const completed = await service.complete('owner', id);
    expect(provider.headObjectSize).toHaveBeenCalledWith(
      'video',
      'overview-video-share/' + storageId,
    );
    expect(completed).toMatchObject({ id, status: 'active' });
    expect(redis.zrem).toHaveBeenCalledWith(
      'qrveo:{overview-video-share}:cleanup',
      storageId,
    );
    await service.complete('owner', id);
    await service.change('owner', id, 'delete');
    await expect(service.describe(id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await service.change('owner', id, 'restore');
    await expect(service.describe(id)).resolves.toMatchObject({
      name: 'photo.png',
      type: 'image',
    });
  });

  it('lists a completed quick-create upload for its owner', async () => {
    records.findAndCount.mockImplementation(async ({ where }) => {
      const entries =
        where.userid === row.userid && where.status === row.status ? [row] : [];
      return [entries, entries.length];
    });

    const grant = await service.prepare('owner', 'account', {
      name: 'catalog.png',
      mime: 'image/png',
      size: 100,
    });
    await expect(service.list('owner', {})).resolves.toEqual({ list: [], total: 0 });

    await service.complete('owner', grant.id);
    await expect(service.list('owner', {})).resolves.toMatchObject({
      total: 1,
      list: [{ id: grant.id, name: 'catalog.png', status: 'active' }],
    });
    await expect(service.list('other', {})).resolves.toEqual({ list: [], total: 0 });
  });

  it('never lets another account complete, delete, restore or purge a record', async () => {
    for (const action of ['delete', 'restore', 'purge'])
      await expect(service.change('other', id, action)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    await expect(service.complete('other', id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(records.save).not.toHaveBeenCalled();
    expect(provider.deleteObject).not.toHaveBeenCalled();
  });

  it('does not publish failed uploads or remove recoverable data on a failed storage purge', async () => {
    provider.headObjectSize.mockResolvedValueOnce(null);
    await expect(service.complete('owner', id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(records.save).not.toHaveBeenCalled();
    row.status = 'deleted';
    provider.deleteObject.mockResolvedValueOnce(false);
    await expect(service.change('owner', id, 'purge')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(records.delete).not.toHaveBeenCalled();
    await service.change('owner', id, 'purge');
    expect(records.delete).toHaveBeenCalledWith({ id, userid: 'owner' });
  });

  it('stores normalized HTTP links once per account and rejects script URLs and credentials', async () => {
    const first = await service.link('owner', 'account', {
      url: 'https://example.com',
    });
    const second = await service.link('owner', 'account', {
      url: 'https://example.com/',
    });
    expect(first.id).toBe(second.id);
    expect(first.url).toBe('https://example.com/');
    await expect(
      service.link('owner', 'account', { url: 'javascript:alert(1)' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.link('owner', 'account', {
        url: 'https://user:secret@example.com',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      await service.link('other', 'other', { url: 'https://example.com' }),
    ).not.toMatchObject({ id: first.id });
  });

  it('scopes normal and trash searches to the token owner, excluding pending uploads', async () => {
    records.findAndCount.mockResolvedValue([[], 0]);
    await service.list('owner', { page: '2', trash: '1' });
    expect(records.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userid: 'owner', status: 'deleted' },
        skip: 25,
        take: 25,
      }),
    );
    await service.list('other', {});
    expect(records.findAndCount).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { userid: 'other', status: 'active' } }),
    );
  });

  it('enforces trial upload, QR and public-access rules', async () => {
    trial.isTrial.mockResolvedValue(true);
    await service.prepare('owner', 'account', {
      name: 'photo.png',
      mime: 'image/png',
      size: 100,
    });
    expect(trial.reserveUploads).toHaveBeenCalledWith('account', [
      { id: row.id, bytes: 100 },
    ]);
    row.status = 'active';
    trial.assertPublic.mockRejectedValueOnce(new Error('expired'));
    await expect(service.describe(row.id)).rejects.toThrow('expired');
  });

  it('releases pending uploads on cancellation without allowing cancellation of published content', async () => {
    await service.change('owner', id, 'cancel');
    expect(trial.releaseUpload).toHaveBeenCalledWith('account', id);
    expect(records.delete).toHaveBeenCalledWith({
      id,
      userid: 'owner',
      status: 'pending',
    });
    row.status = 'active';
    await expect(service.change('owner', id, 'cancel')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('does not bypass the server-verified trial video duration limit', async () => {
    row.type = 'video';
    trial.isTrial.mockResolvedValue(true);
    provider.presignGet.mockResolvedValue('http://storage.test/signed');
    const probe = jest
      .spyOn(ffmpeg, 'ffprobe')
      .mockImplementation(((url: string, callback: any) =>
        callback(null, { format: { duration: 181 } })) as any);
    try {
      await expect(service.complete('owner', id)).rejects.toMatchObject({
        status: 403,
      });
      expect(probe).toHaveBeenCalledWith(
        'http://storage.test/signed',
        expect.any(Function),
      );
      expect(records.save).not.toHaveBeenCalled();
      expect(trial.registerQr).not.toHaveBeenCalled();
      expect(redis.zrem).not.toHaveBeenCalled();
    } finally {
      probe.mockRestore();
    }
  });
});
