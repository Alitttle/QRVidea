import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

describe('vod-private-url', () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    process.env.DEPLOY_MODE = 'private';
    process.env.VOD_HLS_DOMAIN = 'http://49.51.190.251';
    process.env.RUSTFS_PUBLIC_ENDPOINT = 'http://43.159.187.46:9000';
    process.env.WATCH_DOMAIN = 'http://170.106.118.77';
    jest.resetModules();
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.resetModules();
  });

  function load() {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('./vod-private-url') as typeof import('./vod-private-url');
  }

  it('rewrites loopback HLS thumb URL to configured vodHlsDomain', () => {
    const { rewriteLocalhostUrl } = load();
    expect(
      rewriteLocalhostUrl(
        'http://127.0.0.1:30090/vod-mp4/user/vid/608_1080_0.mp4/thumb-1000-w608.jpg',
      ),
    ).toBe(
      'http://49.51.190.251/vod-mp4/user/vid/608_1080_0.mp4/thumb-1000-w608.jpg',
    );
  });

  it('rewrites loopback rustfs URL to configured rustfs public endpoint', () => {
    const { rewriteLocalhostUrl } = load();
    expect(
      rewriteLocalhostUrl(
        'http://127.0.0.1:30900/vod-material/x/watermark/water_1.png',
      ),
    ).toBe('http://43.159.187.46:9000/vod-material/x/watermark/water_1.png');
  });

  it('normalizes https-forced rustfs URL scheme to http', () => {
    const { normalizePrivateScheme } = load();
    expect(
      normalizePrivateScheme(
        'https://43.159.187.46:9000/vod-material/xcfb862277/watermark/water_x_1.png',
      ),
    ).toBe(
      'http://43.159.187.46:9000/vod-material/xcfb862277/watermark/water_x_1.png',
    );
  });

  it('normalizes ext media URL fields', () => {
    const { normalizeExtUrls } = load();
    const ext = {
      first_image: 'http://127.0.0.1:30090/vod-mp4/a/b.mp4/thumb-1.jpg',
      default_hls_videolink:
        'http://127.0.0.1:30090/vod-mp4/a/b.mp4/index.m3u8',
      watermarkurl1: 'https://43.159.187.46:9000/vod-material/w.png',
      title: 'keep me',
    };
    const out = normalizeExtUrls(ext) as Record<string, string>;
    expect(out.first_image).toBe(
      'http://49.51.190.251/vod-mp4/a/b.mp4/thumb-1.jpg',
    );
    expect(out.default_hls_videolink).toBe(
      'http://49.51.190.251/vod-mp4/a/b.mp4/index.m3u8',
    );
    expect(out.watermarkurl1).toBe(
      'http://43.159.187.46:9000/vod-material/w.png',
    );
    expect(out.title).toBe('keep me');
  });

  it('leaves non-loopback URLs untouched', () => {
    const { rewriteLocalhostUrl } = load();
    expect(rewriteLocalhostUrl('https://img.videocc.net/uimage/x.jpg')).toBe(
      'https://img.videocc.net/uimage/x.jpg',
    );
    expect(rewriteLocalhostUrl('https://49.51.190.251/vod-mp4/a.m3u8')).toBe(
      'https://49.51.190.251/vod-mp4/a.m3u8',
    );
  });
});
