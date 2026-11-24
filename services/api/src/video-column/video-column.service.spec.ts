import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Redis } from 'ioredis';
import { HttpException } from '@nestjs/common';
import { VideoColumnService } from './video-column.service';
import { VideoColumn, VideoColumnToViewer, VideoColumnViewerStat } from './entities/video-column.entity';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import { Classify } from '../video/entity/video_setting.entity';
import { ClassifyService } from '../video/classify.service';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { ViewerService } from '../viewer/viewer.service';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { CdnService } from '../cdn/cdn.service';
import { CcUser } from '../user/entity/cc-user.entity';
import { PCSApiClient } from '../resource-check/pcs-api-client.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { WhitelistService } from './whitelist.service';
import { ColumnAntiRecordContextService } from '../video/column-anti-record-context.service';
import { AccessType, ShelfStatus } from './dto/create-video-column.dto';
import { AccessPermissionType } from './enums/access-permission-type.enum';
import { ViewerFormRecord } from './entities/column-form-template.entity';
import { HttpStatus } from '@nestjs/common';

// Mock initRedis before importing RedisManager
jest.mock('../common/initRedis', () => {
  // Create mock Redis instance inside the mock factory
  const mockRedis = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    disconnect: jest.fn(),
    status: 'ready' as const,
    pipeline: jest.fn().mockReturnValue({
      incr: jest.fn().mockReturnThis(),
      sadd: jest.fn().mockReturnThis(),
      exec: jest.fn(),
    }),
  } as unknown as jest.Mocked<Redis>;

  return {
    __esModule: true,
    RedisManager: {
      getInstance: jest.fn().mockReturnValue({
        init: jest.fn().mockReturnValue(mockRedis),
        getClient: jest.fn().mockReturnValue(mockRedis),
        reset: jest.fn(),
        updateConfig: jest.fn(),
      }),
    },
    default: jest.fn().mockResolvedValue(mockRedis),
  };
});

// D18 第 5 条：删专栏（remove / batchRemove）成功后要失效该 rid 的观看端学习资料缓存。
// 观测方式：mock 共享缓存模块，断言 `clearWatchLearningMaterialCacheForColumns` 被调用及参数
// （rid/columnId，批量一次传入）。理由：本文件的被测对象是 VideoColumnService 的编排，
// 「素材→专栏两路解析 + 精确 key」属于共享模块，已由
// `watch-learning-material-cache.spec.ts` 用真模块 + 假 DataSource + redis 单独覆盖；
// 这里若再用假 DataSource 还得给整个 TestingModule 补 vid 枚举 mock，且会与 delFindOneCache
// 的 redis.del 混在一起，反而弱化「明确对该 rid 清缓存」这一契约。
jest.mock('./watch-learning-material-cache', () => {
  const actual = jest.requireActual('./watch-learning-material-cache');
  return {
    ...actual,
    clearWatchLearningMaterialCacheForColumns: jest.fn().mockResolvedValue(undefined),
  };
});

import { RedisManager } from '../common/initRedis';

jest.mock('os', () => ({
  ...(jest.requireActual('os') as object),
  networkInterfaces: jest.fn(() => ({
    eth0: [{ address: '127.0.0.1' }],
    lo: [{ address: '127.0.0.1' }],
  })),
}));

