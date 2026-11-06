import { resolveWatchPageWatermark } from './watch-page-watermark';

describe('resolveWatchPageWatermark', () => {
  const cdn = 'static.kingswayvideo.com';

  it('returns null when watermark is hidden or url is empty', () => {
    expect(resolveWatchPageWatermark({ watermark_show: '0' }, cdn)).toBeNull();
    expect(
      resolveWatchPageWatermark(
        { watermark_show: '1', watermarkurl1: '' },
        cdn,
      ),
    ).toBeNull();
  });

  it('returns public url and corner when enabled', () => {
    expect(
      resolveWatchPageWatermark(
        {
          watermark_show: '1',
          watermarkurl1: 'https://static.kingswayvideo.com/u1/watermark/a.png',
          watermarklocation: '2',
        },
        cdn,
      ),
    ).toEqual({
      url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
      location: '2',
    });
  });

  it('prefixes relative path with material CDN', () => {
    expect(
      resolveWatchPageWatermark(
        {
          watermark_show: '1',
          watermarkurl1: 'u1/watermark/a.png',
          watermarklocation: '1',
        },
        cdn,
      ),
    ).toEqual({
      url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
      location: '1',
    });
  });

  it('upgrades http watermark urls to https', () => {
    expect(
      resolveWatchPageWatermark(
        {
          watermark_show: '1',
          watermarkurl1: 'http://static.kingswayvideo.com/u1/watermark/a.png',
          watermarklocation: '4',
        },
        cdn,
      ),
    ).toEqual({
      url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
      location: '4',
    });
  });
});
