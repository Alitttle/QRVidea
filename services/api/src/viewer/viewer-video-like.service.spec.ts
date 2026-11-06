import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ViewerVideoLikeService } from './viewer-video-like.service';
import { ViewerVideoLike } from './entity/viewer-video-like.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';

describe('ViewerVideoLikeService', () => {
  let service: ViewerVideoLikeService;
  let mockViewerVideoLikeRepo: { findAndCount: jest.Mock };
  let mockVideoSettingRepo: Record<string, jest.Mock>;
  let mockRedis: {
    pipeline: jest.Mock;
    get: jest.Mock;
    setex: jest.Mock;
  };

  let mockPipeline: {
    incrby: jest.Mock;
    rpush: jest.Mock;
    exec: jest.Mock;
  };

  const viewerId = 'viewer-uuid';
  const videoPoolId = 'video-pool-123';

  beforeEach(async () => {
    mockViewerVideoLikeRepo = {
      findAndCount: jest.fn(),
    };

    mockVideoSettingRepo = {
      findOne: jest.fn(),
    } as any;

    mockPipeline = {
      incrby: jest.fn().mockReturnThis(),
      rpush: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([[null, 1], [null, 1]]),
    };

    mockRedis = {
      pipeline: jest.fn(() => mockPipeline),
      get: jest.fn(),
      setex: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewerVideoLikeService,
        {
          provide: getRepositoryToken(ViewerVideoLike, 'default'),
          useValue: mockViewerVideoLikeRepo,
        },
        {
          provide: getRepositoryToken(VideoSetting, 'default'),
          useValue: mockVideoSettingRepo,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
      ],
    }).compile();

    service = module.get<ViewerVideoLikeService>(ViewerVideoLikeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('like', () => {
    it('should push to queue and incr cache then return totalLikeCount', async () => {
      const result = await service.like(viewerId, videoPoolId);

      expect(mockRedis.pipeline).toHaveBeenCalled();
      expect(mockPipeline.incrby).toHaveBeenCalledWith(
        expect.stringContaining(videoPoolId),
        1,
      );
      expect(mockPipeline.rpush).toHaveBeenCalledWith(
        expect.any(String),
        JSON.stringify({ viewerId, videoPoolId, count: 1 }),
      );
      expect(result.videoPoolId).toBe(videoPoolId);
      expect(result.totalLikeCount).toBe(1);
    });

    it('should respect custom count when provided', async () => {
      mockPipeline.exec.mockResolvedValue([[null, 5], [null, 1]]);

      const result = await service.like(viewerId, videoPoolId, 5);

      expect(mockPipeline.incrby).toHaveBeenCalledWith(
        expect.stringContaining(videoPoolId),
        5,
      );
      expect(mockPipeline.rpush).toHaveBeenCalledWith(
        expect.any(String),
        JSON.stringify({ viewerId, videoPoolId, count: 5 }),
      );
      expect(result.totalLikeCount).toBe(5);
    });
  });

  describe('getLikedVideos', () => {
    it('should return paginated liked videos with video info', async () => {
      const list = [
        {
          viewer_id: viewerId,
          video_pool_id: 'v1',
          like_count: 2,
          updated_at: new Date('2024-01-02'),
          videoSetting: {
            video_pool_id: 'v1',
            title: '视频1',
          },
        },
      ];
      mockViewerVideoLikeRepo.findAndCount.mockResolvedValue([list, 1]);

      const result = await service.getLikedVideos(viewerId, 1, 10);

      expect(mockViewerVideoLikeRepo.findAndCount).toHaveBeenCalledWith({
        where: { viewer_id: viewerId },
        relations: ['videoSetting'],
        order: { updated_at: 'DESC' },
        skip: 0,
        take: 10,
      });
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
      expect(result.list).toHaveLength(1);
      expect(result.list[0].video_pool_id).toBe('v1');
      expect(result.list[0].title).toBe('视频1');
      expect(result.list[0].like_count).toBe(2);
    });

    it('should use default page and pageSize when not provided', async () => {
      mockViewerVideoLikeRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.getLikedVideos(viewerId);

      expect(mockViewerVideoLikeRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({}),
      );
      expect(mockViewerVideoLikeRepo.findAndCount.mock.calls[0][0].skip).toBe(
        0,
      );
      expect(mockViewerVideoLikeRepo.findAndCount.mock.calls[0][0].take).toBe(
        10,
      );
    });
  });
});
