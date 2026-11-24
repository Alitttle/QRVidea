/**
 * PQYO-22908 需求3：专栏级防录屏配置 service 层验收测试。
 *
 * 契约来源：docs/execution-plan.md §2.1（存储）/ §2.2（管理端保存与回显、更新语义）
 * / §2.3（观看端最小暴露投影 + 视频项 antiRecordEnabled 一次 IN 查询）
 * + 根 CONTEXT.md D5（默认关闭、不回填）。
 * - create：dto 缺省 antiRecord → 落 NULL/关闭（D5）；显式传值原样落库
 * - update：antiRecord 缺省 = 不改动；显式 {enabled:false} = 关闭（统一写回 JSON，不写 NULL 语义差异）
 * - findOne（管理端 detail 回显）：带出完整 antiRecord 对象（§2.2）
 * - toWatchAntiRecordView：观看端投影只保留 { enabled, contentType }（§2.3）
 * - getVideosByColumnId：每个视频项加 antiRecordEnabled（单视频自身 ext 配置），
 *   禁止逐视频 N 次查询（§2.3）
 *
 * mock 骨架沿用本仓既有 video-column-appearance-style.service.spec.ts 的 TestingModule 写法。
 * 实现落地前为红。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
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
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { toPublicColumnAntiRecord } from './anti-record-config';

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

/** 实体列可能是 simple-json/transformer：落库值允许对象或 JSON 串 */
function readConfig(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return value as Record<string, unknown>;
}

