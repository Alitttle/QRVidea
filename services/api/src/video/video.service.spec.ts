import { Test, TestingModule } from '@nestjs/testing';
import { VideoService } from './video.service';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user/entity/user.entity';
import { UploadVideoQueue } from './entity/video_pool.entity';
import Redis from 'ioredis';
import {
  UploadVideoDto,
  UploadVideoSuccessDto,
  UploadVideoFailDto,
  UploadHeartBeatDto,
} from './dto/video.dto';
import {
  SessionType,
  UploadType,
  UploadVideoQueueStatus,
  VideoPoolStatus,
} from '../common/type';
import config from '../config';
import { UPLOADING_VIDEO_LIST } from '../common/redisStaticVal';
import { VideoPoolEntityFactory, Video_Pool } from './entity/video_pool.entity';
import { VideoMonthlyEntityFactory } from './entity/video_monthly.entity';
import * as utils from '../common/utils';
import { VideoPoolExtDto } from './dto/video-ext.dto';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { VideoLog } from './entity/video_log.entity';
import QRCode from 'qrcode';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { HostSetting } from './entity/host-setting.entity';
import { PlayProfile } from './entity/play-profile.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { Ccuserjoinitem } from './entity/ccuserjoinitem.entity';
import { UserGlobalService } from '../user/user.global.service';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import { CataProfile } from '../cata/entity/cata_profile.entity';
import { MaterialService } from '../material/material.service';
import { TrashVideoQueueService } from './trash-video-queue.service';
import { SpaceStatManager } from '../resource-check/space-stat-manager.service';
import { SharePageFooterService } from './share-page-footer.service';
import { ColumnWatchCdnService } from '../cdn/column-watch-cdn.service';
import { CustomPageWatchCdnService } from '../cdn/custom-page-watch-cdn.service';
import { VideoOutline } from './entity/video_outline.entity';
import { VideoSetting } from './entity/video_setting.entity';
import { portResult } from '../common/common';
import { EncoderService } from '../encoder/encoder.service';
import { CosService } from '../cos/cos.service';
import { SharePageFooterService } from './share-page-footer.service';


// Mock dependencies
jest.mock('crypto', () => ({
  createHash: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn().mockReturnValue('mocked-hash'),
  }),
  randomUUID: jest.fn().mockReturnValue('mocked-uuid'),
}));

jest.mock('qrcode', () => ({
  toBuffer: jest.fn(),
}));

jest.mock('../common/utils', () => {
  const actual = jest.requireActual('../common/utils') as typeof import('../common/utils');
  return {
    ...actual,
    getTimestamp: jest.fn().mockReturnValue(1234567890),
    parseJson: jest.fn((str) => {
      if (!str) return null;
      try {
        return JSON.parse(str);
      } catch (e) {
        return null;
      }
    }),
    isObject: jest.fn(
      (val) => val !== null && typeof val === 'object' && !Array.isArray(val),
    ),
  };
});

jest.mock('./entity/video_pool.entity', () => {
  const originalModule = jest.requireActual('./entity/video_pool.entity');
  return {
    ...originalModule,
    VideoPoolEntityFactory: {
      getRepository: jest.fn(),
    },
  };
});

jest.mock('./entity/video_monthly.entity', () => {
  const originalModule = jest.requireActual('./entity/video_monthly.entity');
  return {
    ...originalModule,
    VideoMonthlyEntityFactory: {
      getRepository: jest.fn(),
    },
  };
});

// PQYO-23574 D18 第 6 条（评审 I2）：`POST /video/save-video-config` → `updateWechatPageInfo` 会
// `upsert({ pdf_material_id })`，改掉播放页 `前缀:rid_<vid>` 里那条「视频自带 PDF」。带 `pdfMaterialId`
// 保存时必须按该视频的 video_pool_id 反查所属专栏并失效其观看端学习资料缓存。
// 观测方式：mock 共享缓存模块（本文件测的是 VideoService 的编排）。用 requireActual 展开避免
// 漏掉同一模块的其它导出（material.service 等也会 import）。
jest.mock('../video-column/watch-learning-material-cache', () => {
  const actual = jest.requireActual(
    '../video-column/watch-learning-material-cache',
  );
  return {
    ...actual,
    resolveColumnsUsingVideoPoolId: jest.fn().mockResolvedValue([]),
    clearWatchLearningMaterialCacheForColumns: jest
      .fn()
      .mockResolvedValue(undefined),
  };
});

