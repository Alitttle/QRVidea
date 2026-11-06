import { EncoderService } from './encoder.service';
import { UploadVideoQueueStatus, VideoPoolStatus } from '../common/type';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';

describe('EncoderService.finishEncode', () => {
  it('should send encoded video to review before publishing', async () => {
    const service = Object.create(EncoderService.prototype) as EncoderService;
    const uploadVideoQueueRepository = { update: jest.fn().mockResolvedValue({}) };
    const redis = { del: jest.fn().mockResolvedValue(1) };
    const updateVideoPoolStatus = jest.fn().mockResolvedValue(undefined);
    const updateVideoCover = jest.fn().mockResolvedValue(undefined);

    (service as any).uploadVideoQueueRepository = uploadVideoQueueRepository;
    (service as any).redis = redis;
    (service as any).updateVideoPoolStatus = updateVideoPoolStatus;
    (service as any).updateVideoCover = updateVideoCover;

    await (service as any).finishEncode('pool-1', 'user-1');

    expect(updateVideoCover).toHaveBeenCalledWith('user-1', 'pool-1');

    expect(uploadVideoQueueRepository.update).toHaveBeenCalledWith(
      { videoPoolId: 'pool-1' },
      { status: UploadVideoQueueStatus.SUCCESS },
    );
    expect(updateVideoPoolStatus).toHaveBeenCalledWith(
      'user-1',
      'pool-1',
      VideoPoolStatus.WAITING_REVIEW,
    );
    expect(redis.del).toHaveBeenCalledWith(
      expect.stringContaining(':pool-1'),
      expect.stringContaining(':pool-1'),
    );
  });

  it('stores each bitrate on its own link and keeps the highest as default', async () => {
    const service = Object.create(EncoderService.prototype) as EncoderService;
    let storedExt = '{}';
    const repo = {
      findOne: jest.fn().mockImplementation(async () => ({ ext: storedExt })),
      update: jest.fn().mockImplementation(async (_where, patch: { ext: string }) => {
        storedExt = patch.ext;
      }),
    };
    const spy = jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue(repo as never);

    const payloads = [
      {
        br: 1,
        url: 'https://video.kingswayvideo.com/u1/vid/202_360_0.mp4',
        m3u8Url:
          'https://video-hls.kingswayvideo.com/u1/vid/202_360_0.mp4/index.m3u8',
        width: 202,
        height: 360,
        vedioBitrate: 400,
        size: 1,
      },
      {
        br: 3,
        url: 'https://video.kingswayvideo.com/u1/vid/608_1080_0.mp4',
        m3u8Url:
          'https://video-hls.kingswayvideo.com/u1/vid/608_1080_0.mp4/index.m3u8',
        width: 608,
        height: 1080,
        vedioBitrate: 2000,
        size: 3,
      },
      {
        br: 2,
        url: 'https://video.kingswayvideo.com/u1/vid/406_720_0.mp4',
        m3u8Url:
          'https://video-hls.kingswayvideo.com/u1/vid/406_720_0.mp4/index.m3u8',
        width: 406,
        height: 720,
        vedioBitrate: 1000,
        size: 2,
      },
    ];
    try {
      for (const payload of payloads) {
        await (
          service as unknown as {
            mergeEncodedExt: (
              userId: string,
              videoPoolId: string,
              payload: (typeof payloads)[number],
            ) => Promise<void>;
          }
        ).mergeEncodedExt('u1', 'vid', payload);
      }
      const ext = JSON.parse(storedExt) as {
        mp4_link1?: string;
        mp4_link2?: string;
        mp4_link3?: string;
        m3u8_link2?: string;
        default_videolink?: string;
        my_br?: string;
      };
      expect(ext.mp4_link1).toContain('202_360_0.mp4');
      expect(ext.mp4_link2).toContain('406_720_0.mp4');
      expect(ext.mp4_link3).toContain('608_1080_0.mp4');
      expect(ext.m3u8_link2).toContain('406_720_0.mp4/index.m3u8');
      expect(ext.default_videolink).toContain('608_1080_0.mp4');
      expect(ext.my_br).toBe('3');
    } finally {
      spy.mockRestore();
    }
  });

  it('should derive m3u8 URL from encoded mp4 URL', () => {
    const service = Object.create(EncoderService.prototype) as EncoderService;
    const m3u8Url = (service as any).toM3u8Url(
      'https://video.kingswayvideo.com/u1/vid/778_360_0.mp4',
    );

    expect(m3u8Url).toBe(
      'https://video-hls.kingswayvideo.com/u1/vid/778_360_0.mp4/index.m3u8',
    );
  });
});