describe('VideoColumnService antiRecord (PQYO-22908 需求3)', () => {
  let service: VideoColumnService;
  let module: TestingModule;
  let videoColumnRepository: jest.Mocked<Repository<VideoColumn>>;
  let classifyService: jest.Mocked<any>;
  let mockDataSource: DataSource & { transaction: jest.Mock };
  let mockPoolRepo: { find: jest.Mock; findOne: jest.Mock };

  beforeEach(async () => {
    const mockRedis = RedisManager.getInstance().getClient() as jest.Mocked<
      Redis
    >;
    (mockRedis.get as jest.Mock).mockResolvedValue(null);
    (mockRedis.setex as jest.Mock).mockResolvedValue('OK');
    (mockRedis.del as jest.Mock).mockResolvedValue(1);

    mockPoolRepo = { find: jest.fn().mockResolvedValue([]), findOne: jest.fn() };
    (VideoPoolEntityFactory.getRepository as jest.Mock) = jest
      .fn()
      .mockReturnValue(mockPoolRepo);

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
            getVideosByClassifyId: jest.fn().mockResolvedValue({
              list: [],
              total: 0,
              page: 1,
              pageSize: 10,
            }),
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
          create: jest.fn().mockImplementation((_entity: any, p: any) => {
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

  const COLUMN_CONFIG = {
    enabled: true,
    type: 'marquee',
    marqueeType: 'nicknamePhone',
    marqueeFontSize: 22,
    marqueeFontColor: '#000000',
    marqueeOpacity: 80,
    marqueeShowMode: 'roll',
    marqueeSpeed: '270',
    marqueeDoubleEnabled: 'N',
  };

  describe('create (D5 默认关闭)', () => {
    it('dto 缺省 antiRecord → 落 NULL/关闭，不回填', async () => {
      allowCreate();
      const getPayload = captureCreatePayload();
      (classifyService.createClassify as jest.Mock).mockResolvedValue(undefined);

      const result = await service.create(
        { columnName: '测试专栏' } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      const stored = readConfig((getPayload() as any)?.antiRecordConfig);
      const enabled = stored ? Boolean(stored.enabled) : false;
      expect(enabled).toBe(false);
    });

    it('显式传 antiRecord → 原样落库', async () => {
      allowCreate();
      const getPayload = captureCreatePayload();
      (classifyService.createClassify as jest.Mock).mockResolvedValue(undefined);

      await service.create(
        { columnName: '测试专栏', antiRecord: COLUMN_CONFIG } as any,
        'user-1',
      );

      expect(readConfig((getPayload() as any)?.antiRecordConfig)).toMatchObject(
        COLUMN_CONFIG,
      );
    });
  });

  describe('update (§2.2 更新语义)', () => {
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
        antiRecordConfig: { ...COLUMN_CONFIG },
        ...over,
      }) as unknown as VideoColumn;

    beforeEach(() => {
      videoColumnRepository.save.mockImplementation(async (v: any) => v);
    });

    it('antiRecord 缺省 = 不改动', async () => {
      videoColumnRepository.findOne.mockResolvedValue(existing());

      const result = await service.update(
        1,
        { columnName: '新名称' } as any,
        'user-1',
      );

      expect(result.success).toBe(true);
      const saved = videoColumnRepository.save.mock.calls[0][0] as any;
      expect(readConfig(saved.antiRecordConfig)).toMatchObject(COLUMN_CONFIG);
    });

    it('显式 { enabled: false } = 关闭（写回 JSON，非 NULL 语义差异）', async () => {
      videoColumnRepository.findOne.mockResolvedValue(existing());

      await service.update(1, { antiRecord: { enabled: false } } as any, 'u1');

      const saved = videoColumnRepository.save.mock.calls[0][0] as any;
      const stored = readConfig(saved.antiRecordConfig);
      expect(stored).not.toBeNull();
      expect(stored!.enabled).toBe(false);
    });

    it('显式完整配置 = 覆盖写回', async () => {
      videoColumnRepository.findOne.mockResolvedValue(existing());
      const next = { ...COLUMN_CONFIG, type: 'watermark', watermarkType: 'fixed', watermarkContent: '酷播云' };

      await service.update(1, { antiRecord: next } as any, 'user-1');

      const saved = videoColumnRepository.save.mock.calls[0][0] as any;
      expect(readConfig(saved.antiRecordConfig)).toMatchObject({
        enabled: true,
        type: 'watermark',
        watermarkContent: '酷播云',
      });
    });
  });

  describe('findOne 管理端回显 (§2.2 完整对象)', () => {
    beforeEach(() => {
      (classifyService.getVideoCountByClassifyId as jest.Mock).mockResolvedValue(3);
    });

    it('带出完整 antiRecord 对象', async () => {
      videoColumnRepository.findOne.mockResolvedValue({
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
        antiRecordConfig: { ...COLUMN_CONFIG },
      } as any);

      const result = await service.findOne('abcd1234');

      expect(result.success).toBe(true);
      expect((result.data as any).antiRecord).toMatchObject(COLUMN_CONFIG);
    });

    it('存量 NULL → 关闭语义（D5）', async () => {
      videoColumnRepository.findOne.mockResolvedValue({
        columnId: 1,
        rid: 'abcd1234',
        columnName: '存量专栏',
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
        antiRecordConfig: null,
      } as any);

      const result = await service.findOne('abcd1234');

      expect(result.success).toBe(true);
      const antiRecord = (result.data as any).antiRecord;
      const enabled = antiRecord ? Boolean(antiRecord.enabled) : false;
      expect(enabled).toBe(false);
    });
  });

  describe('toPublicColumnAntiRecord 观看端最小暴露 (§2.3)', () => {
    it('只保留 enabled + contentType，参数不下发', () => {
      const view = toPublicColumnAntiRecord(COLUMN_CONFIG as any);
      expect(Object.keys(view).sort()).toEqual(['contentType', 'enabled']);
      expect(view).toEqual({ enabled: true, contentType: 'nicknamePhone' });
    });

    it('contentType 取当前 type 分支下的内容类型', () => {
      expect(
        toPublicColumnAntiRecord({
          enabled: true,
          type: 'watermark',
          watermarkType: 'fixed',
          watermarkContent: 'x',
        } as any),
      ).toEqual({ enabled: true, contentType: 'fixed' });
      expect(
        toPublicColumnAntiRecord({
          enabled: true,
          type: 'marquee',
          marqueeType: 'nickname',
        } as any),
      ).toEqual({ enabled: true, contentType: 'nickname' });
    });

    it('NULL / 关闭 → { enabled: false, contentType: null }', () => {
      expect(toPublicColumnAntiRecord(null)).toEqual({
        enabled: false,
        contentType: null,
      });
      expect(toPublicColumnAntiRecord(undefined)).toEqual({
        enabled: false,
        contentType: null,
      });
      expect(
        toPublicColumnAntiRecord({ enabled: false, type: 'marquee' } as any),
      ).toEqual({ enabled: false, contentType: null });
    });
  });

  describe('getVideosByColumnId 视频项 antiRecordEnabled (§2.3 / D2 判定)', () => {
    /**
     * 专栏 owner userid（D10）：本仓约定 userid = vid 前 10 位（见 marquee.service.ts
     * `vid.substring(0, 10)`），fixture vid `v12345678xx` 的前 10 位即此值；
     * 实现据此取**单个** video_pool 分表做一次 IN 查询。
     */
    const OWNER_USER_ID = 'v123456780';

    it('按单视频自身 ext 的 marquee/watermark 任一 enabled 计算', async () => {
      // 同属一个 owner（vid 前 10 位同）→ 同一 video_pool 分表，允许一次 IN 查询
      (classifyService.getVideosByClassifyId as jest.Mock).mockResolvedValue({
        list: [
          {
            videoPoolId: 'v1234567801',
            title: 'a',
            marquee: { marqueeEnabled: 'Y', marqueeType: 'nickname' },
          },
          {
            videoPoolId: 'v1234567802',
            title: 'b',
            marquee: { watermarkEnabled: 'Y', watermarkType: 'fixed' },
          },
          { videoPoolId: 'v1234567803', title: 'c', marquee: {} },
          { videoPoolId: 'v1234567804', title: 'd' },
        ],
        total: 4,
        page: 1,
        pageSize: 10,
      });
      // 若实现选择自行一次 IN 查询取 ext：提供分表 pool 数据
      mockPoolRepo.find.mockResolvedValue([
        {
          video_pool_id: 'v1234567801',
          ext: JSON.stringify({ marqueeEnabled: 'Y' }),
        },
        {
          video_pool_id: 'v1234567802',
          ext: JSON.stringify({ watermarkEnabled: 'Y' }),
        },
        { video_pool_id: 'v1234567803', ext: JSON.stringify({}) },
        { video_pool_id: 'v1234567804', ext: null },
      ]);
      // D10：owner 由 classifyService.getUserIdByClassifyId(columnId) 解析
      (classifyService.getUserIdByClassifyId as jest.Mock).mockResolvedValue(
        OWNER_USER_ID,
      );

      const result = await service.getVideosByColumnId({
        columnId: 1,
        queryDto: { page: 1, pageSize: 10 } as any,
      });

      const flags = result.list.map((v: any) => v.antiRecordEnabled);
      expect(flags).toEqual([true, true, false, false]);
      for (const flag of flags) {
        expect(typeof flag).toBe('boolean');
      }
    });

    it('禁止逐视频 N 次查询（一次 IN 或复用列表 ext）', async () => {
      (classifyService.getVideosByClassifyId as jest.Mock).mockResolvedValue({
        list: [
          {
            videoPoolId: 'v1234567801',
            title: 'a',
            marquee: { marqueeEnabled: 'Y' },
          },
          {
            videoPoolId: 'v1234567802',
            title: 'b',
            marquee: { marqueeEnabled: 'Y' },
          },
          {
            videoPoolId: 'v1234567803',
            title: 'c',
            marquee: { marqueeEnabled: 'Y' },
          },
        ],
        total: 3,
        page: 1,
        pageSize: 10,
      });
      mockPoolRepo.find.mockResolvedValue([
        {
          video_pool_id: 'v1234567801',
          ext: JSON.stringify({ marqueeEnabled: 'Y' }),
        },
        {
          video_pool_id: 'v1234567802',
          ext: JSON.stringify({ marqueeEnabled: 'Y' }),
        },
        {
          video_pool_id: 'v1234567803',
          ext: JSON.stringify({ marqueeEnabled: 'Y' }),
        },
      ]);
      // D10：owner 由 classifyService.getUserIdByClassifyId(columnId) 解析
      (classifyService.getUserIdByClassifyId as jest.Mock).mockResolvedValue(
        OWNER_USER_ID,
      );

      await service.getVideosByColumnId({
        columnId: 1,
        queryDto: { page: 1, pageSize: 10 } as any,
      });

      expect(mockPoolRepo.findOne).not.toHaveBeenCalled();
      // 有牙断言（D10）：owner 单分表 + 恰好一次 IN 查询，不是「≤1 次」的空转上界
      expect(VideoPoolEntityFactory.getRepository).toHaveBeenCalledTimes(1);
      expect(VideoPoolEntityFactory.getRepository).toHaveBeenCalledWith(
        OWNER_USER_ID,
      );
      expect(mockPoolRepo.find).toHaveBeenCalledTimes(1);

      const findOptions = mockPoolRepo.find.mock.calls[0][0] as any;
      expect(findOptions.where.userid).toBe(OWNER_USER_ID);
      expect(findOptions.where.video_pool_id).toEqual(
        In(['v1234567801', 'v1234567802', 'v1234567803']),
      );
      // 显式拆开看，失败信息更可读（In(...) 的 type/value 语义）
      expect(findOptions.where.video_pool_id.type).toBe('in');
      expect(findOptions.where.video_pool_id.value).toEqual([
        'v1234567801',
        'v1234567802',
        'v1234567803',
      ]);
    });
  });
});
