import cors from 'cors';
import express from 'express';
import request from 'supertest';
import {
  CORS_ALLOWED_ORIGIN_PATTERN,
  buildCuplayerCorsOptions,
  cuplayerCorsOptionsDelegate,
  isCorsAllowedOrigin,
  isPublicPlayerVideoRead,
} from './cors-origin';

describe('cors-origin', () => {
  it('allows QRVeo console and Pages origins', () => {
    expect(isCorsAllowedOrigin('https://pre-console.qrveo.com')).toBe(true);
    expect(isCorsAllowedOrigin('https://qrveo-admin-pre.pages.dev')).toBe(true);
    expect(isCorsAllowedOrigin('https://console.qrveo.com')).toBe(true);
  });

  it('still allows existing kingsway / cuplayer origins', () => {
    expect(
      isCorsAllowedOrigin('https://test-mexico-admin.kingswayvideo.com'),
    ).toBe(true);
    expect(isCorsAllowedOrigin('https://v.cuplayer.com')).toBe(true);
    expect(isCorsAllowedOrigin('http://127.0.0.1:8081')).toBe(true);
  });

  it('rejects unrelated origins', () => {
    expect(isCorsAllowedOrigin('https://evil.example.com')).toBe(false);
    expect(isCorsAllowedOrigin('https://qrveo.com.evil.com')).toBe(false);
  });

  it('exports the same pattern used by enableCors', () => {
    expect(CORS_ALLOWED_ORIGIN_PATTERN).toBeInstanceOf(RegExp);
  });

  it('does not treat the literal Origin null as an allowlisted admin origin', () => {
    expect(isCorsAllowedOrigin('null')).toBe(false);
  });
});

describe('public player video JSON CORS', () => {
  function createApp() {
    const app = express();
    app.use(cors(cuplayerCorsOptionsDelegate));
    app.get('/vod/video/:videoId.json', (_req, res) => {
      res.json({ ok: true });
    });
    app.get('/vod/video/:videoId/:lang.json', (_req, res) => {
      res.json({ ok: true });
    });
    app.get('/auth/session', (_req, res) => {
      res.json({ ok: true });
    });
    app.post('/vod/video/verify-password', (_req, res) => {
      res.json({ ok: true });
    });
    return app;
  }

  const app = createApp();

  it('echoes Origin null on GET /vod/video/*.json', async () => {
    const res = await request(app)
      .get('/vod/video/sf472ab8b6c1a0555d5dc2b9f625bdf9_s.json')
      .set('Origin', 'null');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('null');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    expect(res.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('echoes a third-party embed origin on the same public GET', async () => {
    const res = await request(app)
      .get('/vod/video/sf472ab8b6c1a0555d5dc2b9f625bdf9_s.json')
      .set('Origin', 'https://customer.example');

    expect(res.headers['access-control-allow-origin']).toBe(
      'https://customer.example',
    );
  });

  it('echoes Origin null on the language JSON sibling', async () => {
    const res = await request(app)
      .get('/vod/video/sf472ab8b6c1a0555d5dc2b9f625bdf9_s/en.json')
      .set('Origin', 'null');

    expect(res.headers['access-control-allow-origin']).toBe('null');
  });

  it('keeps Origin null off authenticated routes', async () => {
    const res = await request(app)
      .get('/auth/session')
      .set('Origin', 'null');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('still echoes an allowlisted origin on authenticated routes', async () => {
    const res = await request(app)
      .get('/auth/session')
      .set('Origin', 'http://127.0.0.1:8081');

    expect(res.headers['access-control-allow-origin']).toBe(
      'http://127.0.0.1:8081',
    );
  });

  it('does not open verify-password to Origin null', async () => {
    const res = await request(app)
      .post('/vod/video/verify-password')
      .set('Origin', 'null')
      .send({});

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('classifies only the public player video reads', () => {
    expect(
      isPublicPlayerVideoRead(
        'GET',
        '/vod/video/sf472ab8b6c1a0555d5dc2b9f625bdf9_s.json',
      ),
    ).toBe(true);
    expect(
      isPublicPlayerVideoRead('GET', '/vod/video-no-cache/video-1'),
    ).toBe(true);
    expect(isPublicPlayerVideoRead('GET', '/vod/encoder/job')).toBe(false);
    expect(isPublicPlayerVideoRead('POST', '/vod/video/video-1.json')).toBe(
      false,
    );
    expect(
      buildCuplayerCorsOptions({
        method: 'GET',
        path: '/vod/video/video-1.json',
        headers: { origin: 'null' },
      }).origin,
    ).toBe('null');
    expect(
      buildCuplayerCorsOptions({
        method: 'GET',
        path: '/auth/session',
        headers: { origin: 'null' },
      }).origin,
    ).toBe(CORS_ALLOWED_ORIGIN_PATTERN);
  });
});