describe('VideoService', () => {
  let service: VideoService;
  let userRepository: jest.Mocked<Repository<User>>;
  let uploadVideoQueueRepository: jest.Mocked<Repository<UploadVideoQueue>>;
  let encoderService: { scheduleEncodeAfterUpload: jest.Mock };
  let redis: jest.Mocked<Redis>;
  let mockVideoRepo: jest.Mocked<Repository<Video_Pool>>;
  let mockVideoMonthlyRepo: jest.Mocked<Repository<any>>;
  const mockSession: import('../types/request').UserForToken = {
    userid: 'test-user-id',
    ccUserId: 'test-user-id',
    username: 'test-username',
    email: 'test-email',
    name: 'Test User',
    isAdministrator: false,
    webDomain: 'test.com',
    grade: 'A',
    childuserid: '',
    childEmail: '',
    childusername: '',
    userlevel: '1',
    permissions_new: '',
    jwtType: 'access',
  };

  beforeEach(async () => {
    // Create mock repositories and Redis
    const mockUserRepository = {
      exists: jest.fn(),
      findOne: jest.fn().mockResolvedValue({ userId: 'test-user-id', packagetypeId: 3 }),
    };

    const mockUploadVideoQueueRepository = {
      exists: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
    };

    const mockRedis = {
      zadd: jest.fn(),
      zrem: jest.fn(),
      get: jest.fn(),
      set: jest.fn(),
      setex: jest.fn(),
      del: jest.fn(),
      rpush: jest.fn(),
      lrange: jest.fn(),
      ltrim: jest.fn(),
    };

    const mockPolyvDataSource = {
      transaction: jest.fn(),
    };

    const videoLogRepository = {
      findOne: jest.fn(),
    };

    const mockSpaceState = {
      getDisplayTotalAvailable: () => Number.MAX_SAFE_INTEGER,
      isNoAmountAndOutOfAvailable: () => false,
      isNoAmountAndServiceExpired: () => false,
      getPackageExpireDate: () => new Date(Date.now() + 86400000),
    };
    const mockUserResourceAvailableService = {
      getSpaceItemState: jest.fn().mockResolvedValue(mockSpaceState),
      getSpaceItemStateByUserId: jest.fn().mockResolvedValue(mockSpaceState),
      getFlowItemStateByUserId: jest.fn().mockResolvedValue(mockSpaceState),
    };

    const mockHostSettingRepository = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };

    const mockPlayProfileRepository = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };

    const mockUserConfigItemRepository = {
      find: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
    };

    const mockCcuserjoinitemRepository = {
      findOne: jest.fn(),
    };

    const mockUserGlobalService = {
      isCuplayeFreePackageUser: jest.fn(),
      deleteUserCache: jest.fn(),
    };

    const mockUserConfigRepository: any = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn(),
    };

    const mockCataProfileRepository: any = {
      createQueryBuilder: jest.fn().mockReturnValue({
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        setParameters: jest.fn().mockReturnThis(),
        execute: jest.fn(),
      }),
    };
    const mockVideoSettingRepository: any = {
      upsert: jest.fn(),
      findOne: jest.fn(),
    };

    encoderService = {
      validateTrialUpload: jest.fn().mockResolvedValue(undefined),
      scheduleEncodeAfterUpload: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideoService,
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        {
          provide: getDataSourceToken('polyv'),
          useValue: mockPolyvDataSource,
        },
        {
          provide: getRepositoryToken(User, 'default'),
          useValue: mockUserRepository,
        },
        {
          provide: getRepositoryToken(UploadVideoQueue, 'polyv'),
          useValue: mockUploadVideoQueueRepository,
        },
        {
          provide: getRepositoryToken(VideoLog, 'polyv'),
          useValue: videoLogRepository,
        },
        {
          provide: getRepositoryToken(CcUserChildren, 'polyv'),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: AliOssService,
          useValue: {
            delete: jest.fn(),
            deleteList: jest.fn(),
          },
        },
        {
          provide: CacheManagerService,
          useValue: {
            cleanVideoCache: jest.fn(),
            cleanFirstImageCache: jest.fn(),
            clearResourceItemStateCache: jest.fn(),
          },
        },
        {
          provide: UserResourceAvailableService,
          useValue: mockUserResourceAvailableService,
        },
        {
          provide: getRepositoryToken(HostSetting, 'polyv'),
          useValue: mockHostSettingRepository,
        },
        {
          provide: getRepositoryToken(PlayProfile, 'polyv'),
          useValue: mockPlayProfileRepository,
        },
        {
          provide: getRepositoryToken(UserConfigItemEntity, 'polyv'),
          useValue: mockUserConfigItemRepository,
        },
        {
          provide: getRepositoryToken(Ccuserjoinitem, 'polyv'),
          useValue: mockCcuserjoinitemRepository,
        },
        {
          provide: getRepositoryToken(UserConfigEntity, 'polyv'),
          useValue: mockUserConfigRepository,
        },
        {
          provide: getRepositoryToken(CataProfile, 'polyv'),
          useValue: mockCataProfileRepository,
        },
        {
          provide: getRepositoryToken(VideoSetting, 'default'),
          useValue: mockVideoSettingRepository,
        },
        {
          provide: UserGlobalService,
          useValue: mockUserGlobalService,
        },
        {
          provide: PackageEntitlementService,
          useValue: {
            getEntitlementsForUser: jest.fn().mockResolvedValue({
              albumMaxNum: 10,
              videoColumnMaxNum: 5,
              videoEncryptEnabled: true,
              isFreeTier: false,
            }),
            isVideoEncryptEnabled: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: MaterialService,
          useValue: {},
        },
        {
          provide: EncoderService,
          useValue: encoderService,
        },
        {
          provide: CosService,
          useValue: {
            uploadPublicImage: jest.fn(),
            uploadVodCoverImage: jest.fn(),
          },
        },
        {
          provide: TrashVideoQueueService,
          useValue: {
            truncateVideoBatch: jest.fn(),
            handleVideoQueueAsync: jest.fn(),
          },
        },
        {
          provide: SpaceStatManager,
          useValue: {
            lockUpdateSpaceStat: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: SharePageFooterService,
          useValue: {
            invalidateResolveForWatchCache: jest
              .fn()
              .mockResolvedValue(undefined),
          },
        },
        {
          provide: ColumnWatchCdnService,
          useValue: {
            purgeAllColumnPagesByUserId: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: CustomPageWatchCdnService,
          useValue: {
            purgeAllCustomPagesByUserId: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<VideoService>(VideoService);
    userRepository = module.get(getRepositoryToken(User, 'default'));
    uploadVideoQueueRepository = module.get(
      getRepositoryToken(UploadVideoQueue, 'polyv'),
    );
    redis = module.get('default_IORedisModuleConnectionToken');

    mockVideoRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      exists: jest.fn().mockResolvedValue(false),
      save: jest.fn().mockResolvedValue(undefined),
    } as any;
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(
      mockVideoRepo,
    );

    mockVideoMonthlyRepo = {
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn(),
      }),
    } as any;
    (VideoMonthlyEntityFactory.getRepository as jest.Mock).mockReturnValue(
      mockVideoMonthlyRepo,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('uploadVideo', () => {
    const uploadVideoDto: UploadVideoDto = {
      videos: [
        {
          cataId: '1',
          filename: 'test-video.mp4',
          title: 'Test Video',
          size: 1024 * 1024, // 1MB
          tag: 'test',
        },
      ],
    };

    const options = {
      user: mockSession,
      body: uploadVideoDto,
      ip: '127.0.0.1',
    };

    it('should upload video successfully', async () => {
      // Arrange
      uploadVideoQueueRepository.exists.mockResolvedValue(false);
      uploadVideoQueueRepository.save.mockResolvedValue([] as any);
      jest.spyOn(service, 'isHaveStorage').mockReturnValue(true);
      jest
        .spyOn(service, 'generateVideoPoolId')
        .mockReturnValue('test-pool-id');

      // Act
      const result = await service.uploadVideo(options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual(['test-pool-id']);
      expect(uploadVideoQueueRepository.save).toHaveBeenCalled();
      const saved = uploadVideoQueueRepository.save.mock.calls[0][0] as Array<{
        extra?: string;
      }>;
      expect(saved[0].extra).toBe('{}');
    });

    it('should write antiRecord into queue extra and ensure validUrl when enabled', async () => {
      uploadVideoQueueRepository.exists.mockResolvedValue(false);
      uploadVideoQueueRepository.save.mockResolvedValue([] as any);
      jest.spyOn(service, 'isHaveStorage').mockReturnValue(true);
      jest
        .spyOn(service, 'generateVideoPoolId')
        .mockReturnValue('test-pool-id');
      const ensureSpy = jest
        .spyOn(service as any, 'ensurePlayProfileValidUrl')
        .mockResolvedValue(undefined);

      const result = await service.uploadVideo({
        ...options,
        body: {
          videos: [
            {
              ...uploadVideoDto.videos[0],
              ext: {
                marqueeEnabled: 'Y',
                marqueeType: 'fixed',
                marquee: '课程',
              },
            },
          ],
        },
      });

      expect(result.success).toBe(true);
      const saved = uploadVideoQueueRepository.save.mock.calls[0][0] as Array<{
        extra?: string;
      }>;
      expect(JSON.parse(saved[0].extra as string)).toEqual({
        antiRecord: {
          marqueeEnabled: 'Y',
          marqueeType: 'fixed',
          marquee: '课程',
        },
      });
      expect(ensureSpy).toHaveBeenCalledWith(mockSession.ccUserId);
    });

    it('should skip video when antiRecord extra exceeds 1024', async () => {
      uploadVideoQueueRepository.exists.mockResolvedValue(false);
      jest.spyOn(service, 'isHaveStorage').mockReturnValue(true);
      jest
        .spyOn(service, 'generateVideoPoolId')
        .mockReturnValue('test-pool-id');

      const result = await service.uploadVideo({
        ...options,
        body: {
          videos: [
            {
              ...uploadVideoDto.videos[0],
              ext: {
                marqueeEnabled: 'Y',
                marquee: 'x'.repeat(1100),
              },
            },
          ],
        },
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual([null]);
      expect(uploadVideoQueueRepository.save).not.toHaveBeenCalled();
    });

    it('should fail when space is insufficient', async () => {
      const mockUserResourceAvailableService = {
        getSpaceItemStateByUserId: jest.fn().mockResolvedValue({
          getDisplayTotalAvailable: () => 0,
          isNoAmountAndOutOfAvailable: () => true,
        }),
      };
      (service as any).userResourceAvailableService =
        mockUserResourceAvailableService;

      const result = await service.uploadVideo(options);

      expect(result.success).toBe(false);
      expect(uploadVideoQueueRepository.save).not.toHaveBeenCalled();
    });

    it('should skip video when storage is insufficient', async () => {
      // Arrange
      userRepository.exists.mockResolvedValue(true);
      jest.spyOn(service, 'isHaveStorage').mockReturnValue(false);

      // Act
      const result = await service.uploadVideo(options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual([null]);
      expect(uploadVideoQueueRepository.save).not.toHaveBeenCalled();
    });

    it('should generate unique videoPoolId when collision exists', async () => {
      // Arrange
      userRepository.exists.mockResolvedValue(true);
      uploadVideoQueueRepository.exists
        .mockResolvedValueOnce(true) // First ID exists
        .mockResolvedValueOnce(false); // Second ID doesn't exist
      uploadVideoQueueRepository.save.mockResolvedValue([] as any);
      jest.spyOn(service, 'isHaveStorage').mockReturnValue(true);
      jest
        .spyOn(service, 'generateVideoPoolId')
        .mockReturnValueOnce('existing-id')
        .mockReturnValueOnce('unique-id');

      // Act
      const result = await service.uploadVideo(options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual(['unique-id']);
      expect(service.generateVideoPoolId).toHaveBeenCalledTimes(2);
    });

    it('should handle multiple videos with mixed storage availability', async () => {
      // Arrange
      const multiVideoDto: UploadVideoDto = {
        videos: [
          {
            cataId: '1',
            filename: 'video1.mp4',
            title: 'Video 1',
            size: 1024,
            tag: 'tag1',
          },
          {
            cataId: '2',
            filename: 'video2.mp4',
            title: 'Video 2',
            size: 2048,
            tag: 'tag2',
          },
        ],
      };

      userRepository.exists.mockResolvedValue(true);
      uploadVideoQueueRepository.exists.mockResolvedValue(false);
      uploadVideoQueueRepository.save.mockResolvedValue([] as any);
      jest
        .spyOn(service, 'isHaveStorage')
        .mockReturnValueOnce(true)
        .mockReturnValueOnce(false);
      jest
        .spyOn(service, 'generateVideoPoolId')
        .mockReturnValue('test-pool-id');

      // Act
      const result = await service.uploadVideo({
        user: mockSession,
        body: multiVideoDto,
        ip: '127.0.0.1',
      });

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual(['test-pool-id', null]);
    });
  });

  describe('isHaveStorage', () => {
    it('should return true when space is available', async () => {
      const result = await service.isHaveStorage('test-user-id', 1024);
      expect(result).toBe(true);
    });

    it('should return false when space is exhausted', async () => {
      const userResource = (service as any).userResourceAvailableService;
      userResource.getSpaceItemStateByUserId.mockResolvedValueOnce({
        isNoAmountAndOutOfAvailable: () => true,
        getDisplayTotalAvailable: () => 0,
      });
      const result = await service.isHaveStorage('test-user-id', 1024);
      expect(result).toBe(false);
    });
  });

  describe('generateVideoPoolId', () => {
    it('should generate unique video pool ID', () => {
      // Act
      const result = service.generateVideoPoolId('test-user');

      // Assert
      expect(result).toBe('test-usersh');
    });
  });

  describe('uploadVideoSuccess', () => {
    const uploadVideoSuccessDto: UploadVideoSuccessDto = {
      videoPoolId: 'test-pool-id',
      videoUrl: 'https://example.com/video.mp4',
    };

    it('should update video status to waiting when upload succeeds', async () => {
      // Arrange
      const mockVideoQueue = {
        videoPoolId: 'test-pool-id',
        userid: 'test-user-id',
        status: UploadVideoQueueStatus.PRE_UPLOADING,
      };
      uploadVideoQueueRepository.findOne.mockResolvedValue(
        mockVideoQueue as any,
      );
      uploadVideoQueueRepository.update.mockResolvedValue({
        affected: 1,
      } as any);

      // Act
      const result = await service.uploadVideoSuccess(
        mockSession.userid,
        uploadVideoSuccessDto,
      );

      // Assert
      expect(result.success).toBe(true);
      expect(uploadVideoQueueRepository.findOne).toHaveBeenCalledWith({
        where: {
          userid: mockSession.userid,
          videoPoolId: 'test-pool-id',
        },
      });
      expect(uploadVideoQueueRepository.update).toHaveBeenCalledWith(
        { videoPoolId: 'test-pool-id' },
        {
          status: UploadVideoQueueStatus.TEST_PRE_PROCESS,
          filePath: 'https://example.com/video.mp4',
          ossFilePath: 'video.mp4',
        },
      );
      expect(encoderService.scheduleEncodeAfterUpload).toHaveBeenCalledWith({
        ...mockVideoQueue,
        status: UploadVideoQueueStatus.TEST_PRE_PROCESS,
        filePath: 'https://example.com/video.mp4',
        ossFilePath: 'video.mp4',
      });
    });

    it('keeps an uploaded video pending review when encoder is disabled', async () => {
      const enabled = config.encoder.enabled;
      Object.defineProperty(config.encoder, 'enabled', {
        value: false,
        configurable: true,
      });
      const videoPoolId = 'sf472ab8b6072bc645b11d98db8f361e';
      const userid = 'sf472ab8b6';
      const videoUrl =
        'https://ksway-vod-src-1304028096.cos.na-siliconvalley.myqcloud.com/uploadvideo/20261016/sf472ab8b6072bc645b11d98db8f361e.mp4';
      uploadVideoQueueRepository.findOne.mockResolvedValue({
        videoPoolId,
        userid,
        status: UploadVideoQueueStatus.PRE_UPLOADING,
        title: '20190916_sight_1473877',
        cataid: '1',
        source: '主账号',
        filesize: '1473877',
        storage_type: 'ab',
        luping: '0',
        extra: JSON.stringify({
          antiRecord: { marqueeEnabled: 'Y', marquee: '哈哈哈' },
        }),
      } as any);
      uploadVideoQueueRepository.update.mockResolvedValue({
        affected: 1,
      } as any);
      mockVideoRepo.exists.mockResolvedValue(false);

      try {
        const result = await service.uploadVideoSuccess(userid, {
          videoPoolId,
          videoUrl,
        });

        expect(result.success).toBe(true);
        expect(VideoPoolEntityFactory.getRepository).toHaveBeenCalledWith(
          userid,
        );
        expect(mockVideoRepo.save).toHaveBeenCalledTimes(1);
        const saved = mockVideoRepo.save.mock.calls[0][0] as Video_Pool;
        expect(saved.video_pool_id).toBe(videoPoolId);
        expect(saved.userid).toBe(userid);
        expect(saved.status).toBe(VideoPoolStatus.WAITING_REVIEW);
        expect(saved.status).not.toBe(VideoPoolStatus.USER_DELETED);
        expect(saved.cataid).toBe('1');
        expect(saved.field1).toBe('');
        const ext = JSON.parse(saved.ext || '{}') as {
          default_videolink?: string;
          source_file?: string;
          marqueeEnabled?: string;
          marquee?: string;
          playauth?: string;
        };
        expect(ext.default_videolink).toBe(videoUrl);
        expect(ext.marqueeEnabled).toBe('Y');
        expect(ext.marquee).toBe('哈哈哈');
        expect(ext.playauth).toBe('Y');
        expect(ext.source_file).toBe(
          'uploadvideo/20261016/sf472ab8b6072bc645b11d98db8f361e.mp4',
        );
      } finally {
        Object.defineProperty(config.encoder, 'enabled', {
          value: enabled,
          configurable: true,
        });
      }
    });

    it('does not overwrite an existing video_pool row when encoder is disabled', async () => {
      const enabled = config.encoder.enabled;
      Object.defineProperty(config.encoder, 'enabled', {
        value: false,
        configurable: true,
      });
      uploadVideoQueueRepository.findOne.mockResolvedValue({
        videoPoolId: 'sf472ab8b6072bc645b11d98db8f361e',
        userid: 'sf472ab8b6',
        status: UploadVideoQueueStatus.PRE_UPLOADING,
        cataid: '1',
        source: '主账号',
      } as any);
      uploadVideoQueueRepository.update.mockResolvedValue({
        affected: 1,
      } as any);
      mockVideoRepo.exists.mockResolvedValue(true);

      try {
        await service.uploadVideoSuccess('sf472ab8b6', {
          videoPoolId: 'sf472ab8b6072bc645b11d98db8f361e',
          videoUrl: 'https://example.com/already.mp4',
        });
        expect(mockVideoRepo.save).not.toHaveBeenCalled();
      } finally {
        Object.defineProperty(config.encoder, 'enabled', {
          value: enabled,
          configurable: true,
        });
      }
    });

    it('should fail when video queue record not found', async () => {
      // Arrange
      uploadVideoQueueRepository.findOne.mockResolvedValue(null);

      // Act
      const result = await service.uploadVideoSuccess(
        mockSession.userid,
        uploadVideoSuccessDto,
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.message).toBe('数据丢失');
      expect(uploadVideoQueueRepository.update).not.toHaveBeenCalled();
      expect(encoderService.scheduleEncodeAfterUpload).not.toHaveBeenCalled();
    });

    it('should fail when video status is not PRE_UPLOADING', async () => {
      // Arrange
      const mockVideoQueue = {
        videoPoolId: 'test-pool-id',
        userid: 'test-user-id',
        status: UploadVideoQueueStatus.WAITING,
      };
      uploadVideoQueueRepository.findOne.mockResolvedValue(
        mockVideoQueue as any,
      );

      // Act
      const result = await service.uploadVideoSuccess(
        mockSession.userid,
        uploadVideoSuccessDto,
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.message).toBe('数据状态错误');
      expect(uploadVideoQueueRepository.update).not.toHaveBeenCalled();
      expect(encoderService.scheduleEncodeAfterUpload).not.toHaveBeenCalled();
    });
  });

  describe('uploadVideoFail', () => {
    const uploadVideoFailDto: UploadVideoFailDto = {
      videoPoolId: 'test-pool-id',
    };

    it('should update video status to fail when upload fails', async () => {
      // Arrange
      uploadVideoQueueRepository.update.mockResolvedValue({
        affected: 1,
      } as any);

      // Act
      const result = await service.uploadVideoFail(
        mockSession.userid,
        uploadVideoFailDto,
      );

      // Assert
      expect(result.success).toBe(true);
      expect(uploadVideoQueueRepository.update).toHaveBeenCalledWith(
        {
          userid: mockSession.userid,
          videoPoolId: 'test-pool-id',
          status: 'preuploading',
        },
        { status: UploadVideoQueueStatus.ERROR },
      );
    });
  });

  describe('uploadHeartBeat', () => {
    const uploadHeartBeatDto: UploadHeartBeatDto = {
      videos: [{ videoPoolId: 'pool-1' }, { videoPoolId: 'pool-2' }],
    };

    it('should add heartbeat to Redis successfully', async () => {
      // Arrange
      redis.zadd.mockResolvedValue('2');
      jest.spyOn(service, 'addHeartbeatToRedis').mockResolvedValue(2);

      // Act
      const result = await service.uploadHeartBeat(
        mockSession.userid,
        uploadHeartBeatDto,
      );

      // Assert
      expect(result.success).toBe(true);
      expect(service.addHeartbeatToRedis).toHaveBeenCalledWith(
        mockSession.userid,
        ['pool-1', 'pool-2'],
      );
    });
  });

  describe('addHeartbeatToRedis', () => {
    it('should add heartbeat entries to Redis sorted set', async () => {
      // Arrange
      const userId = 'test-user-id';
      const list = ['pool-1', 'pool-2'];
      redis.zadd.mockResolvedValue('2');

      // Act
      const result = await service.addHeartbeatToRedis(userId, list);

      // Assert
      expect(redis.zadd).toHaveBeenCalledWith(
        UPLOADING_VIDEO_LIST,
        1234567890,
        JSON.stringify({ userId, videoPoolId: 'pool-1' }),
        1234567890,
        JSON.stringify({ userId, videoPoolId: 'pool-2' }),
      );
      expect(result).toBe('2');
    });

    it('should not call zadd when the list is empty', async () => {
      const userId = 'test-user-id';
      const list: string[] = [];

      const result = await service.addHeartbeatToRedis(userId, list);

      expect(redis.zadd).not.toHaveBeenCalled();
      const keyOnlyCalls = redis.zadd.mock.calls.filter(
        (args) => args.length < 3,
      );
      expect(keyOnlyCalls).toEqual([]);
      expect(result).toBe(0);
    });
  });

  describe('getVideoInfo', () => {
    const vid = 'test-pool-id_1';
    const userid = 'test-user-id';
    const videoPoolId = 'test-pool-id';

    it('should return not found if video pool is not found', async () => {
      // Arrange
      jest.spyOn(service, 'getVideoPoolByPoolId').mockResolvedValue(null);

      // Act
      const result = await service.getVideoInfo(vid, userid);

      // Assert
      expect(result.success).toBe(false);
      expect(result.statusCode).toBe(404);
      expect(result.message).toBe('视频不存在');
      // getVideoInfo 当前直接用 vid 调用 getVideoPoolByPoolId
      expect(service.getVideoPoolByPoolId).toHaveBeenCalledWith(vid);
    });

    it('should return video info if video is found', async () => {
      // Arrange
      const mockVideoPool = {
        ext: JSON.stringify({
          baselikes: 10,
          showLikesEnabled: true,
          baseviewers: 100,
          domainSwitch: 1,
          showViewersEnabled: false,
        }),
      };
      const mockUserDailyStats = 50;
      const settingRepo = (service as any).videoSettingRepository;
      settingRepo.findOne.mockResolvedValueOnce({ pdf_material_id: 'pdf1' });
      jest
        .spyOn(service, 'getVideoPoolByPoolId')
        .mockResolvedValue(mockVideoPool as any);
      jest
        .spyOn(service, 'getUserDailyStats')
        .mockResolvedValue(mockUserDailyStats);
      const parseJsonSpy = jest.spyOn(utils, 'parseJson');

      // Act
      const result = await service.getVideoInfo(vid, userid);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual(
        expect.objectContaining({
          pdf_material_id: 'pdf1',
          ext: {
            baselikes: 10,
            showLikesEnabled: true,
            baseviewers: 100,
            showViewersEnabled: false,
            domainSwitch: 1,
            times: 50,
          },
        }),
      );
      expect(parseJsonSpy).toHaveBeenCalledWith(mockVideoPool.ext);
      expect(service.getUserDailyStats).toHaveBeenCalledWith(vid, userid);
    });

    it('should handle null ext and default values', async () => {
      // Arrange
      const mockVideoPool = { ext: null };
      const settingRepo = (service as any).videoSettingRepository;
      settingRepo.findOne.mockResolvedValueOnce(null);
      jest
        .spyOn(service, 'getVideoPoolByPoolId')
        .mockResolvedValue(mockVideoPool as any);
      jest.spyOn(service, 'getUserDailyStats').mockResolvedValue(0);

      // Act
      const result = await service.getVideoInfo(vid, userid);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toEqual(
        expect.objectContaining({
          pdf_material_id: undefined,
          ext: {
            baselikes: 0,
            baseviewers: 0,
            domainSwitch: 1,
            times: 0,
          },
        }),
      );
      // Note: showLikesEnabled and showViewersEnabled will be undefined
    });
  });

  describe('getWatchPageWatermark', () => {
    it('returns null when userid is empty', async () => {
      const result = await service.getWatchPageWatermark('');
      expect(result).toBeNull();
    });

    it('resolves enabled watermark from playProfile.ext', async () => {
      const repo = (service as any).playProfileRepository;
      repo.findOne.mockResolvedValueOnce({
        ext: JSON.stringify({
          watermark_show: '1',
          watermarkurl1:
            'https://static.kingswayvideo.com/u1/watermark/a.png',
          watermarklocation: '2',
        }),
      });

      const result = await service.getWatchPageWatermark('user-1');

      expect(result).toEqual({
        url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
        location: '2',
      });
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { userid: 'user-1' },
        select: ['ext'],
      });
    });
  });

  describe('getWatchPagePdf', () => {
    it('returns empty pdf when setting has no material', async () => {
      const settingRepo = (service as any).videoSettingRepository;
      settingRepo.findOne.mockResolvedValueOnce({ pdf_material_id: null });

      const result = await service.getWatchPagePdf('user-1', 'video-1');

      expect(result).toEqual({
        pdfMaterialId: '',
        pdfUrl: '',
        pdfTitle: '',
      });
    });

    it('resolves related pdf url and title', async () => {
      const settingRepo = (service as any).videoSettingRepository;
      settingRepo.findOne.mockResolvedValueOnce({ pdf_material_id: 'pdf-1' });
      (service as any).materialService.getPdfMaterialMapByIds = jest
        .fn()
        .mockResolvedValue(
          new Map([
            [
              'pdf-1',
              {
                fileUrl: 'https://cdn.example/doc.pdf',
                title: '手册',
                originalFilename: 'doc.pdf',
              },
            ],
          ]),
        );

      const result = await service.getWatchPagePdf('user-1', 'video-1');

      expect(result).toEqual({
        pdfMaterialId: 'pdf-1',
        pdfUrl: 'https://cdn.example/doc.pdf',
        pdfTitle: '手册',
      });
      expect(
        (service as any).materialService.getPdfMaterialMapByIds,
      ).toHaveBeenCalledWith('user-1', ['pdf-1']);
    });
  });

  describe('getVPoolIdFromVid', () => {
    it('should extract video pool id from vid', () => {
      expect(service.getVPoolIdFromVid('poolid_123_456')).toBe('poolid');
    });
    it('should return original vid if no underscore', () => {
      expect(service.getVPoolIdFromVid('poolid')).toBe('poolid');
    });
  });

  describe('getVideoPoolByPoolId', () => {
    it('should call VideoPoolEntityFactory and findOne', async () => {
      const videoPoolId = 'test-pool-id';
      const mockVideoPool = { video_pool_id: videoPoolId };
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);

      const result = await service.getVideoPoolByPoolId(videoPoolId);

      expect(VideoPoolEntityFactory.getRepository).toHaveBeenCalledWith(
        videoPoolId,
      );
      expect(mockVideoRepo.findOne).toHaveBeenCalledWith({
        where: { video_pool_id: videoPoolId },
      });
      expect(result).toEqual(mockVideoPool);
    });
  });

  describe('getUserDailyStats', () => {
    it('should query for user daily stats and return total views', async () => {
      const vid = 'test-vid';
      const userid = 'test-user-id';
      const mockRawResult = { totalViews: '123' };
      (
        mockVideoMonthlyRepo.createQueryBuilder().getRawOne as jest.Mock
      ).mockResolvedValue(mockRawResult);

      const result = await service.getUserDailyStats(vid, userid);

      expect(VideoMonthlyEntityFactory.getRepository).toHaveBeenCalledWith(
        userid,
      );
      const qb = mockVideoMonthlyRepo.createQueryBuilder();
      expect(qb.select).toHaveBeenCalledWith(
        'SUM(vm.pcVideoView + vm.mobileVideoView)',
        'totalViews',
      );
      expect(qb.where).toHaveBeenCalledWith('vm.videoId = :vid', { vid });
      expect(result).toBe(123);
    });

    it('should return 0 if no stats are found', async () => {
      const vid = 'test-vid';
      const userid = 'test-user-id';
      (
        mockVideoMonthlyRepo.createQueryBuilder().getRawOne as jest.Mock
      ).mockResolvedValue(null);

      const result = await service.getUserDailyStats(vid, userid);

      expect(result).toBe(0);
    });
  });

  describe('updateWechatPageInfo', () => {
    let mockCacheManagerService: jest.Mocked<any>;
    let mockAliOssService: jest.Mocked<any>;

    beforeEach(() => {
      // Create mock services directly
      mockCacheManagerService = {
        cleanVideoCache: jest.fn(),
        cleanFirstImageCache: jest.fn(),
      } as any;
      mockAliOssService = {
        delete: jest.fn(),
        deleteList: jest.fn(),
      } as any;

      mockVideoRepo = {
        findOne: jest.fn(),
        update: jest.fn(),
      } as any;
      (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(
        mockVideoRepo,
      );

      // Assign the mocked services to the service instance
      (service as any).cacheManagerService = mockCacheManagerService;
      (service as any).aliOssService = mockAliOssService;
    });

    const mockUpdateWechatPageInfoDto = {
      vid: 'test-pool-id_1',
      title: 'Updated Video Title',
      videoCoverImg: 'https://example.com/new-cover.jpg',
      intro: 'Updated video introduction',
      showViewersEnabled: 'Y',
      baseViewers: 150,
      showLikesEnabled: 'N',
      baseLikes: 25,
      logoImage: 'https://example.com/new-logo.png',
    };

    const mockVideoPool = {
      video_pool_id: 'test-pool-id',
      ext: JSON.stringify({
        title: 'Old Title',
        intro: 'Old intro',
        coverimage: 'https://example.com/old-cover.jpg',
        logoimage: 'https://example.com/old-logo.png',
        baselikes: 10,
        showLikesEnabled: 'Y',
        baseviewers: 100,
        showViewersEnabled: 'N',
      }),
    };

    it('should update wechat page info successfully', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      // Act
      await service.updateWechatPageInfo(userid, mockUpdateWechatPageInfoDto);

      // Assert
      expect(service.getVPoolIdFromVid).toHaveBeenCalledWith(
        mockUpdateWechatPageInfoDto.vid,
      );
      expect(VideoPoolEntityFactory.getRepository).toHaveBeenCalledWith(userid);
      expect(mockVideoRepo.findOne).toHaveBeenCalledWith({
        select: {
          video_pool_id: true,
          ext: true,
        },
        where: { video_pool_id: vPoolId },
      });

      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.stringContaining('"title":"Updated Video Title"'),
          describ: 'Updated video introduction',
          lmodify: expect.any(String),
        },
      );

      expect(mockCacheManagerService.cleanVideoCache).toHaveBeenCalledWith(
        vPoolId,
      );
      expect(mockCacheManagerService.cleanFirstImageCache).toHaveBeenCalledWith(
        vPoolId,
      );
    });

    it('should sanitize emoji in title before saving ext json', async () => {
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      await service.updateWechatPageInfo(userid, {
        ...mockUpdateWechatPageInfoDto,
        title: '🔒【第十三节】关系与逻辑.mp4',
      });

      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.stringContaining('"title":"【第十三节】关系与逻辑.mp4"'),
          describ: 'Updated video introduction',
          lmodify: expect.any(String),
        },
      );
    });

    it('should throw NotFoundException when video pool not found', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.updateWechatPageInfo(userid, mockUpdateWechatPageInfoDto),
      ).rejects.toThrow(
        `Video with vid ${mockUpdateWechatPageInfoDto.vid} not found`,
      );

      expect(mockVideoRepo.update).not.toHaveBeenCalled();
      expect(mockCacheManagerService.cleanVideoCache).not.toHaveBeenCalled();
    });

    it('should handle update failure and throw NotFoundException', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 0 } as any);

      // Act & Assert
      await expect(
        service.updateWechatPageInfo(userid, mockUpdateWechatPageInfoDto),
      ).rejects.toThrow('保存信息出错了');

      expect(mockCacheManagerService.cleanVideoCache).not.toHaveBeenCalled();
      expect(
        mockCacheManagerService.cleanFirstImageCache,
      ).not.toHaveBeenCalled();
    });

    it('should handle database update error', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(
        service.updateWechatPageInfo(userid, mockUpdateWechatPageInfoDto),
      ).rejects.toThrow('Database error');
    });

    it('should update only provided fields', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';
      const partialDto = {
        vid: 'test-pool-id_1',
        title: 'Only Title Updated',
      };

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      // Act
      await service.updateWechatPageInfo(userid, partialDto);

      // Assert
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.stringContaining('"title":"Only Title Updated"'),
          lmodify: expect.any(String),
        },
      );
    });

    it('should handle video cover image update with _s suffix', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';
      const dtoWithCover = {
        ...mockUpdateWechatPageInfoDto,
        videoCoverImg: 'https://example.com/cover_s.jpg',
      };

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      // Act
      await service.updateWechatPageInfo(userid, dtoWithCover);

      // Assert
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.stringContaining(
            '"first_image":"https://example.com/cover_s.jpg"',
          ),
          describ: 'Updated video introduction',
          lmodify: expect.any(String),
        },
      );
    });

    it('should not update first_image when no videoCoverImg provided', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';
      const dtoWithoutCover = {
        vid: 'test-pool-id_1',
        title: 'Title Only',
      };

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(mockVideoPool as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      // Act
      await service.updateWechatPageInfo(userid, dtoWithoutCover);

      // Assert
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.not.stringContaining('"first_image"'),
          lmodify: expect.any(String),
        },
      );
    });

    it('should handle null ext in video pool', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';
      const videoPoolWithNullExt = {
        video_pool_id: 'test-pool-id',
        ext: null,
      };

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(videoPoolWithNullExt as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      // Act
      await service.updateWechatPageInfo(userid, mockUpdateWechatPageInfoDto);

      // Assert
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.stringContaining('"title":"Updated Video Title"'),
          describ: 'Updated video introduction',
          lmodify: expect.any(String),
        },
      );
    });

    it('should handle invalid JSON in ext field', async () => {
      // Arrange
      const userid = 'test-user-id';
      const vPoolId = 'test-pool-id';
      const videoPoolWithInvalidExt = {
        video_pool_id: 'test-pool-id',
        ext: 'invalid json',
      };

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(vPoolId);
      mockVideoRepo.findOne.mockResolvedValue(videoPoolWithInvalidExt as any);
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      // Act
      await service.updateWechatPageInfo(userid, mockUpdateWechatPageInfoDto);

      // Assert
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: vPoolId },
        {
          ext: expect.stringContaining('"title":"Updated Video Title"'),
          describ: 'Updated video introduction',
          lmodify: expect.any(String),
        },
      );
    });
  });

  /**
   * PQYO-23574 D18-5 / 评审 I2 —— 视频自带 PDF 配置变更必须失效观看端缓存。
   *
   * 契约：`docs/execution-plan.md` §4.3.4 写路径清单第 6 条 + §10 D18-5 + `CONTEXT.md` D18 第 6 条。
   * 触发条件：**每次保存都清** —— `upsert({ pdf_material_id: dto.pdfMaterialId || null })` 是无条件写，
   * 字段缺省同样会把 DB 清成 null，故失效必须与写入对齐（含带 id＝配、空串＝清、缺省＝隐式清空）。
   * 完全不涉及该字段时不触发。
   *
   * 观测方式：mock 共享缓存模块 `../video-column/watch-learning-material-cache`，断言
   * `resolveColumnsUsingVideoPoolId(videoPoolId, ...)` 被以本视频的 vPoolId 调用，且解析结果
   * 交给 `clearWatchLearningMaterialCacheForColumns`。理由：本文件测的是 VideoService 的编排；
   * 「video_pool_id → 专栏」的查询语义已由 `watch-learning-material-cache.spec.ts` 用真模块 +
   * 假 DataSource + mock redis 覆盖（那里断言 rid/columnId 与降级行为）。
   */
  describe('save-video-config 失效观看端学习资料缓存 (D18-5 / I2)', () => {
    const watchCacheModule = jest.requireMock(
      '../video-column/watch-learning-material-cache',
    ) as {
      resolveColumnsUsingVideoPoolId: jest.Mock;
      clearWatchLearningMaterialCacheForColumns: jest.Mock;
    };

    const VIDEO_POOL_ID = 'pool-i2';
    const OWNING_COLUMN = { rid: 'rid-i2', columnId: 321 };

    let videoPoolRepo: jest.Mocked<any>;

    const save = (dto: Record<string, unknown>) =>
      service.updateWechatPageInfo('test-user-id', {
        vid: `${VIDEO_POOL_ID}_1`,
        title: 'Title',
        ...dto,
      } as any);

    beforeEach(() => {
      jest.clearAllMocks();

      jest.spyOn(service, 'getVPoolIdFromVid').mockReturnValue(VIDEO_POOL_ID);

      videoPoolRepo = { findOne: jest.fn(), update: jest.fn() } as any;
      videoPoolRepo.findOne.mockResolvedValue({
        video_pool_id: VIDEO_POOL_ID,
        ext: JSON.stringify({ title: 'Old Title' }),
      });
      videoPoolRepo.update.mockResolvedValue({ affected: 1 });
      (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(
        videoPoolRepo,
      );

      // 实现从已注入的 videoSettingRepository 取 DataSource（`manager.connection`）。
      // 本用例 mock 了缓存模块，这里只需让该属性存在（并可作为参数透传），避免实现解引用时报错。
      const videoSettingRepository: any = (service as any)
        .videoSettingRepository;
      videoSettingRepository.manager = {
        connection: { getRepository: jest.fn() },
      };

      watchCacheModule.resolveColumnsUsingVideoPoolId.mockResolvedValue([
        OWNING_COLUMN,
      ]);
      watchCacheModule.clearWatchLearningMaterialCacheForColumns.mockResolvedValue(
        undefined,
      );
    });

    it('带 pdfMaterialId 保存 → 按本视频 vPoolId 反查所属专栏并清其缓存', async () => {
      await save({ pdfMaterialId: 'material-i2' });

      expect(
        watchCacheModule.resolveColumnsUsingVideoPoolId,
      ).toHaveBeenCalledTimes(1);
      expect(
        watchCacheModule.resolveColumnsUsingVideoPoolId.mock.calls[0][0],
      ).toBe(VIDEO_POOL_ID);
      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).toHaveBeenCalledTimes(1);
      const [clearedColumns] =
        watchCacheModule.clearWatchLearningMaterialCacheForColumns.mock
          .calls[0];
      expect(clearedColumns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            rid: OWNING_COLUMN.rid,
            columnId: OWNING_COLUMN.columnId,
          }),
        ]),
      );
    });

    it('pdfMaterialId 为空串（清空视频自带 PDF）→ 同样要清缓存（D18-5 的「清」）', async () => {
      await save({ pdfMaterialId: '' });

      expect(
        watchCacheModule.resolveColumnsUsingVideoPoolId.mock.calls[0][0],
      ).toBe(VIDEO_POOL_ID);
      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).toHaveBeenCalledTimes(1);
    });

    it('不涉及 pdfMaterialId（字段缺省）→ 仍然要清缓存（upsert 会把 DB 写成 null，失效与写入对齐）', async () => {
      await save({});

      expect(
        watchCacheModule.resolveColumnsUsingVideoPoolId,
      ).toHaveBeenCalledTimes(1);
      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).toHaveBeenCalledTimes(1);
    });
  });

  describe('generateBarcode', () => {
    it('should generate a QR code buffer successfully', async () => {
      // Arrange
      const url = 'https://example.com';
      const mockBuffer = Buffer.from('test-qr-code');
      (QRCode.toBuffer as jest.Mock).mockResolvedValue(mockBuffer);

      // Act
      const result = await service.generateBarcode(url);

      // Assert
      expect(result).toBe(mockBuffer);
      expect(QRCode.toBuffer).toHaveBeenCalledWith(url, { width: 250 });
    });

    it('should return an error message if QR code generation fails', async () => {
      // Arrange
      const url = 'https://example.com';
      (QRCode.toBuffer as jest.Mock).mockRejectedValue(new Error('test error'));

      // Act
      const result = await service.generateBarcode(url);

      // Assert
      expect(result).toBe('Failed to generate QR code');
      expect(QRCode.toBuffer).toHaveBeenCalledWith(url, { width: 250 });
    });
  });

  describe('videoCoverUpload watermark', () => {
    it('should upload png watermark to COS static bucket', async () => {
      const uploadPublicImage = jest
        .fn()
        .mockResolvedValue(
          'https://static.kingswayvideo.com/u1/watermark/water_u1123_1.png',
        );
      (service as any).cosService = { uploadPublicImage };

      const result = await service.videoCoverUpload({
        userid: 'u1',
        dto: { format: 'png', imgType: 'watermark' },
        file: {
          buffer: Buffer.from('png'),
          mimetype: 'image/png',
        } as Express.Multer.File,
      });

      expect(result).toEqual(
        portResult.success('上传成功', {
          url: 'https://static.kingswayvideo.com/u1/watermark/water_u1123_1.png',
          name: expect.stringMatching(/^u1\/watermark\/water_u1\d+_1\.png$/),
        }),
      );
      expect(uploadPublicImage).toHaveBeenCalledWith(
        expect.stringMatching(/^u1\/watermark\/water_u1\d+_1\.png$/),
        expect.any(Buffer),
        'image/png',
      );
    });

    it('should reject non-png watermark', async () => {
      const result = await service.videoCoverUpload({
        userid: 'u1',
        dto: { format: 'jpg', imgType: 'watermark' },
        file: {
          buffer: Buffer.from('jpg'),
          mimetype: 'image/jpeg',
        } as Express.Multer.File,
      });
      expect(result).toEqual(portResult.fail('水印图片格式必须为png'));
    });
  });

  describe('isQrPreviewClosed', () => {
    it('returns true when play_profile.ext.closeview is 1', async () => {
      const repo = (service as any).playProfileRepository;
      repo.findOne.mockResolvedValue({
        ext: JSON.stringify({ closeview: '1' }),
      });

      await expect(service.isQrPreviewClosed('user-1')).resolves.toBe(true);
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { userid: 'user-1' },
      });
    });

    it('returns false when userid is empty or switch is off', async () => {
      await expect(service.isQrPreviewClosed('')).resolves.toBe(false);

      const repo = (service as any).playProfileRepository;
      repo.findOne.mockResolvedValue({
        ext: JSON.stringify({ closeview: '0' }),
      });
      await expect(service.isQrPreviewClosed('user-1')).resolves.toBe(false);
    });
  });

  describe('saveHostSetting', () => {
    it('saves when ccuserjoinitem quota is missing', async () => {
      const hostRepo = (service as any).hostSettingRepository;
      const itemRepo = (service as any).ccuserjoinitemRepository;
      itemRepo.findOne.mockResolvedValue(null);
      hostRepo.findOne.mockResolvedValue(null);
      hostRepo.save.mockResolvedValue({});

      const result = await service.saveHostSetting('user-1', {
        settingType: 1,
        disableHost: 'example.com,',
        enableHost: '',
      });

      expect(result.statusCode).toBe(200);
      expect(hostRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userid: 'user-1',
          settingType: 1,
          disableHost: 'example.com,',
        }),
      );
    });

    it('rejects when domain count exceeds quota', async () => {
      const itemRepo = (service as any).ccuserjoinitemRepository;
      itemRepo.findOne.mockResolvedValue({ munber: 1 });

      const result = await service.saveHostSetting('user-1', {
        settingType: 1,
        disableHost: 'a.com,b.com',
        enableHost: '',
      });

      expect(result).toEqual(portResult.fail('域名数量超出限制'));
    });
  });

  describe('_getVideoList', () => {
    function mockListQueryBuilder() {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      mockVideoRepo.createQueryBuilder = jest.fn().mockReturnValue(qb);
      return qb;
    }

    it('should match title or video_pool_id for default title search', async () => {
      const qb = mockListQueryBuilder();
      await service._getVideoList('user1', {
        page: 1,
        size: 10,
        keyword: 'd68b89a04dc879fe886390_d',
        searchType: 'title',
      } as any);

      expect(qb.andWhere).toHaveBeenCalledWith(
        '(video.title LIKE :keyword OR video.video_pool_id LIKE :keyword)',
        { keyword: '%d68b89a04dc879fe886390%' },
      );
    });

    it('should skip cataid when keyword looks like a vid', async () => {
      const qb = mockListQueryBuilder();
      await service._getVideoList('user1', {
        page: 1,
        size: 10,
        keyword: 'd68b89a04dc879fe886390',
        searchType: 'title',
        cataid: '99',
      } as any);

      const cataCalls = qb.andWhere.mock.calls.filter((call: unknown[]) =>
        String(call[0]).includes('cata'),
      );
      expect(cataCalls).toHaveLength(0);
    });

    it('should keep cataid filter for ordinary title keywords', async () => {
      const qb = mockListQueryBuilder();
      await service._getVideoList('user1', {
        page: 1,
        size: 10,
        keyword: 'WeChat clip',
        searchType: 'title',
        cataid: '99',
      } as any);

      expect(qb.andWhere).toHaveBeenCalledWith('video.cataid = :cataid', {
        cataid: '99',
      });
    });
  });

  describe('saveVideoBase - 标题', () => {
    it('cleans the current video cache after saving a title', async () => {
      mockVideoRepo.findOne.mockResolvedValue({
        video_pool_id: 'v1234567890',
        ext: '{}',
      });
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);
      const cleanCache = (service as any).cacheManagerService.cleanVideoCache;

      const result = await service.saveVideoBase('test-user-id', {
        videoPoolId: 'v1234567890_a',
        title: '新标题',
      });

      expect(result.success).toBe(true);
      expect(cleanCache).toHaveBeenCalledWith('v1234567890');
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: 'v1234567890_a' },
        expect.objectContaining({ title: '新标题' }),
      );
      await new Promise((resolve) => setImmediate(resolve));
    });
  });

  describe('saveVideoBase - 防录屏(跑马灯/水印)', () => {
    it('should save marquee ext and enable playauth when anti-record enabled', async () => {
      mockVideoRepo.findOne.mockResolvedValue({
        video_pool_id: 'v1234567890',
        ext: JSON.stringify({ password: '' }),
      });
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);
      const ppRepo = (service as any).playProfileRepository;
      ppRepo.findOne.mockResolvedValue(null);
      ppRepo.save.mockResolvedValue({} as any);

      const result = await service.saveVideoBase('test-user-id', {
        videoPoolId: 'v1234567890_a',
        ext: {
          marqueeEnabled: 'Y',
          marqueeType: 'fixed',
          marquee: '我的课程',
          marqueeShowMode: 'roll',
          marqueeSpeed: '270',
        },
      });

      expect(result.success).toBe(true);
      const updateArg = mockVideoRepo.update.mock.calls[0][1] as {
        ext?: string;
      };
      const savedExt = JSON.parse(updateArg.ext as string);
      expect(savedExt.marqueeEnabled).toBe('Y');
      expect(savedExt.marquee).toBe('我的课程');
      // 开启防录屏自动 playauth=Y
      expect(savedExt.playauth).toBe('Y');
    });

    it('should write default validUrl to play_profile when enabling anti-record', async () => {
      mockVideoRepo.findOne.mockResolvedValue({
        video_pool_id: 'v1234567890',
        ext: '{}',
      });
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);
      const ppRepo = (service as any).playProfileRepository;
      ppRepo.findOne.mockResolvedValue({
        userid: 'test-user-id',
        ext: JSON.stringify({}),
      });
      ppRepo.update.mockResolvedValue({} as any);

      await service.saveVideoBase('test-user-id', {
        videoPoolId: 'v1234567890_a',
        ext: { watermarkEnabled: 'Y', watermarkContent: '水印' },
      });

      const updateArg = (service as any).playProfileRepository.update.mock.calls[0][1] as {
        ext?: string;
      };
      const savedProfileExt = JSON.parse(updateArg.ext as string);
      expect(savedProfileExt.validUrl).toContain('/video/marquee/validate');
    });

    it('should NOT reset playauth when closing anti-record', async () => {
      mockVideoRepo.findOne.mockResolvedValue({
        video_pool_id: 'v1234567890',
        ext: JSON.stringify({ playauth: 'Y', password: '123' }),
      });
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      const result = await service.saveVideoBase('test-user-id', {
        videoPoolId: 'v1234567890_a',
        ext: { marqueeEnabled: 'N' },
      });

      expect(result.success).toBe(true);
      const updateArg = mockVideoRepo.update.mock.calls[0][1] as {
        ext?: string;
      };
      const savedExt = JSON.parse(updateArg.ext as string);
      // 关闭防录屏不重置 playauth（可能因观看密码开启）
      expect(savedExt.playauth).toBe('Y');
      expect(savedExt.marqueeEnabled).toBe('N');
    });

    it('should still save ext-only request (password) that was previously short-circuited', async () => {
      mockVideoRepo.findOne.mockResolvedValue({
        video_pool_id: 'v1234567890',
        ext: '{}',
      });
      mockVideoRepo.update.mockResolvedValue({ affected: 1 } as any);

      const result = await service.saveVideoBase('test-user-id', {
        videoPoolId: 'v1234567890_a',
        ext: { password: 'abc' },
      });

      expect(result.success).toBe(true);
      expect(mockVideoRepo.update).toHaveBeenCalled();
      const updateArg = mockVideoRepo.update.mock.calls[0][1] as {
        ext?: string;
      };
      const savedExt = JSON.parse(updateArg.ext as string);
      expect(savedExt.password).toBe('abc');
      expect(savedExt.playauth).toBe('Y');
    });
  });

  describe('getVideosBasicInfo - 防录屏配置透出', () => {
    it('should include marquee/watermark fields from ext', async () => {
      mockVideoRepo.find.mockResolvedValue([
        {
          video_pool_id: 'v1234567890',
          title: 't',
          describ: 'd',
          ext: JSON.stringify({
            first_image: '',
            marqueeEnabled: 'Y',
            marquee: '固定',
            marqueeFontColor: '#ff0000',
            watermarkEnabled: 'N',
          }),
          times: 0,
          status: 1,
        },
      ]);
      (service as any).getVideosPlayCounts = jest
        .fn()
        .mockResolvedValue({ v1234567890: 1 });

      const result = await service.getVideosBasicInfo('test-user-id', [
        'v1234567890_a',
      ]);

      expect(result[0].marquee).toBeDefined();
      expect(result[0].marquee?.marqueeEnabled).toBe('Y');
      expect(result[0].marquee?.marquee).toBe('固定');
      expect(result[0].marquee?.marqueeFontColor).toBe('#ff0000');
    });
  });

  describe('getVideoList child video scope', () => {
    const query = { page: 1, size: 20 };

    function mockListQueryBuilder() {
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(qb),
      });
      return qb;
    }

    it('filters by field1 when child is restricted to own videos', async () => {
      const qb = mockListQueryBuilder();
      (service as any).ccUserChildrenRepository.findOne.mockResolvedValue({
        childuserid: 'child1',
        viewAllVideosEnabled: 'N',
      });

      await service.getVideoList('user1', query as any, 'child1');

      expect(qb.andWhere).toHaveBeenCalledWith('video.field1 = :childUserid', {
        childUserid: 'child1',
      });
    });

    it('does not filter by field1 when child can view all videos', async () => {
      const qb = mockListQueryBuilder();
      (service as any).ccUserChildrenRepository.findOne.mockResolvedValue({
        childuserid: 'child1',
        viewAllVideosEnabled: 'Y',
      });

      await service.getVideoList('user1', query as any, 'child1');

      expect(qb.andWhere).not.toHaveBeenCalledWith(
        'video.field1 = :childUserid',
        { childUserid: 'child1' },
      );
    });

    it('does not filter by field1 for parent account', async () => {
      const qb = mockListQueryBuilder();

      await service.getVideoList('user1', query as any);

      expect(
        (service as any).ccUserChildrenRepository.findOne,
      ).not.toHaveBeenCalled();
      expect(qb.andWhere).not.toHaveBeenCalledWith(
        'video.field1 = :childUserid',
        expect.anything(),
      );
    });
  });
});
