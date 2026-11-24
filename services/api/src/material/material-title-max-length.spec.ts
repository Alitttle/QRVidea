/**
 * R2-M1 验收契约测试 —— 素材名称「列长夹取点」与「唯一化查询前缀」必须同源。
 *
 * 契约来源：docs/execution-plan.md 末尾「### R2-M1 追踪（2026-10-09，Operator 圈定）」（唯一真源）。
 *
 * 背景（上一轮 M1 之后）：
 *   - `material.title` 是 varchar(200)，`generateUniqueTitle` 内部已把基名夹到 200、
 *     并按 `(n)` 后缀预留长度（既有断言见 material.service.replace.spec.ts /
 *     material.service.update-title.spec.ts，不得弱化）；
 *   - 但各调用方的查重查询仍用**未夹取**的原始基名拼 `Like(baseTitle%)`：
 *     基名 ≥ 201 时（上传旧 DTO 上限 255 可达），`Like('a…255%')` 匹配不到已存在的
 *     正好 200 字（= 夹取后的结果）的行 → 候选集为空 → 生成结果与既有行**重名**，
 *     且写库时正好是列长上限、不会被数据库截断报错拦下。
 *
 * 本轮验收：
 *   - 唯一化用于查重的 `Base` 必须与 `generateUniqueTitle` 内部夹取后的基名同源；
 *   - 覆盖 material 的三个调用路径：**上传 create**（`uploadMaterial`）、
 *     **替换**（`replaceMaterialSuccess`）、**改名**（`updateMaterial`）；
 *   - 场景：201–255 字基名 + 同账号同类型已存在正好 200 字的同名行
 *     → 生成结果必须**唯一且 ≤ 200**（不得与既有行重名）。
 *
 * 判定方式：仓储用忠实模拟 TypeORM `Like` / `Not` 的假实现（对齐
 * material.service.update-title.spec.ts 的 `createTitleStore`）：查询前缀不同 →
 * 候选集不同 → 最终标题不同。全部为行为断言，不锁源码/查询字符串。
 *
 * 范围说明：`material_tag.name` 是 varchar(100)，属另一域，本轮（R2-M1）按 Operator
 * 裁决**不动**，故本文件不覆盖 tag 路径。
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
import { UserService } from '../user/user.service';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { SpaceStatManager } from '../resource-check/space-stat-manager.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { CosService } from '../cos/cos.service';
import config from '../config';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';

const USER = 'cc-user-1';
const OTHER_USER = 'cc-user-2';
const MID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const TEMP_KEY = `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-abc123.pdf`;

/** 夹取后的基名（正好等于列长上限）——同时作为「既有重名行」的标题 */
const CLAMPED = 'a'.repeat(200);

