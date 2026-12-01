import { EncoderService } from './encoder.service';
import { UploadVideoQueueStatus, VideoPoolStatus } from '../common/type';
import { VideoPoolAll, VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import config from '../config';
import { In } from 'typeorm';

describe('EncoderService.finishEncode', () => {
  it.each([
    ['private', undefined, VideoPoolStatus.PUBLISHED],
    ['private', 'false', VideoPoolStatus.PUBLISHED],
    ['private', 'true', VideoPoolStatus.WAITING_REVIEW],
    ['cloud', 'false', VideoPoolStatus.WAITING_REVIEW],
  ] as const)('finalizes encoded video in %s mode with moderation=%s', async (mode, moderation, status) => {
    const service = Object.create(EncoderService.prototype) as EncoderService;
    const uploadVideoQueueRepository = { update: jest.fn().mockResolvedValue({}) };
    const redis = { del: jest.fn().mockResolvedValue(1) };
    const updateVideoCover = jest.fn().mockResolvedValue(undefined);
    const cleanVideoCache = jest.fn().mockResolvedValue(undefined);
    const update = jest.fn().mockResolvedValue({ affected: 1 });
    const updateAggregate = jest.fn().mockResolvedValue({ affected: 1 });
    const repo = {
      target: 'VideoPoolPartition',
      manager: {
        transaction: (run: (manager: unknown) => Promise<void>) => run({
          getRepository: (target: unknown) =>
            target === VideoPoolAll ? { update: updateAggregate } : { update },
        }),
      },
    };
    const spy = jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(repo as never);

    (service as any).uploadVideoQueueRepository = uploadVideoQueueRepository;
    (service as any).redis = redis;
    (service as any).updateVideoCover = updateVideoCover;
    (service as any).cache = { cleanVideoCache };

    const previousMode = config.deployMode;
    const previousModeration = process.env.QRVIDEA_MODERATION_ENABLED;
    try {
      config.deployMode = mode;
      if (moderation === undefined) delete process.env.QRVIDEA_MODERATION_ENABLED;
      else process.env.QRVIDEA_MODERATION_ENABLED = moderation;
      await (service as any).finishEncode('pool-1', 'user-1');
    } finally {
      spy.mockRestore();
      config.deployMode = previousMode;
      if (previousModeration === undefined) delete process.env.QRVIDEA_MODERATION_ENABLED;
      else process.env.QRVIDEA_MODERATION_ENABLED = previousModeration;
    }

    expect(updateVideoCover).toHaveBeenCalledWith('user-1', 'pool-1');

    expect(uploadVideoQueueRepository.update).toHaveBeenCalledWith(
      { videoPoolId: 'pool-1', userid: 'user-1' },
      { status: UploadVideoQueueStatus.SUCCESS },
    );
    expect(update).toHaveBeenCalledWith(
      {
        video_pool_id: 'pool-1',
        userid: 'user-1',
        status: In([VideoPoolStatus.PROCESSING, VideoPoolStatus.FAIL]),
      },
      expect.objectContaining({ status }),
    );
    expect(updateAggregate).toHaveBeenCalledWith(
      { video_pool_id: 'pool-1', userid: 'user-1' },
      expect.objectContaining({ status }),
    );
    expect(cleanVideoCache.mock.calls).toEqual(
      status === VideoPoolStatus.PUBLISHED ? [['pool-1']] : [],
    );
    expect(redis.del).toHaveBeenCalledWith(
      expect.stringContaining(':pool-1'),
      expect.stringContaining(':pool-1'),
    );
  });

  it.each([VideoPoolStatus.USER_DELETED, VideoPoolStatus.FORBIDDEN])(
    'does not start replacement encoding when the saved video has status %s',
    async (status) => {
      const service = Object.create(EncoderService.prototype) as EncoderService;
      const repo = { findOne: jest.fn().mockResolvedValue({ status }), update: jest.fn() };
      const spy = jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(repo as never);
      try {
        await expect((service as any).ensureVideoPoolProcessing({
          userid: 'user-1',
          videoPoolId: 'pool-1',
        })).rejects.toThrow('Cannot encode a deleted or blocked video');
        expect(repo.update).not.toHaveBeenCalled();
      } finally {
        spy.mockRestore();
      }
    },
  );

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
