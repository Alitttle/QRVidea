import { Test } from '@nestjs/testing';
import { ForbiddenException, INestApplication } from '@nestjs/common';
import { createServer, Server } from 'node:http';
import request from 'supertest';
import config from '../config';
import { MediaController } from './media.controller';
import { MediaAccessService } from './media-access.service';
import { RustfsProvider } from '../storage/rustfs.provider';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';

describe('real HTTP media streaming with isolated storage substitute', () => {
  let app: INestApplication,
    upstream: Server,
    base: string,
    service: MediaAccessService;
  let expired = false,
    unavailable = false,
    requests: string[] = [];
  const original = {
    deployMode: config.deployMode,
    rustfsConfig: config.rustfsConfig,
    vodHlsDomain: config.vodHlsDomain,
    vodHlsInternalDomain: config.vodHlsInternalDomain,
    watchDomain: config.watchDomain,
    jwtConfig: config.jwtConfig,
    mediaInternalToken: config.mediaInternalToken,
  };
  const file = Buffer.from('%PDF-1.7\n0123456789');
  const rawPath = '/vod-material/owner/uploadmaterial/a.pdf';
  let storedMaterialPath = rawPath;
  const publicPath = (url: string) => new URL(url).pathname;
  let videoRepo: jest.SpyInstance;
  beforeAll(async () => {
    upstream = createServer((req, res) => {
      requests.push(req.url || '');
      if (
        req.url?.startsWith('/vod-mp4/') &&
        req.headers['x-qrveo-media-internal'] !==
          'isolated_media_test_internal_token_123456'
      ) {
        res.writeHead(403).end();
        return;
      }
      if (unavailable) {
        res.writeHead(403).end('<Error>private upstream details</Error>');
        return;
      }
      if (req.url?.endsWith('/draft.html')) {
        res.setHeader('Content-Type', 'text/html');
        res.end(
          JSON.stringify({ src: base + '/vod-material/owner/image.png' }),
        );
        return;
      }
      if (req.url?.endsWith('.m3u8')) {
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.end('#EXTM3U\n#EXTINF:3,\nseg-1.ts\n');
        return;
      }
      if (req.url?.endsWith('.ts')) {
        res.setHeader('Content-Type', 'video/mp2t');
        res.end('segment-bytes');
        return;
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Accept-Ranges', 'bytes');
      if (req.headers.range) {
        if (req.headers.range === 'bytes=999-') {
          res
            .writeHead(416, { 'Content-Range': 'bytes */' + file.length })
            .end();
          return;
        }
        res.writeHead(206, {
          'Content-Range': 'bytes 2-5/' + file.length,
          'Content-Length': 4,
        });
        res.end(file.subarray(2, 6));
      } else {
        res.setHeader('Content-Length', file.length);
        res.end(file);
      }
    });
    await new Promise<void>((resolve) =>
      upstream.listen(0, '127.0.0.1', resolve),
    );
    base = 'http://127.0.0.1:' + (upstream.address() as any).port;
    Object.assign(config, {
      deployMode: 'private',
      rustfsConfig: {
        publicEndpoint: base,
        internalEndpoint: base,
        buckets: {
          material: 'vod-material',
          video: 'vod-upload',
          mp4: 'vod-mp4',
        },
      },
      vodHlsDomain: base,
      vodHlsInternalDomain: base,
      watchDomain: 'https://watch.test',
      mediaInternalToken: 'isolated_media_test_internal_token_123456',
      jwtConfig: {
        ...config.jwtConfig,
        secret: 'isolated-http-media-test-key',
      },
    });
    const provider = Object.create(RustfsProvider.prototype);
    provider.presignGet = jest.fn(
      async ({ key }: { key: string }) =>
        base +
        '/vod-material/' +
        key.split('/').map(encodeURIComponent).join('/'),
    );
    const material = {
      materialId: 'file1',
      userid: 'owner',
      status: 'success',
      fileUrl: base + rawPath,
    };
    service = new MediaAccessService(
      {
        findOne: async () => ({
          ...material,
          fileUrl: base + storedMaterialPath,
        }),
      } as any,
      {
        assertPublic: async () => {
          if (expired) throw new ForbiddenException({ code: 'TRIAL_EXPIRED' });
        },
      } as any,
      { getProvider: () => provider } as any,
      {} as any,
      {} as any,
      {} as any,
    );
    videoRepo = jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue({
        findOne: async () => ({
          userid: 'owner',
          video_pool_id: 'video1',
          status: 60,
          ext: '{}',
        }),
      } as any);
    const module = await Test.createTestingModule({
      controllers: [MediaController],
      providers: [{ provide: MediaAccessService, useValue: service }],
    })
      .overrideGuard(ManageAuthGuard)
      .useValue({
        canActivate: (context) => {
          const req = context.switchToHttp().getRequest();
          if (req.headers['x-auth-token'] !== 'isolated-owner-session')
            return false;
          req.user = { userid: 'owner' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('backend-api');
    await app.init();
  });
  beforeEach(() => {
    expired = false;
    unavailable = false;
    requests = [];
    storedMaterialPath = rawPath;
  });
  afterAll(async () => {
    await app?.close();
    await new Promise<void>((resolve) => upstream?.close(() => resolve()));
    videoRepo?.mockRestore();
    Object.assign(config, original);
  });

  it('requires an owner session to normalize project URLs before direct object upload', async () => {
    const url = service.protectUrl(base + rawPath, {
      kind: 'preview',
      owner: 'owner',
      id: 'file1',
    });
    await request(app.getHttpServer())
      .post('/backend-api/media/restore-urls')
      .send({ text: url })
      .expect(403);
    const result = await request(app.getHttpServer())
      .post('/backend-api/media/restore-urls')
      .set('x-auth-token', 'isolated-owner-session')
      .send({ text: `<img src="${url}">` })
      .expect(201);
    expect(result.body.statusCode).toBe(200);
    expect(result.body.data.text).toBe(`<img src="${base + rawPath}">`);
    const foreign = service.protectUrl(
      base + rawPath.replace('/owner/', '/other/'),
      { kind: 'preview', owner: 'other', id: 'file2' },
    );
    await request(app.getHttpServer())
      .post('/backend-api/media/restore-urls')
      .set('x-auth-token', 'isolated-owner-session')
      .send({ text: foreign })
      .expect(403);
  });

  it.each([
    'Presentación 中文 100% #1?.pdf',
    'literal %2F y %2e.pdf',
    '100%.pdf',
  ])(
    'streams encoded filename %s without decoding it twice',
    async (filename) => {
      const objectPath =
        '/vod-material/owner/uploadmaterial/' + encodeURIComponent(filename);
      storedMaterialPath = objectPath;
      const url = service.protectUrl(base + objectPath, {
        kind: 'material',
        owner: 'owner',
        id: 'file1',
      });
      const path = publicPath(url);
      await request(app.getHttpServer()).get(path).expect(200);
      expect(requests.at(-1)).toBe(objectPath);
      await request(app.getHttpServer()).head(path).expect(200);
      expect(requests.at(-1)).toBe(objectPath);
    },
  );

  it('does not turn an encoded delimiter into permission to read a different object', async () => {
    const objectPath = '/vod-material/owner/uploadmaterial/literal%252F.pdf';
    storedMaterialPath = objectPath;
    const path = publicPath(
      service.protectUrl(base + objectPath, {
        kind: 'material',
        owner: 'owner',
        id: 'file1',
      }),
    );
    await request(app.getHttpServer())
      .get(path.replace('literal%252F', 'literal%2F'))
      .expect(403);
    expect(requests).toEqual([]);
  });

  it('refreshes owned image grants when reopening a stored editor draft', async () => {
    const path = publicPath(
      service.protectUrl(base + '/vod-material/owner/draft.html', {
        kind: 'asset-preview',
        owner: 'owner',
        id: 'owner',
      }),
    );
    const result = await request(app.getHttpServer()).get(path).expect(200);
    const data = JSON.parse(result.text);
    expect(data.src).toContain('/backend-api/media/stream/');
    expect(service.restoreStoredUrls(data, ['owner'])).toEqual({
      src: base + '/vod-material/owner/image.png',
    });
  });

  it('serves exact bytes and Range/HEAD/416 without an account cookie, and never publicly caches', async () => {
    const path = publicPath(
      service.protectUrl(base + rawPath, {
        kind: 'material',
        owner: 'owner',
        id: 'file1',
      }),
    );
    const full = await request(app.getHttpServer()).get(path).expect(200);
    expect(full.body).toEqual(file);
    expect(full.headers['cache-control']).toBe('private, no-store');
    expect(full.headers['content-security-policy']).toContain('sandbox');
    const partial = await request(app.getHttpServer())
      .get(path)
      .set('Range', 'bytes=2-5')
      .expect(206);
    expect(partial.body).toEqual(file.subarray(2, 6));
    expect(partial.headers['content-range']).toBe('bytes 2-5/' + file.length);
    const head = await request(app.getHttpServer()).head(path).expect(200);
    expect(head.headers['content-length']).toBe(String(file.length));
    await request(app.getHttpServer())
      .get(path)
      .set('Range', 'bytes=999-')
      .expect(416);
  });
  it('checks the trial before every Range or HEAD request and sends no upstream request after expiry', async () => {
    const path = publicPath(
      service.protectUrl(base + rawPath, {
        kind: 'material',
        owner: 'owner',
        id: 'file1',
      }),
    );
    await request(app.getHttpServer()).get(path).expect(200);
    const count = requests.length;
    expired = true;
    const denied = await request(app.getHttpServer())
      .get(path)
      .set('Range', 'bytes=2-5')
      .expect(403);
    expect(denied.body.code).toBe('TRIAL_EXPIRED');
    expect(denied.headers.location).toBeUndefined();
    await request(app.getHttpServer()).head(path).expect(403);
    expect(requests.length).toBe(count);
  });
  it('rewrites an actual HLS response and plays only authorized descendants', async () => {
    const path = publicPath(
      service.protectUrl(base + '/vod-mp4/owner/video1/640.mp4/index.m3u8', {
        kind: 'video',
        owner: 'owner',
        id: 'video1',
      }),
    );
    const manifest = await request(app.getHttpServer()).get(path).expect(200);
    const segment = manifest.text
      .split('\n')
      .find((line: string) => line.startsWith('https://'))!;
    expect(segment).toMatch(
      /^https:\/\/watch\.test\/backend-api\/media\/stream\//,
    );
    expect(manifest.text).not.toContain(base);
    const result = await request(app.getHttpServer())
      .get(publicPath(segment))
      .expect(200);
    expect(result.body.toString()).toBe('segment-bytes');
    await request(app.getHttpServer())
      .get(publicPath(segment).replace('/video1/', '/other/'))
      .expect(403);
  });
  it('denies invalid signatures before contacting storage and hides upstream details', async () => {
    const path = publicPath(
      service.protectUrl(base + rawPath, {
        kind: 'material',
        owner: 'owner',
        id: 'file1',
      }),
    );
    await request(app.getHttpServer())
      .get(path.replace('/stream/', '/stream/invalid'))
      .expect(403);
    expect(requests).toHaveLength(0);
    unavailable = true;
    const response = await request(app.getHttpServer()).get(path).expect(502);
    expect(JSON.stringify(response.body)).not.toContain(
      'private upstream details',
    );
    expect(response.headers.location).toBeUndefined();
  });
});
