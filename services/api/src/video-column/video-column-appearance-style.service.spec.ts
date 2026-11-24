/**
 * PQYO-22908 需求1：专栏外观风格 service 层验收测试。
 *
 * 契约来源：docs/execution-plan.md §2.1~§2.3 + 根 CONTEXT.md D3 / D4。
 * - create：DTO 缺省 appearanceStyle 时落 'white'（D4 新建默认）；显式传值原样落库
 * - update：支持改写 appearanceStyle；未传时保持原值
 * - 归一：所有对外返回专栏对象的出口（管理端 findOne/list、观看端 GET :rid 共用 findOne）
 *   对 null / 缺省 / 未知值一律归一为 'whiteSlide'（D4 双端兜底的服务端侧）
 *
 * mock 骨架沿用本仓既有 video-column.service.spec.ts 的 TestingModule 写法。
 * 实现落地前为红。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Redis } from 'ioredis';
import { VideoColumnService } from './video-column.service';
import {
  VideoColumn,
  VideoColumnToViewer,
  VideoColumnViewerStat,
} from './entities/video-column.entity';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import { Classify } from '../video/entity/video_setting.entity';
import { ClassifyService } from '../video/classify.service';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { ViewerService } from '../viewer/viewer.service';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { CdnService } from '../cdn/cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { WhitelistService } from './whitelist.service';
import { ColumnAntiRecordContextService } from '../video/column-anti-record-context.service';
import { ViewerFormRecord } from './entities/column-form-template.entity';

jest.mock('../common/initRedis', () => {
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

import { RedisManager } from '../common/initRedis';

jest.mock('os', () => ({
  ...(jest.requireActual('os') as object),
  networkInterfaces: jest.fn(() => ({
    eth0: [{ address: '127.0.0.1' }],
    lo: [{ address: '127.0.0.1' }],
  })),
}));

describe('VideoColumnService appearanceStyle (PQYO-22908)', () => {
  let service: VideoColumnService;
  let module: TestingModule;
  let videoColumnRepository: jest.Mocked<Repository<VideoColumn>>;
  let videoColumnToViewerRepository: jest.Mocked<Repository<VideoColumnToViewer>>;
  let videoColumnViewerStatRepository: jest.Mocked<
    Repository<VideoColumnViewerStat>
  >;
  let viewerFormRecordRepository: jest.Mocked<Repository<ViewerFormRecord>>;
  let classifyService: jest.Mocked<any>;
  let mockDataSource: DataSource & { transaction: jest.Mock };

  beforeEach(async () => {
    const mockRedis = RedisManager.getInstance().getClient() as jest.Mocked<
      Redis
    >;
    (mockRedis.get as jest.Mock).mockResolvedValue(null);
    (mockRedis.setex as jest.Mock).mockResolvedValue('OK');
    (mockRedis.del as jest.Mock).mockResolvedValue(1);

    mockDataSource = {
      transaction: jest.fn().mockImplementation(async (callback) => {
        const mockManager = {
          create: jest.fn(),
          save: jest.fn(),
          findOne: jest.fn(),
          find: jest.fn().mockResolvedValue([]),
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
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn(),
      },
    } as unknown as DataSource & { transaction: jest.Mock };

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
            save: jest.fn(),
            create: jest.fn(),
            remove: jest.fn(),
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
            count: jest.fn().mockResolvedValue(0),
            createQueryBuilder: jest.fn(),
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
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnThis(),
              where: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              getRawOne: jest.fn().mockResolvedValue(null),
            }),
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
            getVideoCountByClassifyId: jest.fn().mockResolvedValue(0),
            getUserIdByClassifyId: jest.fn(),
          },
        },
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
        {
          provide: getRepositoryToken(Viewer, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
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
            count: jest.fn().mockResolvedValue(0),
          },
        },
        {
          provide: ViewerService,
          useValue: {
            associateViewerToUser: jest.fn(),
          },
        },
        {
          provide: PackageEntitlementService,
          useValue: { getVideoColumnMaxNum: jest.fn().mockResolvedValue(1) },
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
        { provide: CdnService, useValue: {} },
        {
          provide: WatchCdnPurgeService,
          useValue: {
            purgeColumnPages: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: WhitelistService,
          useValue: {
            checkSubscriptionEligibility: jest.fn(),
            subscribeWithPhone: jest.fn(),
            removeAccessPermission: jest.fn().mockResolvedValue(undefined),
            addAccessPermission: jest.fn().mockResolvedValue(undefined),
          },
        },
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
    videoColumnRepository = module.get(getRepositoryToken(VideoColumn, 'default'));
    videoColumnToViewerRepository = module.get(
      getRepositoryToken(VideoColumnToViewer, 'default'),
    );
    videoColumnViewerStatRepository = module.get(
      getRepositoryToken(VideoColumnViewerStat, 'default'),
    );
    viewerFormRecordRepository = module.get(
      getRepositoryToken(ViewerFormRecord, 'default'),
    );
    classifyService = module.get(ClassifyService);
  });

  afterAll(async () => {
    RedisManager.getInstance().reset();
  });

  const allowCreate = () => {
    (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue({
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
    });
  };

  const captureCreatePayload = () => {
    let payload: Record<string, unknown> | undefined;
    mockDataSource.transaction.mockImplementation(
      async (callback: (manager: any) => Promise<any>) => {
        const mockManager = {
          create: jest
            .fn()
            .mockImplementation((_entity: any, p: any) => {
              payload = p;
              return { ...p, columnId: undefined };
            }),
          save: jest.fn().mockResolvedValue({
            columnId: 1,
            rid: 'abcd1234',
            columnName: '测试专栏',
          }),
          findOne: jest.fn(),
          find: jest.fn().mockResolvedValue([]),
          createQueryBuilder: jest.fn().mockReturnValue({
            insert: jest.fn().mockReturnThis(),
            into: jest.fn().mockReturnThis(),
            values: jest.fn().mockReturnThis(),
            execute: jest.fn(),
          }),
        };
        return callback(mockManager);
      },
    );
    return () => payload;
  };

  describe('create (D4 新建默认 white)', () => {
    it('defaults appearanceStyle to white when dto omits it', async () => {
      allowCreate();
      const getPayload = captureCreatePayload();
      (classifyService.createClassify as jest.Mock).mockResolvedValue(
        undefined,
      );

      const result = await service.create(
        { columnName: '测试专栏' } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(getPayload()).toBeDefined();
      expect(getPayload()).toMatchObject({ appearanceStyle: 'white' });
    });

    it('persists the explicit appearanceStyle from dto', async () => {
      allowCreate();
      const getPayload = captureCreatePayload();
      (classifyService.createClassify as jest.Mock).mockResolvedValue(
        undefined,
      );

      await service.create(
        { columnName: '测试专栏', appearanceStyle: 'gold' } as any,
        'user-1',
      );

      expect(getPayload()).toMatchObject({ appearanceStyle: 'gold' });
    });
  });

  describe('update', () => {
    const existing = (over: Record<string, unknown> = {}) =>
      ({
        columnId: 1,
        rid: 'abcd1234',
        columnName: '旧名称',
        columnIntro: '',
        coverUrl: '',
        columnDesc: null,
        publishChannel: 'weixinH5',
        shelfStatus: 0,
        shelfAt: null,
        accessType: 'free',
        accessPassword: '',
        formTemplateId: null,
        formNeedReview: false,
        formShowBeforeSubscribe: false,
        appearanceStyle: 'white',
        ...over,
      }) as unknown as VideoColumn;

    it('rewrites appearanceStyle when provided', async () => {
      videoColumnRepository.findOne.mockResolvedValue(existing());
      videoColumnRepository.save.mockImplementation(
        async (v: any) => v as VideoColumn,
      );

      const result = await service.update(
        1,
        { appearanceStyle: 'red' } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      const saved = videoColumnRepository.save.mock.calls[0][0] as any;
      expect(saved.appearanceStyle).toBe('red');
    });

    it('keeps the stored appearanceStyle when dto omits it', async () => {
      videoColumnRepository.findOne.mockResolvedValue(
        existing({ appearanceStyle: 'deepBlue' }),
      );
      videoColumnRepository.save.mockImplementation(
        async (v: any) => v as VideoColumn,
      );

      await service.update(1, { columnName: '新名称' } as any, 'user-1');

      const saved = videoColumnRepository.save.mock.calls[0][0] as any;
      expect(saved.appearanceStyle).toBe('deepBlue');
    });
  });

  describe('normalize on outward reads (D4 兜底 whiteSlide)', () => {
    const columnRow = (appearanceStyle: unknown) =>
      ({
        columnId: 1,
        rid: 'abcd1234',
        columnName: '测试专栏',
        columnIntro: '',
        coverUrl: '',
        columnDesc: null,
        publishChannel: 'weixinH5',
        shelfStatus: 1,
        shelfAt: null,
        accessType: 'free',
        accessPassword: '',
        created_at: new Date(),
        updated_at: new Date(),
        accessPermissions: [],
        ...(appearanceStyle === '__missing__'
          ? {}
          : { appearanceStyle }),
      }) as any;

    beforeEach(() => {
      (classifyService.getVideoCountByClassifyId as jest.Mock).mockResolvedValue(
        3,
      );
    });

    it.each([
      // [用例名, 期望归一结果, 库内原始值]
      ['null', 'whiteSlide', null],
      ['缺省(无该字段)', 'whiteSlide', '__missing__'],
      ['未知值 purple', 'whiteSlide', 'purple'],
      ['空串', 'whiteSlide', ''],
      ['合法值 deepBlue', 'deepBlue', 'deepBlue'],
      ['合法值 white', 'white', 'white'],
    ])(
      'findOne (管理端 detail / 观看端 GET :rid 共用) 归一 %s → %s',
      async (_label, expected, raw) => {
        videoColumnRepository.findOne.mockResolvedValue(columnRow(raw));

        const result = await service.findOne('abcd1234');

        expect(result.success).toBe(true);
        expect((result.data as any).appearanceStyle).toBe(expected);
      },
    );

    it('findAll (管理端 list) 归一每行的未知值 → whiteSlide', async () => {
      (videoColumnRepository.createQueryBuilder as jest.Mock).mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([
          [columnRow('purple'), columnRow('gold'), columnRow(null)],
          3,
        ]),
      });
      (videoColumnToViewerRepository.count as jest.Mock).mockResolvedValue(0);
      (viewerFormRecordRepository.count as jest.Mock).mockResolvedValue(0);

      const result = await service.findAll({ page: 1, pageSize: 10 }, 'user-1');

      expect(result.success).toBe(true);
      const list = (result.data as any).list as any[];
      expect(list.map((v) => v.appearanceStyle)).toEqual([
        'whiteSlide',
        'gold',
        'whiteSlide',
      ]);
    });
  });
});