const buildMaterial = (over: Partial<Material> = {}): Material =>
  ({
    materialId: MID,
    userid: USER,
    type: MaterialType.PDF,
    title: '原标题',
    originalFilename: 'old.pdf',
    fileSize: 100,
    fileUrl: `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${USER}/uploadmaterial/20260101/${MID}.pdf`,
    mimeType: 'application/pdf',
    status: 'success',
    group_id: null,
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
        // TypeORM Like 的等价语义：包含 `%` 之间的字面量（前缀通配）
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

describe('R2-M1：唯一化查询前缀与夹取后的基名同源（material 三路径）', () => {
  const originalMode = config.deployMode;
  let service: MaterialService;
  let materialRepository: Record<string, jest.Mock>;
  let ccUserRepository: Record<string, jest.Mock>;

  /** 断言落库标题 ≤ 列长、且不与既有行重名 */
  const expectUniqueAndWithinColumn = (
    title: unknown,
    existingTitles: string[],
  ) => {
    const value = String(title);
    expect(value.length).toBeLessThanOrEqual(200);
    expect(existingTitles).not.toContain(value);
  };

  beforeEach(async () => {
    config.deployMode = 'cloud';
    materialRepository = {
      findOne: jest.fn().mockResolvedValue(buildMaterial()),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((entity: unknown) => ({
        ...(entity as Record<string, unknown>),
        materialId: 'new-material-id',
      })),
      save: jest.fn(async (entity: unknown) => entity),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(),
    };
    ccUserRepository = {
      getUserById: jest.fn().mockResolvedValue({ userid: USER }),
      find: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialService,
        { provide: CosService, useValue: {
          replaceMaterialObject: jest.fn().mockResolvedValue(undefined),
          deleteMaterialObject: jest.fn().mockResolvedValue(undefined),
        } },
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
          provide: UserService,
          useValue: ccUserRepository,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            zrem: jest.fn(),
            zadd: jest.fn(),
          },
        },
        {
          provide: UserResourceAvailableService,
          useValue: {
            getSpaceItemStateByUserId: jest.fn().mockResolvedValue({
              getDisplayTotalAvailable: () => 1024 * 1024 * 1024,
              isNoAmountAndOutOfAvailable: () => false,
            }),
          },
        },
        {
          provide: SpaceStatManager,
          useValue: { updateSpaceStat: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: MaterialCdnService,
          useValue: { enqueue: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: AliOssService,
          useValue: {
            replaceObject: jest.fn().mockResolvedValue('copy'),
            headObjectSize: jest.fn().mockResolvedValue(250),
            delete: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: CacheManagerService,
          useValue: { clearResourceItemStateCache: jest.fn() },
        },
        {
          provide: WatchCdnPurgeService,
          useValue: { purgeMaterialPages: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(MaterialService);
  });
  afterEach(() => { config.deployMode = originalMode; });

  // ------------------------------------------------------------------
  // 路径 1：上传 create（`uploadMaterial`，三个路径里唯一可能拿到 201–255 字基名的入口）
  // ------------------------------------------------------------------
  describe('上传 create：`Like(base%)` 前缀必须是夹取后的基名', () => {
    const upload = (title: string) =>
      service.uploadMaterial({
        user: { userid: USER, ccUserId: USER } as never,
        body: {
          materials: [
            {
              title,
              filename: 'a.pdf',
              size: 100,
              type: MaterialType.PDF,
            },
          ],
        } as never,
        ip: '127.0.0.1',
      });

    const createdTitle = (): unknown => {
      const created = materialRepository.create.mock.calls[0]?.[0];
      if (created && typeof created === 'object') {
        return (created as Material).title;
      }
      const saved = materialRepository.save.mock.calls[0]?.[0];
      return saved && typeof saved === 'object'
        ? (saved as Material).title
        : undefined;
    };

    it.each([201, 255])(
      '%i 字 title + 同账号同类型已有正好 200 字同名 → 生成结果唯一且 ≤200',
      async (baseLength) => {
        materialRepository.find.mockImplementation(
          createTitleStore([
            titleRow(OTHER, USER, MaterialType.PDF, 'success', CLAMPED),
          ]),
        );

        const result = await upload('a'.repeat(baseLength));

        expect(result.success).toBe(true);
        expectUniqueAndWithinColumn(createdTitle(), [CLAMPED]);
        // 必须真的走了唯一化（不能直接写回被占用的 200 字名）
        expect(String(createdTitle()).endsWith('(1)')).toBe(true);
      },
    );

    it('对照：短名冲突仍按既有口径唯一化（不提前截断）', async () => {
      materialRepository.find.mockImplementation(
        createTitleStore([
          titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b'),
        ]),
      );

      await upload('b');

      expect(createdTitle()).toBe('b(1)');
    });
  });

  // ------------------------------------------------------------------
  // 路径 2：替换（`replaceMaterialSuccess`，基名来自新文件名去扩展名）
  // ------------------------------------------------------------------
  describe('替换：`Like(base%)` 前缀必须是夹取后的基名', () => {
    const replaceWith = async (options: {
      fileName: string;
      originalFilename?: string;
      rows?: MaterialTitleRow[];
    }) => {
      const self = buildMaterial({
        title: '原标题',
        originalFilename: options.originalFilename ?? '旧名',
      });
      materialRepository.findOne.mockResolvedValue(self);
      materialRepository.find.mockImplementation(
        createTitleStore([
          titleRow(MID, USER, MaterialType.PDF, 'success', String(self.title)),
          ...(options.rows ?? []),
        ]),
      );

      return service.replaceMaterialSuccess(
        MID,
        USER,
        {
          tempKey: TEMP_KEY,
          fileName: options.fileName,
          fileSize: 250,
        } as never,
        { operator: 'sub-user-9', ip: '203.0.113.7' },
      );
    };

    const updatedTitle = (): unknown =>
      (materialRepository.update.mock.calls[0]?.[1] as Record<string, unknown>)
        ?.title;

    it.each([201, 255])(
      '基名 %i 字（fileName ="a"×N + .pdf）+ 已有正好 200 字同名 → 生成结果唯一且 ≤200',
      async (baseLength) => {
        const result = await replaceWith({
          fileName: `${'a'.repeat(baseLength)}.pdf`,
          originalFilename: 'old.pdf',
          rows: [titleRow(OTHER, USER, MaterialType.PDF, 'success', CLAMPED)],
        });

        expect(result.success).toBe(true);
        expectUniqueAndWithinColumn(updatedTitle(), [CLAMPED]);
        expect(String(updatedTitle()).endsWith('(1)')).toBe(true);
      },
    );

    it('对照：短名冲突仍是 base(1)（既有语义不变）', async () => {
      await replaceWith({
        fileName: 'short.pdf',
        rows: [titleRow(OTHER, USER, MaterialType.PDF, 'success', 'short')],
      });

      expect(updatedTitle()).toBe('short(1)');
    });
  });

  // ------------------------------------------------------------------
  // 路径 3：改名（`updateMaterial` / PUT /material/:materialId）
  // ------------------------------------------------------------------
  describe('改名：`Like(base%)` 前缀必须是夹取后的基名', () => {
    const setupMaterial = (rows: MaterialTitleRow[] = []): Material => {
      const material = buildMaterial({ title: '原标题' });
      materialRepository.findOne.mockResolvedValue(material);
      materialRepository.find.mockImplementation(
        createTitleStore([
          titleRow(MID, USER, MaterialType.PDF, 'success', '原标题'),
          ...rows,
        ]),
      );
      return material;
    };

    const storedTitle = (): unknown =>
      (materialRepository.save.mock.calls[0]?.[0] as Material)?.title;

    it.each([201, 255])(
      '%i 字 title + 同账号同类型已有正好 200 字同名 → 生成结果唯一且 ≤200',
      async (baseLength) => {
        setupMaterial([
          titleRow(OTHER, USER, MaterialType.PDF, 'success', CLAMPED),
        ]);

        const result = await service.updateMaterial(MID, USER, {
          title: 'a'.repeat(baseLength),
        } as never);

        expect(result.success).toBe(true);
        expectUniqueAndWithinColumn(storedTitle(), [CLAMPED]);
        expect(String(storedTitle()).endsWith('(1)')).toBe(true);
      },
    );

    it('对照：短名 b + 已有 b → b(1)（既有语义不变）', async () => {
      setupMaterial([titleRow(OTHER, USER, MaterialType.PDF, 'success', 'b')]);

      await service.updateMaterial(MID, USER, { title: 'b' } as never);

      expect(storedTitle()).toBe('b(1)');
    });
  });
});
