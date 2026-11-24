import { VodCompatService } from './vod-compat.service';

describe('VodCompatService', () => {
  it('should convert mp4 URL to m3u8 URL', () => {
    const service = Object.create(VodCompatService.prototype) as VodCompatService;
    const result = (service as any).toM3u8Url(
      'https://video.kingswayvideo.com/u1/abc/778_360_0.mp4',
    );

    expect(result).toBe(
      'https://video-hls.kingswayvideo.com/u1/abc/778_360_0.mp4/index.m3u8',
    );
  });

  it('should build default resolution when ext.resolution is empty', () => {
    const service = Object.create(VodCompatService.prototype) as VodCompatService;
    const result = (service as any).resolveResolutions(null, 'https://x/index.m3u8');

    expect(result).toEqual([
      { width: 1280, height: 720, m3u8Url: 'https://x/index.m3u8' },
    ]);
  });

  it('should map different resolutions to different m3u8 urls', () => {
    const service = Object.create(VodCompatService.prototype) as VodCompatService;
    const result = (service as any).resolveResolutions(
      {
        resolution: '640x360,1280x720,1920x1080',
        m3u8_link1: 'https://video-hls.kingswayvideo.com/a_360/index.m3u8',
        mp4_link2: 'https://video.kingswayvideo.com/a_720.mp4',
        mp4_link3: 'https://video.kingswayvideo.com/a_1080.mp4',
      },
      'https://video-hls.kingswayvideo.com/default/index.m3u8',
    );

    expect(result).toEqual([
      {
        width: 640,
        height: 360,
        m3u8Url: 'https://video-hls.kingswayvideo.com/a_360/index.m3u8',
      },
      {
        width: 1280,
        height: 720,
        m3u8Url: 'https://video-hls.kingswayvideo.com/a_720.mp4/index.m3u8',
      },
      {
        width: 1920,
        height: 1080,
        m3u8Url: 'https://video-hls.kingswayvideo.com/a_1080.mp4/index.m3u8',
      },
    ]);
  });

  it('should clear passwordRequired after successful password verification', async () => {
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        ext: JSON.stringify({ password: '123', playtime: 10 }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest.fn().mockResolvedValue(false),
      getVideoLikeCount: jest.fn().mockResolvedValue(0),
      getUserDailyStats: jest.fn().mockResolvedValue(0),
      getWatchPageWatermark: jest.fn().mockResolvedValue(null),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      }),
    };
    const userService = {
      findUserByVodUserId: jest.fn().mockResolvedValue(null),
    };
    const service = new VodCompatService(
      videoService as any,
      userService as any,
    );

    const result = await service.verifyVideoPassword({
      videoId: 'video-1',
      password: '123',
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.passwordRequired).toBe(false);
    expect(result.data.m3u8Url).toBeTruthy();
  });

  it('should keep passwordRequired on no-cache detail until the player verifies', async () => {
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        ext: JSON.stringify({ password: '123', playtime: 10 }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest.fn().mockResolvedValue(false),
      getVideoLikeCount: jest.fn().mockResolvedValue(0),
      getUserDailyStats: jest.fn().mockResolvedValue(0),
      getWatchPageWatermark: jest.fn().mockResolvedValue(null),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      }),
    };
    const userService = {
      findUserByVodUserId: jest.fn().mockResolvedValue(null),
    };
    const service = new VodCompatService(
      videoService as any,
      userService as any,
    );

    const result = await service.getVideoDetailJsonNoCache({
      videoId: 'video-1',
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.passwordRequired).toBe(true);
    expect(result.data.m3u8Url).toBe('');
    expect(result.data.sourceVideoUrl).toBe('');
    expect(result.data.resolutions).toEqual([]);
  });

  function createService(overrides?: {
    isQrPreviewClosed?: boolean;
  }) {
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        ext: JSON.stringify({ playtime: 10 }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest
        .fn()
        .mockResolvedValue(overrides?.isQrPreviewClosed ?? false),
      getVideoLikeCount: jest.fn().mockResolvedValue(0),
      getUserDailyStats: jest.fn().mockResolvedValue(0),
      getWatchPageWatermark: jest.fn().mockResolvedValue(null),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      }),
    };
    const userService = {
      findUserByVodUserId: jest.fn().mockResolvedValue(null),
    };
    return {
      videoService,
      service: new VodCompatService(videoService as any, userService as any),
    };
  }

  it.each([-2, -1, 5, 20, 30, 50, 51, 52, 53, undefined])('rejects non-published status %s on every public detail/password path', async status => {
    const { service, videoService } = createService();
    videoService.getVideoPoolByPoolId.mockResolvedValue({ video_pool_id: 'video-1', userid: 'user-1', status, ext: '{}' } as any);
    for (const result of [await service.getVideoDetailJson({ videoId: 'video-1' }), await service.getVideoDetailJsonNoCache({ videoId: 'video-1' }), await service.verifyVideoPassword({ videoId: 'video-1', password: 'anything' })]) {
      expect(result.statusCode).toBe(404); expect(result.data).toBeUndefined();
    }
  });

  it.each([60, 61, '60', '61'])('allows published status %s without a management login', async status => {
    const { service, videoService } = createService();
    const pool = await videoService.getVideoPoolByPoolId(); videoService.getVideoPoolByPoolId.mockResolvedValue({ ...pool, status } as any);
    const result = await service.getVideoDetailJson({ videoId: 'video-1' }); expect(result.statusCode).toBe(200); expect(result.data.sourceVideoUrl).toBeTruthy();
  });

  it('never returns playback URLs for an incorrect viewing password', async () => {
    const { service, videoService } = createService(); const pool = await videoService.getVideoPoolByPoolId();
    videoService.getVideoPoolByPoolId.mockResolvedValue({ ...pool, ext: JSON.stringify({ password: 'correct' }) });
    const detail = await service.getVideoDetailJson({ videoId: 'video-1' });
    expect(detail.data).toMatchObject({ passwordRequired: true, sourceVideoUrl: '', m3u8Url: '', resolutions: [], pdfUrl: '' });
    const failed = await service.verifyVideoPassword({ videoId: 'video-1', password: 'wrong' }); expect(failed.statusCode).toBe(4008); expect(failed.data).not.toHaveProperty('sourceVideoUrl');
  });

  it('should reject QR preview when closeview is on', async () => {
    const { service, videoService } = createService({
      isQrPreviewClosed: true,
    });

    const result = await service.getVideoDetailJson({ videoId: 'video-1' });

    expect(result.statusCode).toBe(403);
    expect(result.data).toBeUndefined();
    expect(videoService.isQrPreviewClosed).toHaveBeenCalledWith('user-1');
  });

  it('should reject password verify when QR preview is closed', async () => {
    const { service } = createService({ isQrPreviewClosed: true });

    const result = await service.verifyVideoPassword({
      videoId: 'video-1',
      password: '123',
    });

    expect(result.statusCode).toBe(403);
  });

  it('should still return no-cache play data when QR preview is closed', async () => {
    const { service } = createService({ isQrPreviewClosed: true });

    const result = await service.getVideoDetailJsonNoCache({
      videoId: 'video-1',
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.m3u8Url).toBeTruthy();
  });

  it('should expose initial likes and plays on QR watch json', async () => {
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        ext: JSON.stringify({
          playtime: 10,
          showLikesEnabled: 'Y',
          showViewersEnabled: 'Y',
          baselikes: 10,
          baseviewers: 100,
        }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest.fn().mockResolvedValue(false),
      getVideoLikeCount: jest.fn().mockResolvedValue(3),
      getUserDailyStats: jest.fn().mockResolvedValue(7),
      getWatchPageWatermark: jest.fn().mockResolvedValue(null),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      }),
    };
    const service = new VodCompatService(
      videoService as never,
      { findUserByVodUserId: jest.fn().mockResolvedValue(null) } as never,
    );

    const result = await service.getVideoDetailJson({ videoId: 'video-1' });

    expect(result.statusCode).toBe(200);
    expect(result.data.showLikesEnabled).toBe(true);
    expect(result.data.showViewersEnabled).toBe(true);
    expect(result.data.likeCount).toBe(13);
    expect(result.data.playCount).toBe(107);
  });

  it('should expose related pdf on QR watch json', async () => {
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        describ: '视频简介',
        ext: JSON.stringify({ playtime: 10 }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest.fn().mockResolvedValue(false),
      getVideoLikeCount: jest.fn().mockResolvedValue(0),
      getUserDailyStats: jest.fn().mockResolvedValue(0),
      getWatchPageWatermark: jest.fn().mockResolvedValue(null),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: 'pdf-1',
        pdfUrl: 'https://cdn.example/doc.pdf',
        pdfTitle: '手册',
      }),
    };
    const service = new VodCompatService(
      videoService as never,
      { findUserByVodUserId: jest.fn().mockResolvedValue(null) } as never,
    );

    const result = await service.getVideoDetailJson({ videoId: 'video-1' });

    expect(result.statusCode).toBe(200);
    expect(result.data.description).toBe('视频简介');
    expect(result.data.pdfMaterialId).toBe('pdf-1');
    expect(result.data.pdfUrl).toBe('https://cdn.example/doc.pdf');
    expect(result.data.pdfTitle).toBe('手册');
    expect(videoService.getWatchPagePdf).toHaveBeenCalledWith(
      'user-1',
      'video-1',
    );
  });

  it('should expose account watermark on QR watch player payload', async () => {
    const watermark = {
      url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
      location: '2',
    };
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        ext: JSON.stringify({ playtime: 10 }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest.fn().mockResolvedValue(false),
      getVideoLikeCount: jest.fn().mockResolvedValue(0),
      getUserDailyStats: jest.fn().mockResolvedValue(0),
      getWatchPageWatermark: jest.fn().mockResolvedValue(watermark),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      }),
    };
    const service = new VodCompatService(
      videoService as never,
      { findUserByVodUserId: jest.fn().mockResolvedValue(null) } as never,
    );

    const result = await service.getVideoDetailJson({ videoId: 'video-1' });

    expect(result.statusCode).toBe(200);
    expect(result.data.player.watermark).toEqual(watermark);
    expect(videoService.getWatchPageWatermark).toHaveBeenCalledWith('user-1');
  });

  it('should prefer video-edit intro over pool.describ on QR watch json', async () => {
    const videoService = {
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'video-1',
        status: 60,
        title: 'demo',
        describ: '旧字段',
        ext: JSON.stringify({
          playtime: 10,
          intro: '<p>编辑页简介</p>',
        }),
        userid: 'user-1',
        field1: 'https://video.kingswayvideo.com/demo.mp4',
      }),
      isQrPreviewClosed: jest.fn().mockResolvedValue(false),
      getVideoLikeCount: jest.fn().mockResolvedValue(0),
      getUserDailyStats: jest.fn().mockResolvedValue(0),
      getWatchPageWatermark: jest.fn().mockResolvedValue(null),
      getWatchPagePdf: jest.fn().mockResolvedValue({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      }),
    };
    const service = new VodCompatService(
      videoService as never,
      { findUserByVodUserId: jest.fn().mockResolvedValue(null) } as never,
    );

    const result = await service.getVideoDetailJson({ videoId: 'video-1' });

    expect(result.statusCode).toBe(200);
    expect(result.data.description).toBe('<p>编辑页简介</p>');
  });

  it('should not expose other videos as related feed on QR watch', () => {
    const service = new VodCompatService(
      { getVideoPoolByPoolId: jest.fn() } as never,
      { findUserByVodUserId: jest.fn() } as never,
    );

    const related = service.getRelatedVideos('video-1');
    expect(related.statusCode).toBe(200);
    expect(related.data.isOpenRelatedVideo).toBe(false);
    expect(related.data.all).toEqual({ total: 0, list: [] });
    expect(related.data.category).toEqual({ list: [], total: 0 });

    const more = service.getMoreAllRelatedVideos('video-1', 10, 0);
    expect(more.statusCode).toBe(200);
    expect(more.data).toEqual({ total: 0, list: [] });
  });
});
