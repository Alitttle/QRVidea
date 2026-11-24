// Opt-in browser harness: real Nest media/VOD endpoints and built player, disposable storage/DB substitutes.
import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import config from '../../src/config';
import { MediaAccessService } from '../../src/media/media-access.service';
import { MediaController } from '../../src/media/media.controller';
import { publicPlayerCorsOptions } from '../../src/media/public-player-cors';
import { ManageAuthGuard } from '../../src/auth/guards/manage.guard';
import { VodCompatController } from '../../src/video/vod-compat.controller';
import { VodCompatService } from '../../src/video/vod-compat.service';
import { RustfsProvider } from '../../src/storage/rustfs.provider';
import { VideoPoolEntityFactory } from '../../src/video/entity/video_pool.entity';

const enabled = process.env.QRVEO_MEDIA_BROWSER_FIXTURE === '1';
(enabled ? describe : describe.skip)('opt-in isolated browser fixture', () => {
  it('keeps localhost:10403 alive until the browser finishes via /_fixture/finish', async () => {
    const root = resolve(__dirname, '../../../..');
    const captured = { ...config };
    let expired = false,
      published = true,
      finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const internalToken = 'isolated_media_browser_internal_token_123456';
    const pageId = '11111111-1111-4111-8111-111111111111';
    const pagePath = `/vod-material/owner/uploadmaterial/custom-page/${pageId}/index.html`;
    const upstream = createServer((req, res) => {
      const url = new URL(req.url!, 'http://fixture');
      if (
        url.pathname.startsWith('/vod-mp4/') &&
        req.headers['x-qrveo-media-internal'] !== internalToken &&
        url.search !== '?signature=fixture'
      ) {
        res.writeHead(403).end();
        return;
      }
      if (
        url.pathname.startsWith('/vod-material/') &&
        url.search !== '?signature=fixture'
      ) {
        res.writeHead(403).end();
        return;
      }
      if (url.pathname.endsWith('.m3u8')) {
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.end(
          readFileSync(join(root, '.playwright-mcp/media-hls/index.m3u8')),
        );
      } else if (/\/index\d+\.ts$/.test(url.pathname)) {
        res.setHeader('Content-Type', 'video/mp2t');
        res.end(
          readFileSync(
            join(
              root,
              '.playwright-mcp/media-hls',
              url.pathname.split('/').at(-1)!,
            ),
          ),
        );
      } else if (url.pathname.endsWith('.mp4')) {
        res.setHeader('Content-Type', 'video/mp4');
        res.end(readFileSync(join(root, '.playwright-mcp/qrveo-test-12s.mp4')));
      } else if (url.pathname.endsWith('.html')) {
        res.setHeader('Content-Type', 'text/html');
        res.end(
          '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="style.css"><h1>Prueba privada</h1><img src="pixel.png"><script>window.fixtureScript=true;try{localStorage.setItem("should-not-write","true");window.fixtureStorageBlocked=false}catch(e){window.fixtureStorageBlocked=true}</script>',
        );
      } else if (url.pathname.endsWith('.css')) {
        res.setHeader('Content-Type', 'text/css');
        res.end('h1{color:rgb(0, 128, 0)}body{background:url(pixel.png)}');
      } else if (url.pathname.endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
        res.end(
          Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5XsAAAAASUVORK5CYII=',
            'base64',
          ),
        );
      } else res.writeHead(404).end();
    });
    await new Promise<void>((resolve) =>
      upstream.listen(0, '127.0.0.1', resolve),
    );
    const storageBase = 'http://127.0.0.1:' + (upstream.address() as any).port;
    Object.assign(config, {
      deployMode: 'private',
      watchDomain: 'http://127.0.0.1:10403/watch',
      vodHlsDomain: storageBase,
      vodHlsInternalDomain: storageBase,
      mediaInternalToken: internalToken,
      rustfsConfig: {
        publicEndpoint: storageBase,
        internalEndpoint: storageBase,
        buckets: {
          video: 'vod-upload',
          mp4: 'vod-mp4',
          material: 'vod-material',
        },
      },
      jwtConfig: {
        ...config.jwtConfig,
        secret: 'isolated-browser-media-signing-secret',
      },
    });
    const pool = () => ({
      userid: 'owner',
      video_pool_id: 'video1',
      title: 'Video de prueba',
      status: published ? 60 : 30,
      ext: JSON.stringify({
        password: 'FixturePass1',
        playtime: 12,
        default_videolink: storageBase + '/vod-mp4/owner/video1/640.mp4',
        default_hls_videolink:
          storageBase + '/vod-mp4/owner/video1/640.mp4/index.m3u8',
      }),
    });
    const videoSpy = jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue({ findOne: async () => pool() } as any);
    const provider = Object.create(RustfsProvider.prototype);
    provider.presignGet = async ({
      bucket,
      key,
    }: {
      bucket: string;
      key: string;
    }) =>
      storageBase +
      '/' +
      (bucket === 'material' ? 'vod-material' : 'vod-mp4') +
      '/' +
      key +
      '?signature=fixture';
    const pages = {
      findOne: async () =>
        published
          ? {
              id: pageId,
              userid: 'owner',
              status: 'published',
              fullHtmlUrl: storageBase + pagePath,
            }
          : null,
    };
    const media = new MediaAccessService(
      { findOne: async () => null } as any,
      {
        assertPublic: async () => {
          if (expired) throw new ForbiddenException({ code: 'TRIAL_EXPIRED' });
        },
      } as any,
      { getProvider: () => provider } as any,
      pages as any,
      {} as any,
      {} as any,
    );
    const vod = new VodCompatService(
      {
        getVideoPoolByPoolId: async () => pool(),
        isQrPreviewClosed: async () => false,
        getVideoLikeCount: async () => 0,
        getUserDailyStats: async () => 0,
        getWatchPagePdf: async () => ({
          pdfUrl: '',
          pdfMaterialId: '',
          pdfTitle: '',
        }),
        getWatchPageWatermark: async () => null,
      } as any,
      { findUserByVodUserId: async () => null } as any,
      media,
    );
    const module = await Test.createTestingModule({
      controllers: [MediaController, VodCompatController],
      providers: [
        { provide: MediaAccessService, useValue: media },
        { provide: VodCompatService, useValue: vod },
      ],
    })
      .overrideGuard(ManageAuthGuard)
      .useValue({ canActivate: () => false })
      .compile();
    const app = module.createNestApplication();
    app.setGlobalPrefix('backend-api');
    app.enableCors((req, callback) =>
      callback(null, publicPlayerCorsOptions(req) || { origin: false }),
    );
    app.use((req: any, res: any, next: () => void) => {
      if (req.url === '/') {
        res.setHeader('Content-Type', 'text/html;charset=utf-8');
        res.end(
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="player" style="width:min(100vw,800px);height:450px"></div><script src="/vod-player.min.js"></script><script>localStorage.setItem("password_success_video1","true");window.player=new VodPlayer("#player",{vid:"video1",apiDomain:location.origin+"/backend-api",width:"100%",height:"100%",muted:true,defaultLanguage:"Spanish",controlBarVisibility:"always",disableDataReport:true})</script>',
        );
      } else if (
        /^\/vod-player(?:-hls|-extras|-shop)?\.min\.js$/.test(req.url)
      ) {
        res.setHeader('Content-Type', 'text/javascript;charset=utf-8');
        res.end(
          readFileSync(
            join(root, 'services/player/packages/vod/dist', req.url.slice(1)),
          ),
        );
      } else if (req.url === '/_fixture/state')
        res.json({ storageBase, pageId, pagePath, expired, published });
      else if (req.url === '/_fixture/expire') {
        expired = true;
        res.end('expired');
      } else if (req.url === '/_fixture/unpublish') {
        published = false;
        res.end('unpublished');
      } else if (req.url === '/_fixture/reset') {
        expired = false;
        published = true;
        res.end('reset');
      } else if (req.url === '/_fixture/finish') {
        res.end('finished');
        finish();
      } else next();
    });
    try {
      await app.listen(10403, '127.0.0.1');
      console.log('MEDIA_BROWSER_FIXTURE_READY');
      await done;
    } finally {
      await app.close();
      await new Promise<void>((resolve) => upstream.close(() => resolve()));
      videoSpy.mockRestore();
      Object.assign(config, captured);
    }
  }, 900000);
});
