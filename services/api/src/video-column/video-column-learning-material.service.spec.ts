/**
 * PQYO-23574：专栏学习资料 service 层验收测试。
 *
 * 契约来源：docs/execution-plan.md §4.3.1（管理端）/ §4.3.2（观看端合并）/
 * §7.2（必写用例）+ 根 CONTEXT.md D1 / D2 / D7 / D9 / D10 / D11。
 *
 * 本文件对 CodingAgent 声明的**接口契约**（计划未钉死方法名，此处固定，落地请对齐）：
 * - `VideoColumnLearningMaterialService#getLearningMaterials(columnId: number, userId: string)`
 *     管理端读：`{ enabled, list: [{ materialId, title, originalFilename, fileSize,
 *     fileUrl, sortOrder, invalid }] }`；按 sort_order 升序；失效行**不**过滤。
 * - `#saveLearningMaterials(columnId, userId, materialIds: string[])`
 *     管理端全量替换：数组顺序即 sort_order(1..n)，重复 id 去重，`[]` 清空；事务内先删后插。
 * - `#setLearningMaterialEnabled(columnId, userId, enabled: boolean)`
 *     写 `video_column.learning_material_enabled`。
 * - `#getWatchLearningMaterials(rid: string, vid?: string)`
 *     观看端合并：过滤 `material.status='success'`；`learning_material_enabled=0` 时不返回
 *     `source='column'` 条目（video 条目不受开关影响）；视频级 pdf 在前，专栏资料按 sort_order
 *     在后；`vid` 缺省只返回专栏资料。
 *
 * 依赖以仓库既有 video-column-anti-record.service.spec.ts 的 TestingModule 写法为准；
 * owner 判定沿用 `classifyService.getUserIdByClassifyId(columnId)`（columnId = classifyId）。
 * 实现落地前为红。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, getMetadataArgsStorage } from 'typeorm';

// @RedisCache / deleteRedisCache 会连 Redis：mock 掉 initRedis（命中判定 / 写缓存 / 删缓存）。
// 沿用 share-page-footer.service.spec.ts 写法。
jest.mock('../common/initRedis', () => {
  const redis = {
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    disconnect: jest.fn(),
    status: 'ready' as const,
  };
  return { __esModule: true, default: jest.fn().mockResolvedValue(redis) };
});

import { VideoColumnLearningMaterialService } from './video-column-learning-material.service';
import { VideoColumnLearningMaterial } from './entities/video-column-learning-material.entity';
import { VideoColumn } from './entities/video-column.entity';
import { Material, MaterialType } from '../material/entity/material.entity';
import {
  ClassifyVideo,
  VideoSetting,
} from '../video/entity/video_setting.entity';
import { ClassifyService } from '../video/classify.service';
import { VideoService } from '../video/video.service';
import { MaterialService } from '../material/material.service';
import initRedis from '../common/initRedis';
import { COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE } from '../common/redisStaticVal';

const OWNER = 'user-1';
const RID = 'abcd1234';
const COLUMN_ID = 1;
const VID = 'v1234567801';

interface MaterialFixture {
  materialId: string;
  userid: string;
  type: MaterialType;
  status: string;
  title: string;
  originalFilename: string;
  fileSize: number;
  fileUrl: string;
  lmodify?: Date;
}

const material = (over: Partial<MaterialFixture> = {}): MaterialFixture => ({
  materialId: 'm1',
  userid: OWNER,
  type: MaterialType.PDF,
  status: 'success',
  title: '第一章课件',
  originalFilename: 'ch1.pdf',
  fileSize: 1048576,
  fileUrl: 'https://cdn.example.com/ch1.pdf',
  ...over,
});

describe('VideoColumnLearningMaterialService (PQYO-23574)', () => {
  let service: VideoColumnLearningMaterialService;
  let moduleRef: TestingModule;

  let materials: MaterialFixture[];
  let bindings: Array<{ materialId: string; sortOrder: number }>;
  let transactionWrites: Array<Record<string, unknown>>;
  let transactionDeleteCalls: unknown[];
  let updateCalls: unknown[];

  let materialRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
  };
  let learningMaterialRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
    update: jest.Mock;
    createQueryBuilder: jest.Mock;
    manager: unknown;
  };
  let videoColumnRepo: {
    findOne: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  let videoSettingRepo: { findOne: jest.Mock };
  let classifyService: { getUserIdByClassifyId: jest.Mock };
  /** 专栏关联视频 vid 列表（枚举失效用） */
  let columnVideoIds: string[];

  /** 尽量兼容 In(...) / 数组 / 单值 三种 where 写法 */
  const idFilter = (value: unknown): string[] => {
    if (value && typeof value === 'object' && 'value' in (value as object)) {
      const inner = (value as { value: unknown }).value;
      return Array.isArray(inner) ? (inner as string[]) : [String(inner)];
    }
    if (Array.isArray(value)) return value as string[];
    return value === undefined || value === null ? [] : [String(value)];
  };

  const readBindings = (where?: Record<string, unknown>) => {
    const columnId = where?.columnId as number | undefined;
    const rows = bindings
      .filter((b) => columnId === undefined || columnId === COLUMN_ID)
      .map((b) => ({ ...b, columnId: COLUMN_ID }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return rows;
  };

  beforeEach(async () => {
    materials = [material()];
    bindings = [{ materialId: 'm1', sortOrder: 1 }];
    transactionWrites = [];
    transactionDeleteCalls = [];
    updateCalls = [];

    const recordWrites = (payload: unknown) => {
      const rows = Array.isArray(payload) ? payload : [payload];
      rows.forEach((row) => {
        if (row && typeof row === 'object') {
          transactionWrites.push(row as Record<string, unknown>);
        }
      });
    };

    const manager = {
      create: jest.fn((_entity: unknown, payload: unknown) => payload),
      save: jest.fn((_entity: unknown, payload: any) => {
        recordWrites(payload);
        const rows = Array.isArray(payload) ? payload : [payload];
        bindings = rows.map((r) => ({
          materialId: r.materialId,
          sortOrder: Number(r.sortOrder),
        }));
        return Promise.resolve(payload);
      }),
      insert: jest.fn((_entity: unknown, payload: any) => {
        recordWrites(payload);
        const rows = Array.isArray(payload) ? payload : [payload];
        bindings = rows.map((r) => ({
          materialId: r.materialId,
          sortOrder: Number(r.sortOrder),
        }));
        return Promise.resolve({ identifiers: [] });
      }),
      delete: jest.fn((_entity: unknown, criteria: unknown) => {
        transactionDeleteCalls.push(criteria);
        bindings = [];
        return Promise.resolve({ affected: 1 });
      }),
      remove: jest.fn((payload: any) => {
        transactionDeleteCalls.push(payload);
        bindings = [];
        return Promise.resolve(payload);
      }),
      find: jest.fn((_entity: unknown, opts: any) =>
        Promise.resolve(readBindings(opts?.where)),
      ),
      findOne: jest.fn(),
      update: jest.fn((_entity: unknown, criteria: unknown, patch: unknown) => {
        updateCalls.push({ criteria, patch });
        return Promise.resolve({ affected: 1 });
      }),
      createQueryBuilder: jest.fn(() => ({
        delete: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn(() => {
          transactionDeleteCalls.push('qb-delete');
          bindings = [];
          return Promise.resolve({ affected: 1 });
        }),
      })),
    };

    const matchMaterials = (opts: any) => {
      const where = opts?.where ?? {};
      const ids = where.materialId !== undefined ? idFilter(where.materialId) : null;
      return materials.filter(
        (m) =>
          (!ids || ids.includes(m.materialId)) &&
          (!where.userid || m.userid === where.userid) &&
          (!where.type || m.type === where.type) &&
          (!where.status || m.status === where.status),
      );
    };

    materialRepo = {
      find: jest.fn((opts: any) => Promise.resolve(matchMaterials(opts))),
      findOne: jest.fn((opts: any) =>
        Promise.resolve(matchMaterials(opts)[0] ?? null),
      ),
      save: jest.fn(),
    };

    learningMaterialRepo = {
      find: jest.fn((opts: any) => Promise.resolve(readBindings(opts?.where))),
      findOne: jest.fn(),
      save: jest.fn((payload: any) => {
        const rows = Array.isArray(payload) ? payload : [payload];
        bindings = rows.map((r) => ({
          materialId: r.materialId,
          sortOrder: Number(r.sortOrder),
        }));
        return Promise.resolve(payload);
      }),
      delete: jest.fn((criteria: unknown) => {
        transactionDeleteCalls.push(criteria);
        bindings = [];
        return Promise.resolve({ affected: 1 });
      }),
      update: jest.fn((criteria: unknown, patch: unknown) => {
        updateCalls.push({ criteria, patch });
        return Promise.resolve({ affected: 1 });
      }),
      manager,
      createQueryBuilder: jest.fn(() => ({
        leftJoin: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn(() => Promise.resolve(readBindings())),
        getRawMany: jest.fn(() => Promise.resolve(readBindings())),
      })),
    };

    videoColumnRepo = {
      findOne: jest.fn().mockResolvedValue({
        columnId: COLUMN_ID,
        rid: RID,
        learningMaterialEnabled: true,
        classify: { user: { userId: OWNER } },
      } as unknown as VideoColumn),
      save: jest.fn((payload: any) => Promise.resolve(payload)),
      update: jest.fn((criteria: unknown, patch: unknown) => {
        updateCalls.push({ criteria, patch });
        return Promise.resolve({ affected: 1 });
      }),
    };

    videoSettingRepo = {
      findOne: jest.fn().mockResolvedValue({
        video_pool_id: VID,
        pdf_material_id: 'm-video',
      } as unknown as VideoSetting),
    };

    classifyService = {
      getUserIdByClassifyId: jest.fn().mockResolvedValue(OWNER),
    };

    // 专栏关联视频枚举（clearWatchLearningMaterialCache 用）：只返回 video_pool_id
    columnVideoIds = ['v-col-1', 'v-col-2'];
    const classifyVideoRepo = {
      createQueryBuilder: jest.fn(() => ({
        innerJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(() =>
          Promise.resolve(columnVideoIds.map((videoPoolId) => ({ videoPoolId }))),
        ),
      })),
    };

    const dataSource = {
      transaction: jest.fn(async (cb: (m: unknown) => Promise<unknown>) =>
        cb(manager),
      ),
      manager,
      getRepository: jest.fn((entity: unknown) =>
        entity === ClassifyVideo ? classifyVideoRepo : learningMaterialRepo,
      ),
    } as unknown as DataSource;

    moduleRef = await Test.createTestingModule({
      providers: [
        VideoColumnLearningMaterialService,
        {
          provide: getRepositoryToken(VideoColumnLearningMaterial, 'default'),
          useValue: learningMaterialRepo,
        },
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: videoColumnRepo,
        },
        {
          provide: getRepositoryToken(VideoSetting, 'default'),
          useValue: videoSettingRepo,
        },
        {
          provide: getRepositoryToken(Material, 'polyv'),
          useValue: materialRepo,
        },
        { provide: getDataSourceToken('default'), useValue: dataSource },
        { provide: ClassifyService, useValue: classifyService },
        {
          provide: VideoService,
          useValue: { getVideoInfo: jest.fn() },
        },
        {
          provide: MaterialService,
          useValue: {
            getPdfMaterialMapByIds: jest.fn((_userId: string, ids: string[]) => {
              const map = new Map<string, unknown>();
              materials
                .filter((m) => ids.includes(m.materialId))
                .forEach((m) => map.set(m.materialId, m));
              return Promise.resolve(map);
            }),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(VideoColumnLearningMaterialService);

    // @RedisCache 用的是模块级单例 redis mock，逐用例复位
    const redis = await initRedis();
    redis.get.mockReset();
    redis.get.mockResolvedValue(null);
    redis.setex.mockReset();
    redis.setex.mockResolvedValue('OK');
    redis.del.mockReset();
    redis.del.mockResolvedValue(1);
  });

  /**
   * 观看端缓存 key：`前缀:rid_vid`，vid 缺省归一为空串 → `前缀:rid_`
   * （不再出现 `前缀:rid` / `前缀:rid_null` 这类同义异形 key）
   */
  const watchCacheKey = (vid = '') =>
    `${COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE}:${RID}_${vid}`;

  /* ========================= 管理端：保存（全量替换 / 去重 / sort_order） ========================= */

  describe('saveLearningMaterials（§4.3.1 全量替换）', () => {
    beforeEach(() => {
      materials = [
        material({ materialId: 'm1' }),
        material({ materialId: 'm2', title: '第二章课件', originalFilename: 'ch2.pdf' }),
      ];
    });

    it('数组顺序即 sort_order 1..n，且重复 id 去重', async () => {
      const result = await service.saveLearningMaterials(COLUMN_ID, OWNER, [
        'm1',
        'm2',
        'm2',
        'm1',
      ]);

      expect(result.success).toBe(true);
      expect(transactionWrites.map((r) => r.materialId)).toEqual(['m1', 'm2']);
      expect(transactionWrites.map((r) => r.sortOrder)).toEqual([1, 2]);
      // 事务内先删后插 = 全量替换
      expect(transactionDeleteCalls.length).toBeGreaterThan(0);
    });

    it('空数组表示清空（删除全部，不插入）', async () => {
      const result = await service.saveLearningMaterials(COLUMN_ID, OWNER, []);

      expect(result.success).toBe(true);
      expect(transactionDeleteCalls.length).toBeGreaterThan(0);
      expect(transactionWrites).toHaveLength(0);
    });

    it('非本用户素材 → fail（不落库）', async () => {
      materials = [material({ materialId: 'm1', userid: 'other-user' })];

      const result = await service.saveLearningMaterials(COLUMN_ID, OWNER, ['m1']);

      expect(result.success).toBe(false);
      expect(transactionWrites).toHaveLength(0);
    });

    it('非 pdf 素材 → fail', async () => {
      materials = [material({ materialId: 'm1', type: MaterialType.IMAGE })];

      const result = await service.saveLearningMaterials(COLUMN_ID, OWNER, ['m1']);

      expect(result.success).toBe(false);
      expect(transactionWrites).toHaveLength(0);
    });

    it('非 success 素材 → fail', async () => {
      materials = [material({ materialId: 'm1', status: 'deleted' })];

      const result = await service.saveLearningMaterials(COLUMN_ID, OWNER, ['m1']);

      expect(result.success).toBe(false);
      expect(transactionWrites).toHaveLength(0);
    });

    it('专栏不属于当前用户 → fail', async () => {
      classifyService.getUserIdByClassifyId.mockResolvedValue('other-user');
      videoColumnRepo.findOne.mockResolvedValue({
        columnId: COLUMN_ID,
        rid: RID,
        learningMaterialEnabled: true,
        classify: { user: { userId: 'other-user' } },
      } as unknown as VideoColumn);

      const result = await service.saveLearningMaterials(COLUMN_ID, OWNER, ['m1']);

      expect(result.success).toBe(false);
      expect(transactionWrites).toHaveLength(0);
    });

    it('保存成功后精确清掉该专栏的观看端缓存（vid 缺省 + 每个视频 vid，无扫描）', async () => {
      await service.saveLearningMaterials(COLUMN_ID, OWNER, ['m1']);

      const redis = await initRedis();
      expect(redis.del).toHaveBeenCalledWith(
        watchCacheKey(),
        ...columnVideoIds.map((vid) => watchCacheKey(vid)),
      );
    });
  });

  /* ===================== 管理端：查询（sort 升序 + 失效标记但不过滤） ===================== */

  describe('getLearningMaterials（§4.3.1 / D11 管理端）', () => {
    it('按 sort_order 升序返回，并带出 enabled', async () => {
      bindings = [
        { materialId: 'm2', sortOrder: 2 },
        { materialId: 'm1', sortOrder: 1 },
      ];
      materials = [material({ materialId: 'm1' }), material({ materialId: 'm2' })];

      const result = await service.getLearningMaterials(COLUMN_ID, OWNER);

      expect(result.success).toBe(true);
      expect(result.data?.enabled).toBe(true);
      expect(result.data?.list.map((r) => r.materialId)).toEqual(['m1', 'm2']);
      expect(result.data?.list.map((r) => r.sortOrder)).toEqual([1, 2]);
      expect(result.data?.list[0].fileSize).toBe(1048576);
      expect(result.data?.list[0].invalid).toBe(false);
    });

    it('失效素材（软删 / 查不到）标记 invalid=true 且**不**过滤', async () => {
      bindings = [
        { materialId: 'm1', sortOrder: 1 },
        { materialId: 'm-deleted', sortOrder: 2 },
        { materialId: 'm-gone', sortOrder: 3 },
      ];
      materials = [
        material({ materialId: 'm1' }),
        material({ materialId: 'm-deleted', status: 'deleted' }),
      ];

      const result = await service.getLearningMaterials(COLUMN_ID, OWNER);

      const list = result.data?.list ?? [];
      expect(list).toHaveLength(3);
      expect(list.find((r) => r.materialId === 'm1')?.invalid).toBe(false);
      expect(list.find((r) => r.materialId === 'm-deleted')?.invalid).toBe(true);
      expect(list.find((r) => r.materialId === 'm-gone')?.invalid).toBe(true);
    });
  });

  /* ============================ 管理端：显示开关（§4.3.1） ============================ */

  describe('setLearningMaterialEnabled（§4.3.1 / D10）', () => {
    it('写入 video_column.learning_material_enabled', async () => {
      const result = await service.setLearningMaterialEnabled(COLUMN_ID, OWNER, false);

      expect(result.success).toBe(true);
      const patch = updateCalls.find(
        (c) => (c as any).patch?.learningMaterialEnabled !== undefined,
      ) as any;
      // 应写 learningMaterialEnabled 列
      expect(patch).toBeTruthy();
      expect(patch.patch.learningMaterialEnabled).toBe(false);
      expect(patch.criteria.columnId).toBe(COLUMN_ID);
    });

    it('专栏不属于当前用户 → fail', async () => {
      classifyService.getUserIdByClassifyId.mockResolvedValue('other-user');
      videoColumnRepo.findOne.mockResolvedValue({
        columnId: COLUMN_ID,
        rid: RID,
        learningMaterialEnabled: true,
        classify: { user: { userId: 'other-user' } },
      } as unknown as VideoColumn);

      const result = await service.setLearningMaterialEnabled(COLUMN_ID, OWNER, true);

      expect(result.success).toBe(false);
    });

    it('切换开关后精确清掉该专栏的观看端缓存（否则关闭开关观看页仍读旧列表）', async () => {
      await service.setLearningMaterialEnabled(COLUMN_ID, OWNER, false);

      const redis = await initRedis();
      expect(redis.del).toHaveBeenCalledWith(
        watchCacheKey(),
        ...columnVideoIds.map((vid) => watchCacheKey(vid)),
      );
    });

    it('专栏没有视频时也会清掉 vid 缺省形态的 key', async () => {
      columnVideoIds = [];

      await service.setLearningMaterialEnabled(COLUMN_ID, OWNER, false);

      const redis = await initRedis();
      expect(redis.del).toHaveBeenCalledWith(watchCacheKey());
    });

    it('缓存清理失败不阻断写入（只记日志，避免「库已改但接口报错」）', async () => {
      const redis = await initRedis();
      redis.del.mockRejectedValueOnce(new Error('redis down'));

      const result = await service.setLearningMaterialEnabled(
        COLUMN_ID,
        OWNER,
        false,
      );

      expect(result.success).toBe(true);
      expect(result.data?.enabled).toBe(false);
      const patch = updateCalls.find(
        (c) => (c as any).patch?.learningMaterialEnabled !== undefined,
      ) as any;
      expect(patch.patch.learningMaterialEnabled).toBe(false);
    });

    it('实体声明 learning_material_enabled 为 boolean（否则 ORM 回填 0/1，开关判断恒为开）', () => {
      // 回归背景：声明成 tinyint 时 TypeORM 回填的是数字 0/1（非 boolean），
      // service 侧 `!== false` 恒为真 → 关闭开关不生效（专栏观看页仍展示学习资料）。
      const declared = getMetadataArgsStorage().columns.find(
        (c) =>
          c.target === VideoColumn &&
          c.propertyName === 'learningMaterialEnabled',
      );

      expect(declared?.options.type).toBe('boolean');
    });
  });

  /* ============ 观看端缓存失效（D17：抽共享纯函数后 key 形态不变） ============ */

  describe('clearWatchLearningMaterialCache（D17 共享纯函数）', () => {
    it('委派共享纯函数后仍按 `前缀:rid_` + `前缀:rid_<vid>` 精确失效（key 形态不许变，无扫描）', async () => {
      await service.clearWatchLearningMaterialCache({
        rid: RID,
        columnId: COLUMN_ID,
      } as unknown as VideoColumn);

      const redis = await initRedis();
      expect(redis.del).toHaveBeenCalledWith(
        watchCacheKey(),
        ...columnVideoIds.map((vid) => watchCacheKey(vid)),
      );
    });

    it('专栏没有视频时只清 vid 缺省形态的 key', async () => {
      columnVideoIds = [];

      await service.clearWatchLearningMaterialCache({
        rid: RID,
        columnId: COLUMN_ID,
      } as unknown as VideoColumn);

      const redis = await initRedis();
      expect(redis.del).toHaveBeenCalledWith(watchCacheKey());
    });
  });

  /* ============================ 观看端：合并 / 过滤 / 排序 ============================ */

  describe('getWatchLearningMaterials（§4.3.2 / D1 / D7）', () => {
    beforeEach(() => {
      materials = [
        material({ materialId: 'm-video', title: '视频课件', fileSize: 2048 }),
        material({ materialId: 'm-col1', title: '专栏资料1' }),
        material({ materialId: 'm-col2', title: '专栏资料2' }),
        material({ materialId: 'm-deleted', status: 'deleted', title: '已删资料' }),
      ];
      bindings = [
        { materialId: 'm-col1', sortOrder: 1 },
        { materialId: 'm-deleted', sortOrder: 2 },
        { materialId: 'm-col2', sortOrder: 3 },
      ];
      videoColumnRepo.findOne.mockResolvedValue({
        columnId: COLUMN_ID,
        rid: RID,
        learningMaterialEnabled: true,
        classify: { user: { userId: OWNER } },
      } as unknown as VideoColumn);
      videoSettingRepo.findOne.mockResolvedValue({
        video_pool_id: VID,
        pdf_material_id: 'm-video',
      } as unknown as VideoSetting);
    });

    it('vid 命中：视频级在前，专栏资料按 sort_order 在后；过滤非 success', async () => {
      const result = await service.getWatchLearningMaterials(RID, VID);

      expect(result.success).toBe(true);
      expect(result.data?.enabled).toBe(true);
      const list = result.data?.list ?? [];
      expect(list.map((r) => r.source)).toEqual(['video', 'column', 'column']);
      expect(list.map((r) => r.materialId)).toEqual(['m-video', 'm-col1', 'm-col2']);
      expect(list.some((r) => r.materialId === 'm-deleted')).toBe(false);
      for (const item of list) {
        expect(typeof item.fileUrl).toBe('string');
        expect(item.title).toBeTruthy();
      }
    });

    it('fileUrl 带上修改时间，替换后浏览器不会继续打开旧 PDF', async () => {
      const modifiedAt = new Date('2026-10-16T02:55:20.000Z');
      materials = materials.map((item) =>
        item.materialId === 'm-col1' ? { ...item, lmodify: modifiedAt } : item,
      );

      const result = await service.getWatchLearningMaterials(RID);
      const item = result.data?.list.find((row) => row.materialId === 'm-col1');

      expect(item?.fileUrl).toBe(
        `https://cdn.example.com/ch1.pdf?v=${modifiedAt.getTime()}`,
      );
    });

    it('enabled=false：不返回专栏条目，video 条目不收开关影响（D1）', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        columnId: COLUMN_ID,
        rid: RID,
        learningMaterialEnabled: false,
      } as unknown as VideoColumn);

      const result = await service.getWatchLearningMaterials(RID, VID);

      expect(result.data?.enabled).toBe(false);
      expect(result.data?.list.map((r) => r.source)).toEqual(['video']);
    });

    it('enabled=false 且无视频级 PDF → 空列表（观看页走空态）', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        columnId: COLUMN_ID,
        rid: RID,
        learningMaterialEnabled: false,
      } as unknown as VideoColumn);
      videoSettingRepo.findOne.mockResolvedValue({
        video_pool_id: VID,
        pdf_material_id: null,
      } as unknown as VideoSetting);

      const result = await service.getWatchLearningMaterials(RID, VID);

      expect(result.data?.list).toEqual([]);
    });

    it('vid 缺省：只返回专栏资料（专栏页无视频上下文，D9）', async () => {
      const result = await service.getWatchLearningMaterials(RID);

      const list = result.data?.list ?? [];
      expect(list.map((r) => r.materialId)).toEqual(['m-col1', 'm-col2']);
      expect(list.every((r) => r.source === 'column')).toBe(true);
    });

    it('专栏不存在 / 已软删资料不进列表', async () => {
      bindings = [{ materialId: 'm-deleted', sortOrder: 1 }];

      const result = await service.getWatchLearningMaterials(RID, VID);

      const list = result.data?.list ?? [];
      expect(list.map((r) => r.materialId)).not.toContain('m-deleted');
    });

    it('首次读取回写缓存：专栏页/播放页各一把 key，且 vid 缺省的两种调用只产生同一把', async () => {
      const redis = await initRedis();

      await service.getWatchLearningMaterials(RID, VID);
      // 「不传 vid」与「传 undefined」必须命中同一把 key（否则失效会漏删）
      await service.getWatchLearningMaterials(RID);
      await service.getWatchLearningMaterials(RID, undefined);

      expect(redis.get).toHaveBeenCalledWith(watchCacheKey(VID));
      expect(redis.get).toHaveBeenCalledWith(watchCacheKey());
      expect(redis.setex).toHaveBeenCalledWith(
        watchCacheKey(VID),
        300,
        expect.any(String),
      );
      expect(redis.setex).toHaveBeenCalledWith(
        watchCacheKey(),
        300,
        expect.any(String),
      );
      // 只出现这两把 key，不存在 `前缀:rid` / `前缀:rid_null` 之类同义异形
      expect(
        Array.from(new Set(redis.get.mock.calls.map((c) => c[0]))).sort(),
      ).toEqual([watchCacheKey(), watchCacheKey(VID)].sort());
    });

    it('命中缓存时直接返回缓存对象，不再查库', async () => {
      const redis = await initRedis();
      const cached = {
        status: 'success',
        message: '获取学习资料成功',
        statusCode: 200,
        success: true,
        data: {
          enabled: true,
          list: [
            {
              materialId: 'm-cached',
              title: '缓存里的资料',
              fileSize: 1024,
              fileUrl: 'https://cdn.example.com/cached.pdf',
              source: 'column',
            },
          ],
        },
      };
      redis.get.mockResolvedValue(
        JSON.stringify({ cached: true, result: cached }),
      );

      const result = await service.getWatchLearningMaterials(RID, VID);

      expect(result).toEqual(cached);
      expect(videoColumnRepo.findOne).not.toHaveBeenCalled();
      expect(learningMaterialRepo.find).not.toHaveBeenCalled();
      expect(redis.setex).not.toHaveBeenCalled();
    });
  });
});
