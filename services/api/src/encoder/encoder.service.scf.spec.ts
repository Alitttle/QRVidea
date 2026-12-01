import { EncoderService } from './encoder.service';
import { ScfJob } from './scf.protocol';
import { RustfsProvider } from '../storage/rustfs.provider';
import { VideoPoolAll, VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { VideoPoolStatus } from '../common/type';
import ffmpeg from 'fluent-ffmpeg';
import config from '../config';
import { In } from 'typeorm';
jest.mock('fluent-ffmpeg', () => ({
  __esModule: true,
  default: { ffprobe: jest.fn() },
}));

describe('SCF result application', () => {
  const job: ScfJob = {
    jobId: 'job',
    owner: 'owner',
    videoId: 'video',
    source: { bucket: 'video', key: 'source.mp4', bytes: 6 },
    duration: 2,
    variants: [
      { width: 320, height: 180, bitrate: 400, audioBitrate: 64, br: 1 },
    ],
    status: 'applying',
    executionId: 'execution',
    dispatchId: 'dispatch',
    attempt: 1,
    deadline: 0,
    due: 0,
    outputs: [{ br: 1, size: 10, totalBytes: 25 }],
  };
  let service: EncoderService,
    provider: RustfsProvider,
    repo: any,
    getRepo: jest.SpyInstance,
    storedStatus: VideoPoolStatus,
    updateAggregate: jest.Mock,
    cleanVideoCache: jest.Mock,
    deployMode: typeof config.deployMode,
    moderationEnabled: string | undefined;
  beforeEach(() => {
    deployMode = config.deployMode;
    moderationEnabled = process.env.QRVIDEA_MODERATION_ENABLED;
    config.deployMode = 'private';
    process.env.QRVIDEA_MODERATION_ENABLED = 'false';
    service = Object.create(EncoderService.prototype);
    provider = Object.create(RustfsProvider.prototype);
    provider.headObjectSize = jest.fn().mockResolvedValue(10);
    provider.getPublicUrl = jest
      .fn()
      .mockImplementation(({ key }) => 'https://storage.test/vod-mp4/' + key);
    let storedExt = '{}';
    storedStatus = VideoPoolStatus.PROCESSING;
    updateAggregate = jest.fn().mockResolvedValue({ affected: 1 });
    cleanVideoCache = jest.fn().mockResolvedValue(undefined);
    repo = {
      target: 'VideoPoolPartition',
      findOne: jest.fn().mockImplementation(async () => ({
        userid: 'owner',
        status: storedStatus,
        ext: storedExt,
      })),
      update: jest.fn().mockImplementation(async (where, patch) => {
        if (patch.ext) storedExt = patch.ext;
        if (patch.status !== undefined) {
          if (!where.status.value.includes(storedStatus)) return { affected: 0 };
          storedStatus = patch.status;
        }
        return { affected: 1 };
      }),
      manager: {
        transaction: (run: (manager: unknown) => Promise<void>) => run({
          getRepository: (target: unknown) => {
            if (target === VideoPoolAll) return { update: updateAggregate };
            expect(target).toBe(repo.target);
            return repo;
          },
        }),
      },
    };
    getRepo = jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue(repo);
    Object.assign(service as any, {
      storageFactory: { getProvider: () => provider },
      videoLogRepository: { update: jest.fn().mockResolvedValue({}) },
      uploadVideoQueueRepository: { update: jest.fn().mockResolvedValue({}) },
      cache: { cleanVideoCache },
      mergeEncodedExt: jest.fn().mockResolvedValue(undefined),
      saveVideoCoverToExt: jest.fn().mockResolvedValue(undefined),
    });
  });
  afterEach(() => {
    getRepo.mockRestore();
    config.deployMode = deployMode;
    if (moderationEnabled === undefined) delete process.env.QRVIDEA_MODERATION_ENABLED;
    else process.env.QRVIDEA_MODERATION_ENABLED = moderationEnabled;
  });
  it('automatically publishes verified MP4/HLS/cover output and refreshes playback cache on replay', async () => {
    const enqueue = jest.fn();
    Object.assign(service, { moderation: { enqueue } });
    await service.completeScfJob(job);
    const metadata = JSON.parse(repo.update.mock.calls[0][1].ext);
    expect(metadata.default_hls_videolink).toBe(
      'https://storage.test/vod-mp4/owner/video/scf/job/execution/320_180_0.mp4/index.m3u8',
    );
    expect(metadata.coverimage).toContain('.mp4/cover.jpg');
    expect(repo.update).toHaveBeenCalledWith(
      {
        video_pool_id: 'video',
        userid: 'owner',
        status: In([VideoPoolStatus.PROCESSING, VideoPoolStatus.FAIL]),
      },
      expect.objectContaining({ status: VideoPoolStatus.PUBLISHED }),
    );
    expect(storedStatus).toBe(VideoPoolStatus.PUBLISHED);
    expect(updateAggregate).toHaveBeenCalledWith(
      { video_pool_id: 'video', userid: 'owner' },
      expect.objectContaining({ status: VideoPoolStatus.PUBLISHED }),
    );
    expect(enqueue).not.toHaveBeenCalled();
    await service.completeScfJob(job);
    expect(updateAggregate).toHaveBeenCalledTimes(1);
    expect(cleanVideoCache.mock.calls).toEqual([['video'], ['video']]);
  });
  it.each([VideoPoolStatus.REVIEW_FAIL, VideoPoolStatus.FORBIDDEN])(
    'keeps status %s when completion arrives after the video was restricted',
    async (status) => {
      storedStatus = status;
      await service.completeScfJob(job);
      expect(storedStatus).toBe(status);
      expect(updateAggregate).not.toHaveBeenCalled();
    },
  );
  it('does not publish a deleted video on late completion', async () => {
    storedStatus = VideoPoolStatus.USER_DELETED;
    await expect(service.completeScfJob(job)).rejects.toThrow('no longer exists');
    expect(updateAggregate).not.toHaveBeenCalled();
  });
  it('keeps the published status and retries cache invalidation if it fails after commit', async () => {
    cleanVideoCache.mockRejectedValueOnce(Error('temporary Redis error'));
    await expect(service.completeScfJob(job)).rejects.toThrow('temporary Redis error');
    expect(storedStatus).toBe(VideoPoolStatus.PUBLISHED);
    await service.completeScfJob(job);
    expect(updateAggregate).toHaveBeenCalledTimes(1);
    expect(cleanVideoCache).toHaveBeenCalledTimes(2);
  });
  it('never marks success for missing manifests or a source-size mismatch', async () => {
    jest.mocked(provider.headObjectSize).mockResolvedValueOnce(9);
    await expect(service.completeScfJob(job)).rejects.toThrow('Incomplete SCF');
    expect(
      (service as any).uploadVideoQueueRepository.update,
    ).not.toHaveBeenCalled();
    jest
      .mocked(provider.headObjectSize)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(null);
    await expect(service.completeScfJob(job)).rejects.toThrow('Incomplete SCF');
  });
  it('queues content detection only after a verified transcode is saved as pending review', async () => {
    process.env.QRVIDEA_MODERATION_ENABLED = 'true';
    const enqueue = jest.fn(async () => {
      expect(repo.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ video_pool_id: 'video', userid: 'owner' }),
        expect.objectContaining({ status: VideoPoolStatus.WAITING_REVIEW }),
      );
    });
    Object.assign(service, { moderation: { enqueue } });
    await service.completeScfJob(job);
    expect(enqueue).toHaveBeenCalledWith(job);
    jest.mocked(provider.headObjectSize).mockResolvedValueOnce(0);
    await expect(service.completeScfJob(job)).rejects.toThrow('Incomplete SCF');
    expect(enqueue).toHaveBeenCalledTimes(1);
  });
  it('updates progress only while processing, so a late heartbeat cannot revert success', async () => {
    await service.progressScfJob({ ...job, progress: 95 });
    expect((service as any).videoLogRepository.update).toHaveBeenCalledWith(
      {
        video_pool_id: 'video',
        userid: 'owner',
        status: VideoPoolStatus.PROCESSING,
      },
      { percent: 95 },
    );
  });
  it('accepts streams without per-stream bitrate, as produced by WebM containers', () => {
    const stream = { codec_type: 'video', width: 320, height: 180 };
    expect((service as any).getMaxBitrateStream([stream], 'video')).toBe(stream);
    expect((service as any).getMaxBitrateStream([stream], 'audio')).toBeNull();
    const higher = { ...stream, bit_rate: '1000000' }, lower = { ...stream, bit_rate: '900000' };
    expect((service as any).getMaxBitrateStream([lower, higher], 'video')).toBe(higher);
  });
  it('routes actual upload preparation to SCF, reserves quota once and sends no URL or internal JWT', async () => {
    const oldMode = config.deployMode,
      oldBackend = process.env.VOD_ENCODER_BACKEND;
    config.deployMode = 'private';
    process.env.VOD_ENCODER_BACKEND = 'scf';
    const scf = {
      active: jest.fn().mockResolvedValue(null),
      submit: jest.fn().mockResolvedValue(job),
    };
    const reserveTranscode = jest.fn().mockResolvedValue(undefined),
      startEncoderJob = jest.fn(),
      getToken = jest.fn();
    Object.assign(provider, {
      parseObjectRef: () => ({ bucket: 'video', key: 'upload/source.mp4' }),
      presignGet: jest
        .fn()
        .mockResolvedValue(
          'https://storage.test/source?signature=private-fixture',
        ),
    });
    Object.assign(service as any, {
      scf,
      trialService: { reserveTranscode },
      redis: { set: jest.fn().mockResolvedValue('OK'), del: jest.fn() },
      saveVideoDurationToExt: jest.fn(),
      upsertVideoLogProcessing: jest.fn(),
      startEncoderJob,
      getToken,
    });
    jest
      .mocked(ffmpeg.ffprobe)
      .mockImplementation((...args: any[]) =>
        args.at(-1)(null, {
          format: { size: 6, duration: 2 },
          streams: [
            {
              codec_type: 'video',
              bit_rate: '400000',
              width: 320,
              height: 180,
            },
          ],
        }),
      );
    try {
      await service.addVideo({
        id: 'video',
        accountId: 'owner',
        name: 'source.mp4',
        sourceUrl: 'https://storage.test/vod-upload/upload/source.mp4',
      });
      expect(scf.submit).toHaveBeenCalledWith(
        expect.objectContaining({
          owner: 'owner',
          videoId: 'video',
          source: { bucket: 'video', key: 'upload/source.mp4', bytes: 6 },
        }),
      );
      expect(reserveTranscode).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(scf.submit.mock.calls)).not.toContain('signature');
      expect(getToken).not.toHaveBeenCalled();
      expect(startEncoderJob).not.toHaveBeenCalled();
    } finally {
      config.deployMode = oldMode;
      if (oldBackend === undefined) delete process.env.VOD_ENCODER_BACKEND;
      else process.env.VOD_ENCODER_BACKEND = oldBackend;
    }
  });
  it('marks a preparation failure without leaking a signed probe URL', async () => {
    const oldBackend = process.env.VOD_ENCODER_BACKEND;
    process.env.VOD_ENCODER_BACKEND = 'scf';
    const logger = { error: jest.fn() },
      updateVideoPoolStatus = jest.fn();
    Object.assign(service as any, {
      scf: { active: jest.fn().mockResolvedValue(null) },
      resolveSourceUrlForEncode: jest
        .fn()
        .mockResolvedValue('https://private.test/?signature=secret-fixture'),
      redis: { set: jest.fn().mockResolvedValue('OK'), del: jest.fn() },
      logger,
      updateVideoPoolStatus,
    });
    jest
      .mocked(ffmpeg.ffprobe)
      .mockImplementation((...args: any[]) =>
        args.at(-1)(Error('signed URL: secret-fixture')),
      );
    try {
      await service.addVideo({
        id: 'video',
        accountId: 'owner',
        name: 'source.mp4',
        sourceUrl: 'https://source.test',
      });
      expect(updateVideoPoolStatus).toHaveBeenCalledWith(
        'owner',
        'video',
        VideoPoolStatus.FAIL,
      );
      expect(JSON.stringify(logger.error.mock.calls)).not.toContain(
        'secret-fixture',
      );
      expect(
        (service as any).uploadVideoQueueRepository.update,
      ).toHaveBeenCalled();
    } finally {
      if (oldBackend === undefined) delete process.env.VOD_ENCODER_BACKEND;
      else process.env.VOD_ENCODER_BACKEND = oldBackend;
    }
  });
});