describe('VideoColumnService', () => {
  let service: VideoColumnService;
  let module: TestingModule;
  let videoColumnRepository: jest.Mocked<Repository<VideoColumn>>;
  let videoColumnToViewerRepository: jest.Mocked<Repository<VideoColumnToViewer>>;
  let videoColumnAccessPermissionRepository: jest.Mocked<Repository<VideoColumnAccessPermission>>;
  let viewerFormRecordRepository: jest.Mocked<Repository<ViewerFormRecord>>;
  let classifyService: jest.Mocked<any>;
  let packageEntitlementService: jest.Mocked<PackageEntitlementService>;

  beforeEach(async () => {
    // Reset Redis mock
    const mockRedis = RedisManager.getInstance().getClient() as jest.Mocked<Redis>;
    (mockRedis.get as jest.Mock).mockResolvedValue(null);
    (mockRedis.setex as jest.Mock).mockResolvedValue('OK');

    // Create mock DataSource with transaction
    const mockDataSource = {
      transaction: jest.fn().mockImplementation(async (callback) => {
        const mockManager = {
          create: jest.fn(),
          save: jest.fn(),
          findOne: jest.fn(),
          find: jest.fn(),
          createQueryBuilder: jest.fn().mockReturnValue({
            insert: jest.fn().mockReturnThis(),
            into: jest.fn().mockReturnThis(),
            values: jest.fn().mockReturnThis(),
            execute: jest.fn(),
          }),
        };
        return callback(mockManager);
      }),
      manager: {
        find: jest.fn(),
        findOne: jest.fn(),
      },
    } as unknown as DataSource;

    module = await Test.createTestingModule({
      providers: [
        {
          provide: ColumnAntiRecordContextService,
          useValue: {
            getEnabledColumnConfig: jest.fn().mockResolvedValue(null),
          },
        },
        VideoColumnService,
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: {
            findOne: jest.fn(),
            findAndCount: jest.fn(),
            find: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            remove: jest.fn(),
            delete: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(VideoColumnToViewer, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            exists: jest.fn(),
            createQueryBuilder: jest.fn(),
            count: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Classify, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(VideoColumnViewerStat, 'default'),
          useValue: {
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSource,
        },
        {
          provide: ClassifyService,
          useValue: {
            addVideoToClassify: jest.fn(),
            createClassify: jest.fn(),
            changeVideoOrder: jest.fn(),
            getVideoCountByClassifyId: jest.fn(),
            getUserIdByClassifyId: jest.fn(),
          },
        },
        // Redis mock
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: {
            get: jest.fn().mockResolvedValue(null),
            set: jest.fn().mockResolvedValue('OK'),
            setex: jest.fn().mockResolvedValue('OK'),
            del: jest.fn().mockResolvedValue(1),
            pipeline: jest.fn().mockReturnValue({
              incr: jest.fn().mockReturnThis(),
              sadd: jest.fn().mockReturnThis(),
              exec: jest.fn(),
            }),
          },
        },
        // VideoColumnViewerStat repository mock
        {
          provide: getRepositoryToken(VideoColumnViewerStat, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        // Viewer repository mock
        {
          provide: getRepositoryToken(Viewer, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        // ViewerOAuth repository mock
        {
          provide: getRepositoryToken(ViewerOAuth, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(ViewerFormRecord, 'default'),
          useValue: {
            count: jest.fn(),
          },
        },
        // ViewerService mock
        {
          provide: ViewerService,
          useValue: {
            associateViewerToUser: jest.fn(),
            checkIfBlocked: jest.fn().mockResolvedValue(false),
            isBlockedForUser: jest.fn().mockResolvedValue(false),
          },
        },
        {
          provide: PackageEntitlementService,
          useValue: {
            getVideoColumnMaxNum: jest.fn().mockResolvedValue(1),
          },
        },
        {
          provide: UserResourceAvailableService,
          useValue: {
            getSpaceItemStateByUserId: jest.fn().mockResolvedValue({
              isNoAmountAndServiceExpired: () => false,
              getPackageExpireDate: () => new Date(Date.now() + 86400000),
            }),
          },
        },
        {
          provide: CdnService,
          useValue: {},
        },
        // WatchCdnPurgeService mock
        {
          provide: WatchCdnPurgeService,
          useValue: {
            purgeColumnPages: jest.fn().mockResolvedValue(undefined),
          },
        },
        // WhitelistService mock
        {
          provide: WhitelistService,
          useValue: {
            checkSubscriptionEligibility: jest.fn(),
            subscribeWithPhone: jest.fn(),
            removeAccessPermission: jest.fn().mockResolvedValue(undefined),
            addAccessPermission: jest.fn().mockResolvedValue(undefined),
          },
        },
        // VideoColumnAccessPermission repository mock
        {
          provide: getRepositoryToken(VideoColumnAccessPermission, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            find: jest.fn(),
            exists: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<VideoColumnService>(VideoColumnService);
    videoColumnRepository = module.get(
      getRepositoryToken(VideoColumn, 'default'),
    );
    videoColumnToViewerRepository = module.get(
      getRepositoryToken(VideoColumnToViewer, 'default'),
    );
    videoColumnAccessPermissionRepository = module.get(
      getRepositoryToken(VideoColumnAccessPermission, 'default'),
    );
    viewerFormRecordRepository = module.get(
      getRepositoryToken(ViewerFormRecord, 'default'),
    );
    classifyService = module.get(ClassifyService);
    packageEntitlementService = module.get(PackageEntitlementService);
  });

  afterAll(async () => {
    // 关闭 Redis 连接，避免 Jest 无法退出
    RedisManager.getInstance().reset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('update', () => {
    it('should save formSetting when provided', async () => {
      const columnId = 1;
      const existingColumn = {
        columnId,
        rid: 'abcd1234',
        userId: 'user-1',
        columnName: '旧名称',
        formTemplateId: null as number | null,
        formNeedReview: false,
        formShowBeforeSubscribe: false,
        accessType: AccessType.FREE,
      } as VideoColumn;
      const formSetting = {
        formTemplateId: 10,
        formNeedReview: true,
        formShowBeforeSubscribe: true,
      };
      const savedColumn = {
        ...existingColumn,
        columnName: '旧名称',
        formTemplateId: 10,
        formNeedReview: true,
        formShowBeforeSubscribe: true,
      };

      videoColumnRepository.findOne.mockResolvedValue(existingColumn);
      videoColumnRepository.save.mockResolvedValue(savedColumn);
      const redisMock = module.get('default_IORedisModuleConnectionToken');
      (redisMock.del as jest.Mock).mockResolvedValue(1);
      const watchCdnPurgeService = module.get(WatchCdnPurgeService);
      (watchCdnPurgeService.purgeColumnPages as jest.Mock).mockResolvedValue(
        undefined,
      );

      const result = await service.update(
        columnId,
        { formSetting },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(videoColumnRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          formTemplateId: 10,
          formNeedReview: true,
          formShowBeforeSubscribe: true,
        }),
      );
    });

    it('should clear form setting when formSetting is not provided', async () => {
      const columnId = 1;
      const existingColumn = {
        columnId,
        rid: 'abcd1234',
        userId: 'user-1',
        columnName: '旧名称',
        formTemplateId: 10,
        formNeedReview: true,
        formShowBeforeSubscribe: true,
        accessType: AccessType.FREE,
      } as VideoColumn;
      const savedColumn = {
        ...existingColumn,
        formTemplateId: null,
        formNeedReview: false,
        formShowBeforeSubscribe: false,
      };

      videoColumnRepository.findOne.mockResolvedValue(existingColumn);
      videoColumnRepository.save.mockResolvedValue(savedColumn);
      const redisMock = module.get('default_IORedisModuleConnectionToken');
      (redisMock.del as jest.Mock).mockResolvedValue(1);
      const watchCdnPurgeService = module.get(WatchCdnPurgeService);
      (watchCdnPurgeService.purgeColumnPages as jest.Mock).mockResolvedValue(
        undefined,
      );

      const result = await service.update(columnId, {}, 'user-1');

      expect(result.success).toBe(true);
      expect(videoColumnRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          formTemplateId: null,
          formNeedReview: false,
          formShowBeforeSubscribe: false,
        }),
      );
    });
  });

  describe('getUserIdByColumnRid', () => {
    it('should return userId when column found by rid', async () => {
      const rid = 'a1b2c3d4';
      const userId = 'user-abc';
      videoColumnRepository.findOne.mockResolvedValue({
        columnId: 1,
        rid,
        classify: { classifyId: 1, user: { userId } },
      } as any);

      const result = await service.getUserIdByColumnRid(rid);

      expect(result).toBe(userId);
      expect(videoColumnRepository.findOne).toHaveBeenCalledWith({
        where: { rid },
        relations: ['classify', 'classify.user'],
      });
      expect(videoColumnRepository.findOne).toHaveBeenCalledTimes(1);
    });

    it('should return userId when column found by numeric columnId', async () => {
      const rid = '123';
      const userId = 'user-num';
      videoColumnRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          columnId: 123,
          rid: 'xyz',
          classify: { classifyId: 2, user: { userId } },
        } as any);

      const result = await service.getUserIdByColumnRid(rid);

      expect(result).toBe(userId);
      expect(videoColumnRepository.findOne).toHaveBeenCalledTimes(2);
      expect(videoColumnRepository.findOne).toHaveBeenNthCalledWith(2, {
        where: { columnId: 123 },
        relations: ['classify', 'classify.user'],
      });
    });

    it('should return null when column not found', async () => {
      videoColumnRepository.findOne.mockResolvedValue(null);

      const result = await service.getUserIdByColumnRid('nonexistent');

      expect(result).toBeNull();
      expect(videoColumnRepository.findOne).toHaveBeenCalledTimes(1);
    });

    it('should return null when column has no classify.user', async () => {
      videoColumnRepository.findOne.mockResolvedValue({
        columnId: 1,
        rid: 'a1b2c3d4',
        classify: null,
      } as any);

      const result = await service.getUserIdByColumnRid('a1b2c3d4');

      expect(result).toBeNull();
    });
  });

  describe('getSubscribedViewers', () => {
    it('returns web_guest subscribers with phone instead of filtering them out', async () => {
      const andWhere = jest.fn().mockReturnThis();
      const innerJoinAndMapOne = jest.fn().mockReturnThis();
      const leftJoin = jest.fn().mockReturnThis();
      videoColumnToViewerRepository.createQueryBuilder.mockReturnValue({
        innerJoinAndMapOne,
        leftJoin,
        where: jest.fn().mockReturnThis(),
        andWhere,
        addSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
        getRawAndEntities: jest.fn().mockResolvedValue({
          entities: [
            {
              viewer: {
                id: 'guest-1',
                avatar: '',
                nickname: '游客',
                phone: '+5215550001111',
                email: '',
                loginSource: 'web_guest',
              },
              subscribeAt: new Date('2026-08-01T00:00:00.000Z'),
            },
          ],
          raw: [{ wechatOpenId: '' }],
        }),
      } as never);
      jest.spyOn(service, 'getViewerLookVideoCount').mockResolvedValue([
        { viewerId: 'guest-1', videoCount: 2 },
      ]);

      const result = await service.getSubscribedViewers(12, {
        page: 1,
        pageSize: 10,
      });

      expect(innerJoinAndMapOne).toHaveBeenCalled();
      expect(leftJoin).toHaveBeenCalledWith(
        'viewer_to_user',
        'vtu',
        expect.stringContaining('vtu.viewerId'),
      );
      expect(andWhere).not.toHaveBeenCalled();
      expect(result.total).toBe(1);
      expect(result.list).toEqual([
        {
          avatar: '',
          nickname: '游客',
          realName: '',
          viewerId: 'guest-1',
          phone: '+5215550001111',
          email: '',
          wechatOpenId: '',
          subscribeAt: new Date('2026-08-01T00:00:00.000Z'),
          videoCount: 2,
        },
      ]);
    });

    it('searches nickname phone email and openid', async () => {
      const andWhere = jest.fn().mockReturnThis();
      videoColumnToViewerRepository.createQueryBuilder.mockReturnValue({
        innerJoinAndMapOne: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere,
        addSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
        getRawAndEntities: jest.fn().mockResolvedValue({
          entities: [],
          raw: [],
        }),
      } as never);

      await service.getSubscribedViewers(12, {
        page: 1,
        pageSize: 10,
        keyword: '555',
      });

      expect(andWhere).toHaveBeenCalledWith(
        '(viewer.nickname LIKE :keyword OR viewer.phone LIKE :keyword OR viewer.email LIKE :keyword OR vo.openid LIKE :keyword OR vtu.real_name LIKE :keyword)',
        { keyword: '%555%' },
      );
    });
  });

  describe('getSubscribedColumns', () => {
    const viewerId = 'viewer123';
    const userId = 'user123';
    const queryDto = { page: 1, pageSize: 10 };

    it('should return empty list when viewer has no subscriptions', async () => {
      // Mock repository responses
      videoColumnToViewerRepository.createQueryBuilder.mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
        getMany: jest.fn().mockResolvedValue([]),
      } as any);

      const result = await service.getSubscribedColumns({ viewerId, queryDto, userId });

      expect(result).toEqual({
        list: [],
        total: 0,
        page: 1,
        pageSize: 10,
      });
    });

    it('should return subscribed columns with statistics', async () => {
      const mockRelations = [
        {
          videoColumn: {
            columnId: 1,
            columnName: '测试专栏1',
            coverUrl: 'https://example.com/cover1.jpg',
            shelfAt: new Date('2024-01-01'),
            shelfStatus: 1,
          },
          subscribeAt: new Date('2024-01-15'),
        },
        {
          videoColumn: {
            columnId: 2,
            columnName: '测试专栏2',
            coverUrl: 'https://example.com/cover2.jpg',
            shelfAt: new Date('2024-02-01'),
            shelfStatus: 0,
          },
          subscribeAt: new Date('2024-02-15'),
        },
      ];

      // Mock query builder for getSubscribedColumns
      videoColumnToViewerRepository.createQueryBuilder.mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(2),
        getMany: jest.fn().mockResolvedValue(mockRelations),
      } as any);

      // Mock getVideoColumnStats
      service['getVideoColumnStats'] = jest.fn().mockResolvedValue([
        { columnId: 1, viewCount: 100, viewerCount: 50, subscriptionCount: 30 },
        { columnId: 2, viewCount: 200, viewerCount: 80, subscriptionCount: 40 },
      ]);

      // Mock classifyService.getVideoCountByClassifyId
      classifyService.getVideoCountByClassifyId
        .mockResolvedValueOnce(10) // For columnId 1
        .mockResolvedValueOnce(15); // For columnId 2

      const result = await service.getSubscribedColumns({ viewerId, queryDto, userId });

      expect(result.total).toBe(2);
      expect(result.list).toHaveLength(2);
      expect(result.list[0]).toEqual({
        columnId: 1,
        columnName: '测试专栏1',
        coverUrl: 'https://example.com/cover1.jpg',
        shelfAt: new Date('2024-01-01'),
        subscriptionCount: 30,
        videoCount: 10,
        isShelf: true,
        subscribedAt: new Date('2024-01-15'),
      });
      expect(result.list[1]).toEqual({
        columnId: 2,
        columnName: '测试专栏2',
        coverUrl: 'https://example.com/cover2.jpg',
        shelfAt: new Date('2024-02-01'),
        subscriptionCount: 40,
        videoCount: 15,
        isShelf: false,
        subscribedAt: new Date('2024-02-15'),
      });
    });

    it('should handle keyword search', async () => {
      const queryDtoWithKeyword = { ...queryDto, keyword: '测试' };

      videoColumnToViewerRepository.createQueryBuilder.mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
        getMany: jest.fn().mockResolvedValue([]),
      } as any);

      await service.getSubscribedColumns({ viewerId, queryDto: queryDtoWithKeyword, userId });

      // Verify that andWhere was called for keyword search
      const queryBuilder = videoColumnToViewerRepository.createQueryBuilder();
      expect(queryBuilder.andWhere).toHaveBeenCalled();
    });
  });

  describe('create (column count limit by package)', () => {
    const userId = 'testUser';
    const createDto: any = {
      columnName: '测试专栏',
      shelfStatus: undefined,
      accessType: undefined,
    };

    it('should throw when column count reaches free package limit', async () => {
      packageEntitlementService.getVideoColumnMaxNum.mockResolvedValue(1);

      const mockQueryBuilder: any = {
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
      };
      (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      await expect(service.create(createDto, userId)).rejects.toThrow(
        '当前套餐最多可创建 1 个专栏，已达到上限',
      );
    });

    it('should save formSetting when creating column', async () => {
      packageEntitlementService.getVideoColumnMaxNum.mockResolvedValue(10);
      const mockQueryBuilder: any = {
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
      };
      (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue(
        mockQueryBuilder,
      );

      let createPayload: Record<string, unknown> | undefined;
      const dataSource = module.get(getDataSourceToken('default')) as DataSource & {
        transaction: jest.Mock;
      };
      dataSource.transaction.mockImplementation(async (callback: (manager: any) => Promise<any>) => {
        const mockManager = {
          create: jest.fn().mockImplementation((_entity: any, payload: any) => {
            createPayload = payload;
            return { ...payload, columnId: undefined };
          }),
          save: jest.fn().mockResolvedValue({
            columnId: 1,
            rid: 'abcd1234',
            columnName: '测试专栏',
          }),
          findOne: jest.fn(),
          find: jest.fn(),
          createQueryBuilder: jest.fn().mockReturnValue({
            insert: jest.fn().mockReturnThis(),
            into: jest.fn().mockReturnThis(),
            values: jest.fn().mockReturnThis(),
            execute: jest.fn(),
          }),
        };
        return callback(mockManager);
      });
      (classifyService.createClassify as jest.Mock).mockResolvedValue(undefined);
      const redisMock = module.get('default_IORedisModuleConnectionToken');
      (redisMock.del as jest.Mock).mockResolvedValue(1);

      const createDtoWithForm = {
        ...createDto,
        formSetting: {
          formTemplateId: 10,
          formNeedReview: true,
          formShowBeforeSubscribe: true,
        },
      };
      const result = await service.create(createDtoWithForm, userId);

      expect(result.success).toBe(true);
      expect(createPayload).toBeDefined();
      expect(createPayload).toMatchObject({
        formTemplateId: 10,
        formNeedReview: true,
        formShowBeforeSubscribe: true,
      });
    });

    // 正向路径在其他用例中已覆盖，这里主要校验超限分支逻辑
  });

  describe('getVideoColumnStats (private method)', () => {
    it('should return empty array for empty columnIds', async () => {
      const result = await service['getVideoColumnStats']([]);
      expect(result).toEqual([]);
    });

    it('should return statistics for multiple columns', async () => {
      const columnIds = [1, 2, 3];

      // Mock subscription counts
      videoColumnToViewerRepository.createQueryBuilder.mockReturnValueOnce({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([
          { columnId: 1, subscriptionCount: '10' },
          { columnId: 2, subscriptionCount: '20' },
        ]),
      } as any);

      // Mock view stats
      const mockVideoColumnViewerStatRepository = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          groupBy: jest.fn().mockReturnThis(),
          getRawMany: jest.fn().mockResolvedValue([
            { columnId: 1, viewCount: '100', viewerCount: '50' },
            { columnId: 3, viewCount: '300', viewerCount: '80' },
          ]),
        }),
      };

      // Replace the repository in service instance
      service['videoColumnViewerStatRepository'] = mockVideoColumnViewerStatRepository as any;

      const result = await service['getVideoColumnStats'](columnIds);

      expect(result).toHaveLength(3);

      // Check column 1
      const column1 = result.find(r => r.columnId === 1);
      expect(column1).toEqual({
        columnId: 1,
        viewCount: 100,
        viewerCount: 50,
        subscriptionCount: 10,
      });

      // Check column 2 (has subscription but no views)
      const column2 = result.find(r => r.columnId === 2);
      expect(column2).toEqual({
        columnId: 2,
        viewCount: 0,
        viewerCount: 0,
        subscriptionCount: 20,
      });

      // Check column 3 (has views but no subscription)
      const column3 = result.find(r => r.columnId === 3);
      expect(column3).toEqual({
        columnId: 3,
        viewCount: 300,
        viewerCount: 80,
        subscriptionCount: 0,
      });
    });
  });

  describe('getVideoColumnStat', () => {
    it('should return column stats including formRecordCount', async () => {
      jest.spyOn(service, 'getViewCount').mockResolvedValue(100);
      jest.spyOn(service, 'getViewerCount').mockResolvedValue(80);
      jest.spyOn(service, 'getSubscriptionCount').mockResolvedValue(30);
      viewerFormRecordRepository.count.mockResolvedValue(12);

      const result = await service.getVideoColumnStat(1);

      expect(result).toEqual({
        viewCount: 100,
        viewerCount: 80,
        subscriptionCount: 30,
        formRecordCount: 12,
      });
      expect(viewerFormRecordRepository.count).toHaveBeenCalledWith({
        where: { columnId: 1 },
      });
    });
  });

  describe('getViewerStat', () => {
    beforeEach(() => {
      const mockRedis = RedisManager.getInstance().getClient() as jest.Mocked<Redis>;
      (mockRedis.get as jest.Mock).mockResolvedValue(null);
      (mockRedis.setex as jest.Mock).mockResolvedValue('OK');
    });

    it('should return watched, subscribed and formRecordCount', async () => {
      jest.spyOn(service as any, 'getWatchedVideoCount').mockResolvedValue(5);
      jest.spyOn(service as any, 'getSubscribedColumnCount').mockResolvedValue(3);
      jest.spyOn(service as any, 'getViewerFormRecordCount').mockResolvedValue(2);

      const result = await service.getViewerStat('viewer-1', 'user-1');

      expect(result).toEqual({
        watchedVideoCount: 5,
        subscribedColumnCount: 3,
        formRecordCount: 2,
      });
    });
  });

  describe('changeVideoOrder', () => {
    const dto = { videoId: 'video123', currentIndex: 1, newIndex: 2 };

    it('should call classifyService.changeVideoOrder when column exists', async () => {
      videoColumnRepository.findOne.mockResolvedValue({ columnId: 1 } as any);
      classifyService.changeVideoOrder.mockResolvedValue(undefined);

      const result = await service.changeVideoOrder(1, dto);

      expect(classifyService.changeVideoOrder).toHaveBeenCalledWith({
        classifyId: 1,
        currentIndex: dto.currentIndex,
        newIndex: dto.newIndex,
      });
      expect(result).toMatchObject({ message: '更新专栏视频顺序成功' });
    });

    it('should throw when column not found', async () => {
      videoColumnRepository.findOne.mockResolvedValue(null as any);

      await expect(service.changeVideoOrder(1, dto)).rejects.toThrow(
        '专栏不存在',
      );
      expect(classifyService.changeVideoOrder).not.toHaveBeenCalled();
    });
  });

  describe('subscribe', () => {
    const mockViewer = { id: 'viewer-1', nickname: 'Test Viewer' } as Viewer;
    const mockVideoColumn = {
      columnId: 1,
      rid: 'test1234',
      accessType: AccessType.FREE,
      accessPassword: '',
      shelfStatus: ShelfStatus.IMMEDIATELY_ON_SHELF,
      classify: {
        classifyId: 1,
        user: { userId: 'user-1' },
      },
    } as any;

    let whitelistService: jest.Mocked<WhitelistService>;

    beforeEach(() => {
      whitelistService = module.get(WhitelistService);
    });

    it('does not insert another row when phone merge already moved the subscription', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnToViewerRepository.exists
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      whitelistService.subscribeWithPhone.mockResolvedValue({
        success: true,
        message: '',
        data: { success: true, message: '', eligible: true },
      });
      videoColumnToViewerRepository.save.mockClear();
      const viewerService = module.get(ViewerService);
      (viewerService.associateViewerToUser as jest.Mock).mockResolvedValue(
        undefined,
      );

      const result = await service.subscribe({
        rid: 'test1234',
        viewer: mockViewer,
        bodyDto: { phone: '13560001847' },
      });

      expect(result.success).toBe(true);
      expect(videoColumnToViewerRepository.save).not.toHaveBeenCalled();
    });

    it('should subscribe successfully when no password and no whitelist check needed', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      whitelistService.checkSubscriptionEligibility.mockResolvedValue({
        eligible: true,
      });
      videoColumnToViewerRepository.exists.mockResolvedValue(false);
      classifyService.getUserIdByClassifyId = jest.fn().mockResolvedValue('user-1');
      videoColumnToViewerRepository.create.mockReturnValue({} as any);
      videoColumnToViewerRepository.save.mockResolvedValue({} as any);
      const redisMock = module.get('default_IORedisModuleConnectionToken');
      (redisMock.del as jest.Mock).mockResolvedValue(1);
      const viewerService = module.get(ViewerService);
      (viewerService.associateViewerToUser as jest.Mock).mockResolvedValue(undefined);

      const result = await service.subscribe({
        rid: 'test1234',
        viewer: mockViewer,
        bodyDto: {},
      });

      expect(result.success).toBe(true);
      expect(whitelistService.checkSubscriptionEligibility).toHaveBeenCalledWith({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });
    });

    it('should subscribe successfully with correct password', async () => {
      const passwordColumn = {
        ...mockVideoColumn,
        accessType: AccessType.PASSWORD,
        accessPassword: 'test123',
      };
      videoColumnRepository.findOne.mockResolvedValue(passwordColumn);
      whitelistService.checkSubscriptionEligibility.mockResolvedValue({
        eligible: true,
      });
      videoColumnToViewerRepository.findOne.mockResolvedValue(null);
      classifyService.getUserIdByClassifyId = jest.fn().mockResolvedValue('user-1');
      videoColumnToViewerRepository.create.mockReturnValue({} as any);
      videoColumnToViewerRepository.save.mockResolvedValue({} as any);
      const redisMock = module.get('default_IORedisModuleConnectionToken');
      (redisMock.del as jest.Mock).mockResolvedValue(1);
      const viewerService = module.get(ViewerService);
      (viewerService.associateViewerToUser as jest.Mock).mockResolvedValue(undefined);

      const result = await service.subscribe({
        rid: 'test1234',
        viewer: mockViewer,
        bodyDto: { password: 'test123' },
      });

      expect(result.success).toBe(true);
    });

    it('should throw when password is incorrect', async () => {
      const passwordColumn = {
        ...mockVideoColumn,
        accessType: AccessType.PASSWORD,
        accessPassword: 'test123',
      };
      videoColumnRepository.findOne.mockResolvedValue(passwordColumn);

      await expect(
        service.subscribe({
          rid: 'test1234',
          viewer: mockViewer,
          bodyDto: { password: 'wrong' },
        }),
      ).rejects.toThrow('密码错误');
    });

    it('should throw when column not found', async () => {
      videoColumnRepository.findOne.mockResolvedValue(null);

      await expect(
        service.subscribe({
          rid: 'test1234',
          viewer: mockViewer,
          bodyDto: {},
        }),
      ).rejects.toThrow('专栏不存在');
    });

    it('should throw when column not on shelf', async () => {
      const notShelfColumn = {
        ...mockVideoColumn,
        shelfStatus: ShelfStatus.NOT_ON_SHELF,
      };
      videoColumnRepository.findOne.mockResolvedValue(notShelfColumn);

      await expect(
        service.subscribe({
          rid: 'test1234',
          viewer: mockViewer,
          bodyDto: {},
        }),
      ).rejects.toThrow('专栏未上架，无法订阅');
    });

    it('should return error when phone is required', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      videoColumnToViewerRepository.exists.mockResolvedValue(false);
      whitelistService.checkSubscriptionEligibility.mockResolvedValue({
        eligible: false,
        requirePhone: true,
        reason: '请填写手机号码以验证订阅资格',
      });

      const result = await service.subscribe({
        rid: 'test1234',
        viewer: mockViewer,
        bodyDto: {},
      });

      expect(result).toEqual({
        status: 'error',
        message: '请填写手机号码以验证订阅资格',
        statusCode: 501,
        data: undefined,
        success: true,
      });
    });

    it('should throw when viewer not eligible', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      videoColumnToViewerRepository.exists.mockResolvedValue(false);
      whitelistService.checkSubscriptionEligibility.mockResolvedValue({
        eligible: false,
        code: '#z002',
        reason: '您没有订阅该专栏的权限（手机号未在白名单） #z002',
      });

      try {
        await service.subscribe({
          rid: 'test1234',
          viewer: mockViewer,
          bodyDto: {},
        });
        fail('should throw');
      } catch (e) {
        expect(e).toBeInstanceOf(HttpException);
        const ex = e as HttpException;
        expect(ex.getStatus()).toBe(403);
        expect(ex.getResponse()).toEqual({
          statusCode: 403,
          message: '您没有订阅该专栏的权限（手机号未在白名单） #z002',
          code: '#z002',
        });
      }
    });

    it('should subscribe with phone when phone is provided', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      videoColumnToViewerRepository.exists.mockResolvedValue(false);
      whitelistService.subscribeWithPhone.mockResolvedValue({
        success: true,
        data: { success: true, message: '手机号码绑定成功', eligible: true },
      } as any);
      classifyService.getUserIdByClassifyId = jest.fn().mockResolvedValue('user-1');
      videoColumnToViewerRepository.create.mockReturnValue({} as any);
      videoColumnToViewerRepository.save.mockResolvedValue({} as any);
      const redisMock = module.get('default_IORedisModuleConnectionToken');
      (redisMock.del as jest.Mock).mockResolvedValue(1);
      const viewerService = module.get(ViewerService);
      (viewerService.associateViewerToUser as jest.Mock).mockResolvedValue(undefined);

      const result = await service.subscribe({
        rid: 'test1234',
        viewer: mockViewer,
        bodyDto: { phone: '13800138000', password: 'test123' },
      });

      expect(result.success).toBe(true);
      expect(whitelistService.subscribeWithPhone).toHaveBeenCalledWith({
        dto: { rid: 'test1234', phone: '13800138000', password: 'test123' },
        viewerId: 'viewer-1',
        userId: 'user-1',
      });
    });

    it('should rethrow when subscribeWithPhone throws auth error', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      videoColumnToViewerRepository.exists.mockResolvedValue(false);
      const viewerService = module.get(ViewerService);
      (viewerService.associateViewerToUser as jest.Mock).mockResolvedValue(
        undefined,
      );
      whitelistService.subscribeWithPhone.mockRejectedValue(
        new HttpException(
          {
            statusCode: 403,
            message: '您没有订阅该专栏的权限（手机号未在白名单） #z002',
            code: '#z002',
          },
          403,
        ),
      );

      await expect(
        service.subscribe({
          rid: 'test1234',
          viewer: mockViewer,
          bodyDto: { phone: '13800138000' },
        }),
      ).rejects.toBeInstanceOf(HttpException);
      expect(videoColumnToViewerRepository.save).not.toHaveBeenCalled();
    });

    it('should return success when already subscribed', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnAccessPermissionRepository.exists.mockResolvedValue(true);
      videoColumnToViewerRepository.exists.mockResolvedValue(true);

      const result = await service.subscribe({
        rid: 'test1234',
        viewer: mockViewer,
        bodyDto: {},
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('已订阅该专栏');
      expect(videoColumnToViewerRepository.save).not.toHaveBeenCalled();
    });

    it('should reject subscribe when the viewer is blocked', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      const viewerService = module.get(ViewerService);
      (viewerService.checkIfBlocked as jest.Mock).mockResolvedValueOnce(true);

      await expect(
        service.subscribe({
          rid: 'test1234',
          viewer: mockViewer,
          bodyDto: { phone: '13800138000' },
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.FORBIDDEN,
        message: '您已被拉黑，无法访问',
      });
      expect(viewerService.checkIfBlocked).toHaveBeenCalledWith({
        rid: 'test1234', viewerId: mockViewer.id, phone: '13800138000',
      });
      expect(videoColumnToViewerRepository.save).not.toHaveBeenCalled();
      expect(viewerService.associateViewerToUser).not.toHaveBeenCalled();
      expect(whitelistService.subscribeWithPhone).not.toHaveBeenCalled();
    });

    it('rejects an already subscribed viewer who was subsequently blocked', async () => {
      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      videoColumnToViewerRepository.exists.mockResolvedValue(true);
      const viewerService = module.get(ViewerService);
      (viewerService.checkIfBlocked as jest.Mock).mockResolvedValueOnce(true);
      await expect(service.subscribe({
        rid: 'test1234', viewer: { ...mockViewer, phone: '13800138000' }, bodyDto: {},
      })).rejects.toMatchObject({ status: HttpStatus.FORBIDDEN });
      expect(viewerService.checkIfBlocked).toHaveBeenCalledWith({
        rid: 'test1234', viewerId: mockViewer.id, phone: '13800138000',
      });
      expect(videoColumnToViewerRepository.exists).not.toHaveBeenCalled();
      expect(videoColumnToViewerRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    const mockVideoColumn = {
      columnId: 1,
      rid: 'test-rid-123',
      columnName: '测试专栏',
      columnIntro: '专栏介绍',
      coverUrl: 'https://example.com/cover.jpg',
      columnDesc: '专栏描述',
      publishChannel: 'weixinH5',
      classify: {
        classifyId: 1,
        user: { userId: 'user-1' },
      },
      shelfStatus: 1,
      shelfAt: new Date('2024-01-01'),
      accessType: AccessType.FREE,
      accessPassword: null,
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-01'),
      accessPermissions: [
        {
          id: 1,
          type: AccessPermissionType.VIEWER_ID,
          value: 'viewer-id-1',
          vtag: null,
        },
        {
          id: 2,
          type: AccessPermissionType.PHONE,
          value: '13800138000',
          vtag: null,
        },
        {
          id: 3,
          type: AccessPermissionType.VIEWER_ID,
          value: 'viewer-id-2',
          vtag: null,
        },
      ],
    } as any;

    let mockDataSource: DataSource;

    beforeEach(() => {
      mockDataSource = module.get<DataSource>(getDataSourceToken('default'));
      // 重置所有 mock，确保每个测试都有干净的状态
      jest.clearAllMocks();
      // 为 manager.find 设置默认返回值，避免挂起
      (mockDataSource.manager.find as jest.Mock).mockResolvedValue([]);
      // 确保 Redis mock 有默认返回值，避免 @RedisCache 装饰器挂起
      const mockRedis = RedisManager.getInstance().getClient() as jest.Mocked<Redis>;
      (mockRedis.get as jest.Mock).mockResolvedValue(null);
      (mockRedis.setex as jest.Mock).mockResolvedValue('OK');
    });

    it('should return video column with viewer info when accessPermissions contain viewer_id type', async () => {
      const mockViewers = [
        {
          id: 'viewer-id-1',
          nickname: '张三',
          phone: '13800138001',
        },
        {
          id: 'viewer-id-2',
          nickname: '李四',
          phone: '13800138002',
        },
      ] as Viewer[];

      videoColumnRepository.findOne.mockResolvedValue(mockVideoColumn);
      classifyService.getVideoCountByClassifyId.mockResolvedValue(10);
      (mockDataSource.manager.find as jest.Mock)
        .mockResolvedValueOnce(mockViewers)
        .mockResolvedValueOnce([
          { viewerId: 'viewer-id-1', realName: '张三名' },
        ]);

      const result = await service.findOne('test-rid-123');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (!result.data) return;
      
      expect(result.data.videoCount).toBe(10);

      // 验证 viewer_id 类型的权限项包含了 viewerInfo
      const viewerIdPermissions = (result.data.accessPermissions || []).filter(
        (p: any) => p.type === AccessPermissionType.VIEWER_ID,
      );
      expect(viewerIdPermissions.length).toBe(2);

      const viewer1Permission = viewerIdPermissions.find(
        (p: any) => p.value === 'viewer-id-1',
      );
      expect(viewer1Permission).toBeDefined();
      expect((viewer1Permission as any).viewerInfo).toEqual({
        nickname: '张三',
        phone: '13800138001',
        realName: '张三名',
      });

      const viewer2Permission = viewerIdPermissions.find(
        (p: any) => p.value === 'viewer-id-2',
      );
      expect(viewer2Permission).toBeDefined();
      expect((viewer2Permission as any).viewerInfo).toEqual({
        nickname: '李四',
        phone: '13800138002',
        realName: '',
      });

      // 验证其他类型的权限项没有 viewerInfo
      const phonePermission = (result.data.accessPermissions || []).find(
        (p: any) => p.type === AccessPermissionType.PHONE,
      );
      expect(phonePermission).toBeDefined();
      expect((phonePermission as any).viewerInfo).toBeUndefined();

      // 验证调用了 find 方法查询 Viewer
      expect(mockDataSource.manager.find).toHaveBeenCalledWith(Viewer, {
        where: { id: expect.anything() },
        select: ['id', 'nickname', 'phone', 'avatar'],
      });
    });

    it('should return video column without viewer info when no viewer_id permissions', async () => {
      const videoColumnWithoutViewerId = {
        ...mockVideoColumn,
        accessPermissions: [
          {
            id: 2,
            type: AccessPermissionType.PHONE,
            value: '13800138000',
            vtag: null,
          },
        ],
      };

      videoColumnRepository.findOne.mockResolvedValue(videoColumnWithoutViewerId);
      classifyService.getVideoCountByClassifyId.mockResolvedValue(10);

      const result = await service.findOne('test-rid-123');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (!result.data) return;
      
      expect(result.data.videoCount).toBe(10);

      // 验证没有调用 find 方法查询 Viewer
      expect(mockDataSource.manager.find).not.toHaveBeenCalled();
    });

    it('should return video column with null viewerInfo when viewer not found', async () => {
      const videoColumnWithViewerId = {
        ...mockVideoColumn,
        accessPermissions: [
          {
            id: 1,
            type: AccessPermissionType.VIEWER_ID,
            value: 'non-existent-viewer-id',
            vtag: null,
          },
        ],
      };

      videoColumnRepository.findOne.mockResolvedValue(videoColumnWithViewerId);
      classifyService.getVideoCountByClassifyId.mockResolvedValue(10);
      (mockDataSource.manager.find as jest.Mock).mockResolvedValue([]);

      const result = await service.findOne('test-rid-123');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (!result.data) return;

      const viewerIdPermission = (result.data.accessPermissions || []).find(
        (p: any) => p.type === AccessPermissionType.VIEWER_ID,
      );
      expect(viewerIdPermission).toBeDefined();
      expect((viewerIdPermission as any).viewerInfo).toBeNull();
    });

    it('should throw HttpException when video column not found', async () => {
      videoColumnRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      await expect(service.findOne('non-existent-rid')).rejects.toThrow(
        '专栏不存在',
      );
    });
  });

  /**
   * PQYO-23574 D18 第 5 条 —— 删专栏后的观看端学习资料缓存失效。
   *
   * 契约：execution-plan §4.3.4 写路径清单第 5 条 + §10 D18-3 + CONTEXT.md D18。
   * 否定守卫：专栏不存在（删除未发生）不得触发清缓存。
   */
  describe('remove / batchRemove 失效观看端学习资料缓存 (D18)', () => {
    const watchCacheModule = jest.requireMock(
      './watch-learning-material-cache',
    ) as {
      clearWatchLearningMaterialCacheForColumns: jest.Mock;
    };

    beforeEach(() => {
      jest.clearAllMocks();
      watchCacheModule.clearWatchLearningMaterialCacheForColumns.mockResolvedValue(
        undefined,
      );
    });

    const columnOf = (columnId: number, rid: string) => ({
      columnId,
      rid,
      classify: { classifyId: columnId, user: { userId: 'owner-1' } },
    });

    it('remove 成功后按被删专栏的 rid/columnId 清缓存', async () => {
      const column = columnOf(7, 'rid-remove-7');
      videoColumnRepository.findOne.mockResolvedValue(column as any);
      videoColumnRepository.remove.mockResolvedValue(column as any);

      const result = await service.remove(7);

      expect(result.success).toBe(true);
      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).toHaveBeenCalledTimes(1);
      const [columns] =
        watchCacheModule.clearWatchLearningMaterialCacheForColumns.mock
          .calls[0];
      expect(columns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ rid: 'rid-remove-7', columnId: 7 }),
        ]),
      );
    });

    it('remove 专栏不存在（删除未发生）→ 不清缓存', async () => {
      videoColumnRepository.findOne.mockResolvedValue(null);

      await expect(service.remove(404)).rejects.toThrow('专栏不存在');

      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).not.toHaveBeenCalled();
    });

    it('batchRemove 成功后多 rid 一次传入清缓存', async () => {
      const columns = [columnOf(7, 'rid-batch-7'), columnOf(8, 'rid-batch-8')];
      (videoColumnRepository as any).find.mockResolvedValue(columns);
      (videoColumnRepository as any).delete.mockResolvedValue({ affected: 2 });

      const result = await service.batchRemove([7, 8]);

      expect(result.success).toBe(true);
      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).toHaveBeenCalledTimes(1);
      const [clearedColumns] =
        watchCacheModule.clearWatchLearningMaterialCacheForColumns.mock
          .calls[0];
      expect(clearedColumns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ rid: 'rid-batch-7', columnId: 7 }),
          expect.objectContaining({ rid: 'rid-batch-8', columnId: 8 }),
        ]),
      );
    });

    it('batchRemove 未找到任何专栏 → 不清缓存', async () => {
      (videoColumnRepository as any).find.mockResolvedValue([]);

      await expect(service.batchRemove([999])).rejects.toThrow('未找到任何专栏');

      expect(
        watchCacheModule.clearWatchLearningMaterialCacheForColumns,
      ).not.toHaveBeenCalled();
    });

    /**
     * PQYO-23574 M1（评审 D18-6）—— 清缓存必须早于「删列」。
     *
     * 背景：`clearWatchLearningMaterialCacheForColumns` 要靠 `classify_video` 枚举 vid（`前缀:rid_<vid>`）。
     * 本地 `synchronize` 可能建出 `classify.classifyId → video_column.columnId` 外键（`onDelete: CASCADE`），
     * 先删列会把 `classify_video` 级联清掉，vid 枚举不到 → 播放页 key 静默残留 300s。
     *
     * 观测方式：`jest.fn().mock.invocationCallOrder` 对比两个 mock 的调用序（同一 `beforeEach` 已 clearAllMocks，
     * 两者都只在本用例内被调用，序号可直接比较）。
     */
    const firstCallOrder = (mock: jest.Mock): number => {
      expect(mock).toHaveBeenCalledTimes(1);
      return mock.mock.invocationCallOrder[0];
    };

    it('remove：清缓存调用早于删列调用（M1 顺序断言）', async () => {
      const column = columnOf(7, 'rid-order-7');
      videoColumnRepository.findOne.mockResolvedValue(column as any);
      videoColumnRepository.remove.mockResolvedValue(column as any);

      await service.remove(7);

      expect(
        firstCallOrder(
          watchCacheModule.clearWatchLearningMaterialCacheForColumns,
        ),
      ).toBeLessThan(
        firstCallOrder(videoColumnRepository.remove as unknown as jest.Mock),
      );
    });

    it('batchRemove：清缓存调用早于批量删列调用，且两个 rid 都覆盖（M1 顺序断言）', async () => {
      const columns = [columnOf(7, 'rid-order-7'), columnOf(8, 'rid-order-8')];
      (videoColumnRepository as any).find.mockResolvedValue(columns);
      (videoColumnRepository as any).delete.mockResolvedValue({ affected: 2 });

      await service.batchRemove([7, 8]);

      expect(
        firstCallOrder(
          watchCacheModule.clearWatchLearningMaterialCacheForColumns,
        ),
      ).toBeLessThan(
        firstCallOrder(videoColumnRepository.delete as unknown as jest.Mock),
      );
      const [clearedColumns] =
        watchCacheModule.clearWatchLearningMaterialCacheForColumns.mock
          .calls[0];
      expect(clearedColumns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ rid: 'rid-order-7', columnId: 7 }),
          expect.objectContaining({ rid: 'rid-order-8', columnId: 8 }),
        ]),
      );
    });
  });
});
