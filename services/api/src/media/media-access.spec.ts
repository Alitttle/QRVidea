import { ForbiddenException } from '@nestjs/common';
import config from '../config';
import { MediaAccessService } from './media-access.service';
import {
  canonicalMediaPath,
  mediaTicketAllows,
  readMediaTicket,
  signMediaTicket,
  MediaTicket,
} from './media-ticket';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { RustfsProvider } from '../storage/rustfs.provider';

describe('scoped private media grants', () => {
  const original = {
    deployMode: config.deployMode,
    rustfsConfig: config.rustfsConfig,
    vodHlsDomain: config.vodHlsDomain,
    vodHlsInternalDomain: config.vodHlsInternalDomain,
    watchDomain: config.watchDomain,
    jwtConfig: config.jwtConfig,
  };
  const findOne = jest.fn(),
    assertPublic = jest.fn();
  const pageFind = jest.fn(),
    albumFind = jest.fn(),
    columnFind = jest.fn();
  const service = new MediaAccessService(
    { findOne } as any,
    { assertPublic } as any,
    {} as any,
    { findOne: pageFind } as any,
    { findOne: albumFind } as any,
    { findOne: columnFind } as any,
  );
  const raw =
    'https://media.example.test/vod-material/owner/uploadmaterial/a%20b.pdf';
  const material = {
    materialId: 'file1',
    userid: 'owner',
    status: 'success',
    fileUrl: raw,
  };
  const context = { kind: 'material' as const, owner: 'owner', id: 'file1' };
  const tokenOf = (url: string) =>
    new URL(url).pathname.split('/stream/')[1].split('/')[0];
  const pool = {
    userid: 'owner',
    video_pool_id: 'video1',
    status: 60,
    ext: JSON.stringify({ password: 'Secret1' }),
  };
  let videoFind: jest.SpyInstance;
  beforeAll(() => {
    Object.assign(config, {
      deployMode: 'private',
      rustfsConfig: {
        publicEndpoint: 'https://media.example.test',
        internalEndpoint: 'http://storage:9000',
        buckets: {
          material: 'vod-material',
          video: 'vod-upload',
          mp4: 'vod-mp4',
        },
      },
      vodHlsDomain: 'https://media.example.test',
      vodHlsInternalDomain: 'http://vod:8080',
      watchDomain: 'https://watch.example.test/watch',
      jwtConfig: {
        ...config.jwtConfig,
        secret: 'isolated-media-test-signing-key',
      },
    });
  });
  afterAll(() => Object.assign(config, original));
  beforeEach(() => {
    findOne.mockReset().mockResolvedValue(material);
    assertPublic.mockReset().mockResolvedValue(undefined);
    pageFind.mockReset();
    albumFind.mockReset();
    columnFind.mockReset();
    videoFind = jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue({ findOne: jest.fn().mockResolvedValue(pool) } as any);
  });
  afterEach(() => videoFind.mockRestore());

  it('serves SCF HLS from signed private S3, retains segment grants and blocks sibling jobs', async () => {
    const provider = Object.create(RustfsProvider.prototype) as RustfsProvider;
    provider.presignGet = jest.fn().mockImplementation(async ({ key }) => 'http://storage:9000/vod-mp4/' + key + '?X-Amz-Signature=fixture');
    const staticMedia = new MediaAccessService({ findOne } as any, { assertPublic } as any, { getProvider: () => provider } as any, {} as any, {} as any, {} as any);
    const path = '/vod-mp4/owner/video1/scf/job/execution/640_360_0.mp4';
    const url = staticMedia.protectUrl('https://media.example.test' + path + '/index.m3u8', { kind: 'video', owner: 'owner', id: 'video1', password: 'Secret1' });
    const token = tokenOf(url), ticket = readMediaTicket(token, config.jwtConfig.secret);
    expect(ticket.staticHls).toBe(true);
    await staticMedia.authorize(token, path + '/seg-00000.ts');
    const upstream = await staticMedia.upstream(ticket, path + '/index.m3u8');
    expect(upstream).toContain('http://storage:9000/');
    expect(provider.presignGet).toHaveBeenCalledWith(expect.objectContaining({ bucket: 'mp4', key: path.slice('/vod-mp4/'.length) + '/index.m3u8' }));
    expect(staticMedia.rewriteManifest('#EXTM3U\nseg-00000.ts\n#EXT-X-ENDLIST', upstream, token, ticket)).toContain('/stream/' + token + path + '/seg-00000.ts');
    expect(mediaTicketAllows(ticket, path.replace('/job/', '/other-job/') + '/seg-00000.ts')).toBe(false);
    const cover = staticMedia.protectUrl('https://media.example.test' + path + '/cover.jpg', { kind: 'page', owner: 'owner', id: 'page1' });
    const coverTicket = readMediaTicket(tokenOf(cover), config.jwtConfig.secret);
    expect(coverTicket.path).toBe(path + '/cover.jpg');
    expect(mediaTicketAllows(coverTicket, path + '/seg-00000.ts')).toBe(false);
  });

  it('binds a public material to its owner, exact current object and server policy', async () => {
    const url = service.protectUrl(raw, context),
      token = tokenOf(url);
    expect(url).toMatch(
      /^https:\/\/watch\.example\.test\/backend-api\/media\/stream\//,
    );
    await expect(
      service.authorize(token, '/vod-material/owner/uploadmaterial/a%20b.pdf'),
    ).resolves.toMatchObject(context);
    expect(assertPublic).toHaveBeenCalledWith('owner');
    await expect(
      service.authorize(token, '/vod-material/other/secret.pdf'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    findOne.mockResolvedValue({
      ...material,
      fileUrl: raw.replace('a%20b', 'replacement'),
    });
    await expect(
      service.authorize(token, '/vod-material/owner/uploadmaterial/a%20b.pdf'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects a tampered or expired ticket, dot segments, slash encodings and wrong scopes', () => {
    const token = tokenOf(service.protectUrl(raw, context));
    expect(() =>
      readMediaTicket(token + 'x', config.jwtConfig.secret),
    ).toThrow();
    const grant = readMediaTicket(token, config.jwtConfig.secret);
    expect(() =>
      readMediaTicket(
        signMediaTicket({ ...grant, exp: 1 }, config.jwtConfig.secret),
        config.jwtConfig.secret,
      ),
    ).toThrow();
    for (const path of [
      '/vod-material/../secret',
      '/vod-material/%2e%2e/secret',
      '/vod-material/a%2fb',
      '/vod-material/a\\b',
      '/vod-material//a',
      '/vod-material/%00',
    ])
      expect(() => canonicalMediaPath(path)).toThrow();
    expect(mediaTicketAllows(grant, grant.path + '/index.m3u8')).toBe(false);
  });
  it('never mints a cross-owner grant or proxies a customer external URL', () => {
    expect(service.protectUrl(raw.replace('/owner/', '/other/'), context)).toBe(
      '',
    );
    expect(
      service.protectUrl('https://customer.test/picture.jpg', context),
    ).toBe('https://customer.test/picture.jpg');
  });
  it('checks expiry on every public byte request, while an authenticated preview grant retains owner read access', async () => {
    const token = tokenOf(service.protectUrl(raw, context));
    assertPublic.mockRejectedValue(
      new ForbiddenException({ code: 'TRIAL_EXPIRED' }),
    );
    await expect(
      service.authorize(token, '/vod-material/owner/uploadmaterial/a%20b.pdf'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const preview = tokenOf(
      service.protectUrl(raw, { ...context, kind: 'preview' }),
    );
    await expect(
      service.authorize(
        preview,
        '/vod-material/owner/uploadmaterial/a%20b.pdf',
      ),
    ).resolves.toMatchObject({ kind: 'preview' });
    findOne.mockResolvedValue(null);
    await expect(
      service.authorize(
        preview,
        '/vod-material/owner/uploadmaterial/a%20b.pdf',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('keeps HLS descendants scoped to one video and revokes on unpublish, password change or expiry', async () => {
    const token = tokenOf(
      service.protectUrl(
        'https://media.example.test/vod-mp4/owner/video1/640_360_0.mp4/index.m3u8',
        { kind: 'video', owner: 'owner', id: 'video1', password: 'Secret1' },
      ),
    );
    const path = '/vod-mp4/owner/video1/640_360_0.mp4/seg-1-v1-a1.ts';
    await expect(service.authorize(token, path)).resolves.toMatchObject({
      hls: true,
    });
    await expect(
      service.authorize(token, path.replace('video1', 'video2')),
    ).rejects.toBeInstanceOf(ForbiddenException);
    for (const invalid of [
      { ...pool, status: 30 },
      { ...pool, userid: 'other' },
      { ...pool, ext: '{' },
      { ...pool, ext: '{"password":"changed"}' },
    ]) {
      (
        VideoPoolEntityFactory.getRepository('video1').findOne as jest.Mock
      ).mockResolvedValueOnce(invalid);
      await expect(service.authorize(token, path)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    }
    assertPublic.mockRejectedValue(new ForbiddenException());
    await expect(service.authorize(token, path)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
  it('rewrites variant, segment and key URIs without allowing remote or sibling references', () => {
    const token = tokenOf(
      service.protectUrl(
        'https://media.example.test/vod-mp4/owner/video1/a.mp4/index.m3u8',
        { kind: 'video', owner: 'owner', id: 'video1', password: 'Secret1' },
      ),
    );
    const ticket = readMediaTicket(token, config.jwtConfig.secret);
    const upstream = 'http://vod:8080/vod-mp4/owner/video1/a.mp4/index.m3u8';
    const output = service.rewriteManifest(
      '#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="enc.key"\nseg-1.ts\n',
      upstream,
      token,
      ticket,
    );
    expect(output).toContain(
      '/backend-api/media/stream/' + token + ticket.path + '/seg-1.ts',
    );
    expect(output).not.toContain('http://vod:8080');
    expect(output).toContain('/enc.key"');
    for (const bad of [
      'https://evil.test/seg-1.ts',
      '../other.mp4/seg-1.ts',
      'seg-1.ts?scope=other',
    ])
      expect(() =>
        service.rewriteManifest('#EXTM3U\n' + bad, upstream, token, ticket),
      ).toThrow();
  });

  it('restores only an owned and valid grant before saving permanent settings', () => {
    const protectedUrl = service.protectUrl(raw, context);
    const result = service.restoreStoredUrls(
      { cover: protectedUrl, html: `<img src="${protectedUrl}">` },
      ['owner'],
    );
    expect(result).toEqual({ cover: raw, html: `<img src="${raw}">` });
    expect(() =>
      service.restoreStoredUrls({ cover: protectedUrl }, ['other']),
    ).toThrow(ForbiddenException);
    expect(service.restoreStoredUrls('http://%', ['owner'])).toBe('http://%');
  });

  it('uses published parent state and keeps a cover grant confined to the thumbnail', async () => {
    albumFind.mockResolvedValue({ userId: 'owner' });
    const grant = await service.publicContext('album', 'album1');
    const cover =
      'https://media.example.test/vod-mp4/owner/video1/a.mp4/thumb-1000-w608.jpg';
    const token = tokenOf(service.protectUrl(cover, grant));
    await expect(
      service.authorize(
        token,
        '/vod-mp4/owner/video1/a.mp4/thumb-1000-w608.jpg',
      ),
    ).resolves.toBeDefined();
    await expect(
      service.authorize(token, '/vod-mp4/owner/video1/a.mp4/index.m3u8'),
    ).rejects.toThrow();
    albumFind.mockResolvedValue(null);
    await expect(
      service.authorize(
        token,
        '/vod-mp4/owner/video1/a.mp4/thumb-1000-w608.jpg',
      ),
    ).rejects.toThrow();
  });

  it('authorizes only published custom-page paths and rewrites owned relative images and styles', async () => {
    const path =
      '/vod-material/owner/uploadmaterial/custom-page/page1/index.html';
    pageFind.mockResolvedValue({
      userid: 'owner',
      fullHtmlUrl: 'https://media.example.test' + path,
    });
    const url = await service.customPageUrl(
      'page1',
      path.slice('/vod-material/'.length),
    );
    const token = tokenOf(url),
      ticket = readMediaTicket(token, config.jwtConfig.secret);
    const html = service.rewritePageText(
      '<img src="images/a.png"><link href="style.css"><a href="/watch/column/a1">Visit</a><div style="background:url(./b.png)"></div>',
      ticket,
      path,
    );
    expect(html).toContain('/backend-api/media/stream/');
    expect(html).not.toContain('src="images/');
    expect(html).not.toContain('href="style.css"');
    expect(html).toContain('href="/watch/column/a1"');
    await expect(service.customPageUrl('page1', '%00')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.customPageUrl('page1', 'other/private.pdf'),
    ).rejects.toThrow();
    pageFind.mockResolvedValue(null);
    await expect(service.authorize(token, path)).rejects.toThrow();
  });
});
