/**
 * #23526 run2 验收契约测试 —— `updateMaterial`（`PUT /material/:materialId`）改名的唯一化与边界。
 *
 * 契约来源：docs/execution-plan.md 第 2 轮 §2/§3/§4 + CONTEXT.md D8/D9/D10（唯一真源）
 *   - D10：手动改名遇到重名 → **自动唯一化（加序号）**，与上传/替换同口径（generateUniqueTitle）；
 *   - 唯一化口径：同账号 + 同类型 + status != deleted + title Like(base%)，且**排除自身 materialId**；
 *   - 边界：title 未传 / 与当前相同 → 不动；trim 后为空 → `fail('素材名称不能为空')`；
 *   - 改名成功仍清素材预览页缓存（上一轮已实现，不得回归）。
 *
 * 说明：`getExistingItems` 由 `materialRepository.find({ where })` 承载（对齐上传/建视频素材路径）；
 * 本文件用一个忠实模拟 TypeORM `where` 的假仓储来验证**行为**，不锁具体查询字符串。
 */
jest.mock('../common/initLogger', () => ({
  outputLogger: {
    error: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
  },
}));

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MaterialService } from './material.service';
import { Material, MaterialType } from './entity/material.entity';
import { MaterialGroup } from './entity/material-group.entity';
import { MaterialReplaceLog } from './entity/material-replace-log.entity';
import { CcUser } from '../user/entity/cc-user.entity';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { SpaceStatService } from '../java-service/space-stat/space-stat.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { CensorService } from '../censor/censor.service';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';

const USER = 'cc-user-1';
const OTHER_USER = 'cc-user-2';
const MID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const THIRD = '33333333-3333-4333-8333-333333333333';

const buildMaterial = (over: Partial<Material> = {}): Material =>
  ({
    materialId: MID,
    userid: USER,
    type: MaterialType.PDF,
    title: '原标题',
    originalFilename: 'old.pdf',
    fileSize: 100,
    fileUrl: 'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/a.pdf',
    mimeType: 'application/pdf',
    status: 'success',
    group_id: 3,
    videoPoolId: null,
    ptime: new Date('2026-01-01T00:00:00Z'),
    lmodify: new Date('2026-01-01T00:00:00Z'),
    ...over,
  }) as Material;

interface MaterialTitleRow {
  materialId: string;
  userid: string;
  type: string;
  status: string;
  title: string;
}

const titleRow = (
  materialId: string,
  userid: string,
  type: MaterialType,
  status: string,
  title: string,
): MaterialTitleRow => ({ materialId, userid, type, status, title });

/** 忠实模拟 `materialRepository.find({ where })`（含 TypeORM 的 Not / Like FindOperator） */
const createTitleStore = (rows: MaterialTitleRow[]) => {
  const matchCondition = (value: unknown, cond: unknown): boolean => {
    if (cond && typeof cond === 'object' && '_type' in cond) {
      const op = (cond as { _type: string })._type;
      const expected = (cond as { _value: unknown })._value;
      if (op === 'not') return String(value) !== String(expected);
      if (op === 'like') {
        const core = String(expected).replace(/^%/, '').replace(/%$/, '');
        return String(value ?? '').includes(core);
      }
      if (op === 'in') return (expected as unknown[]).includes(value);
      if (op === 'isNull') return value === null || value === undefined;
      return value === expected;
    }
    return value === cond;
  };

  return (options?: { where?: Record<string, unknown>; select?: string[] }) => {
    const where = options?.where ?? {};
    const keys = Object.keys(where);
    return rows
      .filter((row) =>
        keys.every((key) =>
          matchCondition(
            (row as unknown as Record<string, unknown>)[key],
            where[key],
          ),
        ),
      )
      .map((row) => {
        if (Array.isArray(options?.select)) {
          return options!.select!.reduce<Record<string, unknown>>(
            (acc, key) => ({
              ...acc,
              [key]: (row as Record<string, unknown>)[key],
            }),
            {},
          );
        }
        return { ...row };
      });
  };
};

