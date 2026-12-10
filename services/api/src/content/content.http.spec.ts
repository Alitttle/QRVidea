import { Test } from '@nestjs/testing';
import { INestApplication, NotFoundException } from '@nestjs/common';
import { createServer, Server } from 'node:http';
import request from 'supertest';
import { ContentController } from './content.controller';
import { ContentPublicController } from './content-public.controller';
import { ContentService } from './content.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';

describe('content HTTP boundaries', () => {
  let app: INestApplication;
  let upstream: Server;
  let sourceUrl: string;
  let range: string | undefined;
  const content = { list: jest.fn(), source: jest.fn(), describe: jest.fn() };
  beforeAll(async () => {
    upstream = createServer((req, res) => {
      range = req.headers.range;
      res.writeHead(206, {
        'Content-Type': 'application/pdf',
        'Content-Range': 'bytes 0-3/8',
        'Content-Length': '4',
        'Accept-Ranges': 'bytes',
      });
      res.end('%PDF');
    });
    await new Promise<void>((resolve) =>
      upstream.listen(0, '127.0.0.1', resolve),
    );
    sourceUrl = `http://127.0.0.1:${(upstream.address() as any).port}/file`;
    const module = await Test.createTestingModule({
      controllers: [ContentController, ContentPublicController],
      providers: [{ provide: ContentService, useValue: content }],
    })
      .overrideGuard(ManageAuthGuard)
      .useValue({
        canActivate: (context) => {
          const req = context.switchToHttp().getRequest();
          if (req.headers['x-auth-token'] !== 'fixture') return false;
          req.user = { userid: 'token-owner', ccUserId: 'account' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve, reject) =>
      upstream.close((error) => (error ? reject(error) : resolve())),
    );
  });
  beforeEach(() => jest.clearAllMocks());

  it('requires management auth and takes ownership from the token', async () => {
    await request(app.getHttpServer()).get('/content').expect(403);
    content.list.mockResolvedValue({ list: [], total: 0 });
    await request(app.getHttpServer())
      .get('/content?userid=other&trash=1')
      .set('x-auth-token', 'fixture')
      .expect(200);
    expect(content.list).toHaveBeenCalledWith(
      'token-owner',
      expect.objectContaining({ trash: '1' }),
    );
  });
  it('streams private files with byte ranges and safe download headers', async () => {
    content.source.mockResolvedValueOnce({
      mime: 'application/pdf',
      url: sourceUrl,
    });
    const res = await request(app.getHttpServer())
      .get('/media/content/c-test/source')
      .set('Range', 'bytes=0-3')
      .expect(206);
    expect(range).toBe('bytes=0-3');
    expect(res.headers['content-range']).toBe('bytes 0-3/8');
    expect(res.headers['content-disposition']).toBe('attachment');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
  it('keeps deleted public content unavailable', async () => {
    content.source.mockRejectedValueOnce(new NotFoundException());
    await request(app.getHttpServer())
      .get('/media/content/c-deleted/source')
      .expect(404);
  });

  it('redirects a public QR to the saved HTTP(S) destination', async () => {
    const destination = 'https://example.com/item?category=testing#catalog';
    content.describe.mockResolvedValueOnce({ type: 'link', url: destination });
    await request(app.getHttpServer())
      .get('/media/content/c-saved/open?url=https://different.example')
      .expect(302)
      .expect('Location', destination)
      .expect('Cache-Control', 'no-store');
    expect(content.describe).toHaveBeenCalledWith('c-saved');
  });

  it('keeps inactive links and other content types out of the redirect route', async () => {
    content.describe.mockRejectedValueOnce(new NotFoundException());
    content.describe.mockResolvedValueOnce({ type: 'image', url: null });
    content.describe.mockResolvedValueOnce({
      type: 'link',
      url: 'javascript:void(0)',
    });
    for (const id of ['c-deleted', 'c-image', 'c-invalid']) {
      await request(app.getHttpServer())
        .get(`/media/content/${id}/open`)
        .expect(404);
    }
  });
});
