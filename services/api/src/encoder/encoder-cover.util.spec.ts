import {
  buildEncodedVideoThumbUrl,
  parseEncodedMp4Dimensions,
} from './encoder-cover.util';

describe('encoder-cover.util', () => {
  it('should build thumb url from encoded mp4 url', () => {
    const thumbUrl = buildEncodedVideoThumbUrl(
      'https://video.kingswayvideo.com/k1aa93ba48/k1aa93ba480322cb58b3c68801bb8083/608_1080_0.mp4',
      608,
    );

    expect(thumbUrl).toBe(
      'https://video-hls.kingswayvideo.com/k1aa93ba48/k1aa93ba480322cb58b3c68801bb8083/608_1080_0.mp4/thumb-1000-w608.jpg',
    );
  });

  it('should keep hls domain when mp4 url already uses hls host', () => {
    const thumbUrl = buildEncodedVideoThumbUrl(
      'https://video-hls.kingswayvideo.com/u1/vid/404_720_0.mp4',
      404,
      { timestamp: 2000 },
    );

    expect(thumbUrl).toBe(
      'https://video-hls.kingswayvideo.com/u1/vid/404_720_0.mp4/thumb-2000-w404.jpg',
    );
  });

  it('should rewrite private rustfs mp4 url onto nginx-vod hls base', () => {
    const thumbUrl = buildEncodedVideoThumbUrl(
      'http://127.0.0.1:30900/vod-mp4/u1/vid/608_1080_0.mp4',
      608,
      { hlsBaseUrl: 'http://nginx-vod:8080' },
    );

    expect(thumbUrl).toBe(
      'http://nginx-vod:8080/vod-mp4/u1/vid/608_1080_0.mp4/thumb-1000-w608.jpg',
    );
  });

  it('should build browser-facing private thumb on public hls domain', () => {
    const thumbUrl = buildEncodedVideoThumbUrl(
      'http://127.0.0.1:30900/vod-mp4/u1/vid/608_1080_0.mp4',
      608,
      { hlsBaseUrl: 'http://127.0.0.1:30090' },
    );

    expect(thumbUrl).toBe(
      'http://127.0.0.1:30090/vod-mp4/u1/vid/608_1080_0.mp4/thumb-1000-w608.jpg',
    );
  });

  it('should parse width and height from encoded mp4 filename', () => {
    expect(
      parseEncodedMp4Dimensions(
        'https://video.kingswayvideo.com/u1/vid/608_1080_0.mp4',
      ),
    ).toEqual({ width: 608, height: 1080 });
  });
});