describe('MaterialService.updateMaterial：改名唯一化与边界（D8/D10）', () => {
  let service: MaterialService;
  let materialRepository: Record<string, jest.Mock>;
  let watchCdnPurgeService: { purgeMaterialPages: jest.Mock };

  beforeEach(async () => {
    materialRepository = {
      findOne: jest.fn().mockResolvedValue(buildMaterial()),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(async (entity: unknown) => entity),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((entity: unknown) => entity),
      createQueryBuilder: jest.fn(),
    };
    watchCdnPurgeService = {
      purgeMaterialPages: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialService,
        {
          provide: getRepositoryToken(Material, 'polyv'),
          useValue: materialRepository,
        },
        {
          provide: getRepositoryToken(MaterialGroup, 'polyv'),
          useValue: { findOne: jest.fn(), find: jest.fn() },
        },
        {
          provide: getRepositoryToken(MaterialReplaceLog, 'polyv'),
          useValue: { save: jest.fn(), insert: jest.fn() },
        },
        {
          provide: getRepositoryToken(CcUser, 'polyv'),
          useValue: { findOne: jest.fn(), find: jest.fn() },
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: { get: jest.fn(), set: jest.fn(), zrem: jest.fn(), zadd: jest.fn() },
        },
        {
          provide: UserResourceAvailableService,
          useValue: { getSpaceItemState: jest.fn() },
        },
        {
          provide: SpaceStatService,
          useValue: { updateDiskspace: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: MaterialCdnService,
          useValue: { enqueue: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: CensorService,
          useValue: { pornIdentify: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: AliOssService,
          useValue: { replaceObject: jest.fn(), delete: jest.fn() },
        },
        {
          provide: CacheManagerService,
          useValue: { clearResourceItemStateCache: jest.fn() },
        },
        { provide: WatchCdnPurgeService, useValue: watchCdnPurgeService },
      ],
    }).compile();

    service = module.get(MaterialService);
  });

  /** 让素材表「已有」若干同名标题，findOne 返回被改名的自身素材 */
  const setupMaterial = (
    self: Partial<Material>,
    rows: MaterialTitleRow[] = [],
  ): Material => {
    const material = buildMaterial(self);
    materialRepository.findOne.mockResolvedValue(material);
    materialRepository.find.mockImplementation(
      createTitleStore([
        titleRow(
          MID,
          USER,
          MaterialType.PDF,
          'success',
          String(material.title),
        ),
        ...rows,
      ]),
    );
    return material;
  };

  /** 落库后的 title：兼容 save(entity) 与 update(criteria, payload) 两种写法 */
  const storedTitle = (): unknown => {
    const saved = materialRepository.save.mock.calls[0]?.[0];
    if (saved && typeof saved === 'object') {
      return (saved as Material).title;
    }
    const updated = materialRepository.update.mock.calls[0]?.[1];
    if (updated && typeof updated === 'object') {
      return (updated as Record<string, unknown>).title;
    }
    return undefined;
  };

  it('无冲突改名：title = 新名，并清素材预览页缓存（D8）', async () => {
    setupMaterial({ title: '原标题' });

    const result = await service.updateMaterial(MID, USER, {
      title: '新名',
    } as any);

    expect(result.success).toBe(true);
    expect(storedTitle()).toBe('新名');
    expect(watchCdnPurgeService.purgeMaterialPages).toHaveBeenCalledTimes(1);
    expect(watchCdnPurgeService.purgeMaterialPages.mock.calls[0][0]).toEqual([
      { materialId: MID, ccUserId: USER },
    ]);
  });

  it('同账号同类型已存在 b → 自动唯一化 b(1)，改名不失败（D10）', async () => {
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b'),
    ]);

    const result = await service.updateMaterial(MID, USER, {
      title: 'b',
    } as any);

    expect(result.success).toBe(true);
    expect(storedTitle()).toBe('b(1)');
  });

  it('同账号同类型已存在 b 与 b(1) → b(2)', async () => {
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b'),
      titleRow(THIRD, USER, MaterialType.PDF, 'success', 'b(1)'),
    ]);

    await service.updateMaterial(MID, USER, { title: 'b' } as any);

    expect(storedTitle()).toBe('b(2)');
  });

  it('改成与当前 title 相同的名字（b → b）→ 不加序号、不清缓存（排除自身 materialId）', async () => {
    setupMaterial({ title: 'b' });

    const result = await service.updateMaterial(MID, USER, {
      title: 'b',
    } as any);

    expect(result.success).toBe(true);
    const title = storedTitle();
    expect(title === undefined || title === 'b').toBe(true);
    expect(title).not.toBe('b(1)');
    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });

  it('当前 title 是 b(1)、改成 b → 回到 b（自身不计入候选）', async () => {
    setupMaterial({ title: 'b(1)' });

    await service.updateMaterial(MID, USER, { title: 'b' } as any);

    expect(storedTitle()).toBe('b');
  });

  it('title 前后空白 → trim 后参与唯一化与保存', async () => {
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b'),
    ]);

    await service.updateMaterial(MID, USER, { title: '  b  ' } as any);

    expect(storedTitle()).toBe('b(1)');
  });

  it('trim 后为空 → fail(素材名称不能为空)，不落库、不清缓存', async () => {
    setupMaterial({ title: '原标题' });

    const result = await service.updateMaterial(MID, USER, {
      title: '   ',
    } as any);

    expect(result.success).toBe(false);
    expect(String(result.message)).toContain('素材名称不能为空');
    expect(materialRepository.save).not.toHaveBeenCalled();
    expect(materialRepository.update).not.toHaveBeenCalled();
    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });

  it('未传 title（只改 describ）→ 不动 title、不唯一化、不清预览页缓存', async () => {
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, USER, MaterialType.PDF, 'success', '原标题'),
    ]);

    const result = await service.updateMaterial(MID, USER, {
      describ: '新描述',
    } as any);

    expect(result.success).toBe(true);
    const title = storedTitle();
    expect(title === undefined || title === '原标题').toBe(true);
    expect(title).not.toBe('原标题(1)');
    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });

  it('唯一化只算同账号 + 同类型 + 未删除：别人 / 别类型 / 已删除的同名都不参与', async () => {
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, OTHER_USER, MaterialType.PDF, 'success', 'b'),
      titleRow(THIRD, USER, MaterialType.IMAGE, 'success', 'b'),
      titleRow(
        '44444444-4444-4444-8444-444444444444',
        USER,
        MaterialType.PDF,
        'deleted',
        'b',
      ),
    ]);

    await service.updateMaterial(MID, USER, { title: 'b' } as any);

    expect(storedTitle()).toBe('b');
  });

  // M1（评审必须修）：唯一化追加 `(n)` 后最终 title 仍须 ≤ 200（改名 UI 可达）
  it('M1：200 字名称 + 同账号同类型已有同名 → 唯一化后仍 ≤ 200（不得是 203）', async () => {
    const LONG = 'a'.repeat(200);
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, USER, MaterialType.PDF, 'success', LONG),
    ]);

    const result = await service.updateMaterial(MID, USER, {
      title: LONG,
    } as any);

    expect(result.success).toBe(true);
    const title = String(storedTitle());
    expect(title.length).toBeLessThanOrEqual(200);
    expect(title).not.toBe(LONG);
    expect(title.endsWith('(1)')).toBe(true);
  });

  it('M1：未触上限的长名（180 字）+ 同名冲突 → 完整基名 + (1)，不得提前截断', async () => {
    const NEAR = 'b'.repeat(180);
    setupMaterial({ title: '原标题' }, [
      titleRow(OTHER, USER, MaterialType.PDF, 'success', NEAR),
    ]);

    await service.updateMaterial(MID, USER, { title: NEAR } as any);

    expect(storedTitle()).toBe(`${NEAR}(1)`);
  });

  it('素材不存在 / 已删除 → fail 且不落库', async () => {
    materialRepository.findOne.mockResolvedValue(null);

    const result = await service.updateMaterial(MID, USER, {
      title: 'b',
    } as any);

    expect(result.success).toBe(false);
    expect(materialRepository.save).not.toHaveBeenCalled();
  });

  // M1（评审必须修）：唯一化真源本身必须夹到列长，否则所有写 title 路径共用它都会写超
  describe('M1：generateUniqueTitle 的列长夹取（title = varchar(200)，上传/替换/改名共用）', () => {
    it('基名 200 字 + 已有同名 → 结果 ≤ 200 且唯一（为 (n) 后缀预留长度）', async () => {
      const LONG = 'a'.repeat(200);

      const title = await service.generateUniqueTitle({
        baseTitle: LONG,
        getExistingItems: async () => [LONG],
      });

      expect(title.length).toBeLessThanOrEqual(200);
      expect(title).not.toBe(LONG);
      expect(title.endsWith('(1)')).toBe(true);
    });

    it('基名 255 字（上传 DTO 上限）+ 已有 200 字同名 → 结果 ≤ 200（既有上传路径不再写超）', async () => {
      const title = await service.generateUniqueTitle({
        baseTitle: 'a'.repeat(255),
        getExistingItems: async () => ['a'.repeat(200)],
      });

      expect(title.length).toBeLessThanOrEqual(200);
    });

    it('无冲突的 200 字基名 → 结果就是 200 字，不截断', async () => {
      const LONG = 'a'.repeat(200);

      const title = await service.generateUniqueTitle({
        baseTitle: LONG,
        getExistingItems: async () => [],
      });

      expect(title).toBe(LONG);
    });
  });
});
