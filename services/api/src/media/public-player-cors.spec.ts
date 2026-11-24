import express from 'express';
import cors from 'cors';
import request from 'supertest';
import { publicPlayerCorsOptions } from './public-player-cors';

describe('credential-free embedded player CORS', () => {
  const app = express();
  app.use(
    cors((req, cb) =>
      cb(
        null,
        publicPlayerCorsOptions(req as express.Request) || {
          origin: /^https:\/\/admin\.test$/,
          credentials: true,
        },
      ),
    ),
  );
  app.use((_req, res) => res.status(200).json({ ok: true }));
  it.each([
    '/backend-api/vod/video/v1.json',
    '/vod/video-no-cache/v1/es.json',
    '/vod/player/related/v1',
    '/media/stream/token/vod-mp4/a.mp4/index.m3u8',
  ])('allows an opaque-origin public read: %s', async (path) => {
    const result = await request(app).get(path).set('Origin', 'null');
    expect(result.headers['access-control-allow-origin']).toBe('*');
    expect(result.headers['access-control-allow-credentials']).toBeUndefined();
  });
  it('allows JSON password verification preflight without granting admin headers or methods', async () => {
    const result = await request(app)
      .options('/backend-api/vod/video/verify-password')
      .set('Origin', 'null')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');
    expect(result.status).toBe(204);
    expect(result.headers['access-control-allow-origin']).toBe('*');
    expect(result.headers['access-control-allow-methods']).toBe('POST,OPTIONS');
    expect(result.headers['access-control-allow-headers']).not.toMatch(
      /authorization|x-auth-token/i,
    );
  });
  it.each([
    '/user/list',
    '/media/restore-urls',
    '/vod/encoder/job',
    '/vod/video/verify-password/other',
  ])('keeps opaque origin off nonpublic routes: %s', async (path) => {
    const result = await request(app).post(path).set('Origin', 'null');
    expect(result.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('preserves the authenticated admin allowlist', async () => {
    const result = await request(app)
      .get('/user/list')
      .set('Origin', 'https://admin.test');
    expect(result.headers['access-control-allow-origin']).toBe(
      'https://admin.test',
    );
    expect(result.headers['access-control-allow-credentials']).toBe('true');
  });
});
