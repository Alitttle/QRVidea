/**
 * PQYO-23574 / D18 —— 观看端学习资料缓存失效共享模块的验收测试。
 *
 * 契约来源：docs/execution-plan.md §4.3.4（写路径清单）+ §7.2「素材 → 专栏两路解析」
 * + CONTEXT.md D18（本次补「替换 / 改名 / 删专栏」，并把素材→专栏解析收敛到本模块）。
 *
 * 新增契约（本轮 CodingAgent 实现）：
 *   - `resolveColumnsUsingMaterial(materialId, dataSource)`：解析「用到该素材的专栏」两路
 *     （① 绑定表 `video_column_learning_material ⋈ video_column`；
 *      ② 视频级 PDF `video_setting ⋈ classify_video ⋈ classify ⋈ video_column`），
 *     返回可交给 `clearWatchLearningMaterialCacheForColumns` 的专栏列表。
 *   - `clearWatchLearningMaterialCacheForMaterial(materialId, dataSource)`：解析两路后复用
 *     现有清 key 函数，按精确 key 失效（`前缀:rid_` + 每个 vid 的 `前缀:rid_<vid>`）。
 *
 * 观测方式：**真模块 + 假 DataSource + mock redis**（不 `jest.mock` 本模块）。
 * 理由：本文件的被测对象就是共享模块本身，mock 掉它等于没测；而「两路都解析到、且落到精确 key、
 * 不做前缀扫描」才是对外契约。假 DataSource 按**查询语义**（where 里的字段）分流两路数据，
 * 而不是按实体类 / 查询别名绑定，避免把测试绑死在实现选的查询根实体上
 * （实现从 `video_setting` 或 `classify_video` 起查都应当成立）。
 */
jest.mock('../common/initLogger', () => {
  const logger = { info: jest.fn(), error: jest.fn(), log: jest.fn(), warn: jest.fn(), debug: jest.fn() };
  return { outputLogger: logger, inputLogger: logger };
});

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

import * as watchCache from './watch-learning-material-cache';
import initRedis from '../common/initRedis';
import { COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE } from '../common/redisStaticVal';

/** 绑定表（专栏学习资料）命中的专栏 */
const BINDING_COLUMN = { rid: 'rid-binding', columnId: 101 };
/** 视频级 PDF 命中的专栏 */
const PDF_COLUMN = { rid: 'rid-pdf', columnId: 202 };

const cacheKey = (rid: string, vid = '') =>
  `${COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE}:${rid}_${vid}`;

/**
 * 一路假数据同时带上多种可能的字段/别名形态，避免把测试绑死在实现选的 `select` 别名上：
 * 实现读 `row.rid` / `row.vc_rid` / `row.videoColumn.rid` 任一都能命中。
 */
const columnRow = (column: { rid: string; columnId: number }) => ({
  materialId: 'm-1',
  rid: column.rid,
  columnId: column.columnId,
  vc_rid: column.rid,
  vc_columnId: column.columnId,
  videoColumn: { rid: column.rid, columnId: column.columnId },
});

interface QueryCtx {
  sql: string;
  params: Record<string, unknown>;
}

/** 极简可链式 QueryBuilder：只实现本模块可能用到的调用面，终态按查询语义返回假数据 */
const makeQueryBuilder = (rowsFor: (ctx: QueryCtx) => unknown[]) => {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  const qb: Record<string, unknown> = {};
  const self = () => qb;

  const record = (clause: unknown, p?: unknown) => {
    if (typeof clause === 'string') {
      clauses.push(clause);
    }
    if (p && typeof p === 'object') {
      Object.assign(params, p);
    }
    return qb;
  };

  const terminal = () => Promise.resolve(rowsFor({ sql: clauses.join(' '), params }));

  Object.assign(qb, {
    select: jest.fn(self),
    addSelect: jest.fn(self),
    leftJoin: jest.fn(self),
    innerJoin: jest.fn(self),
    leftJoinAndSelect: jest.fn(self),
    innerJoinAndSelect: jest.fn(self),
    orderBy: jest.fn(self),
    addOrderBy: jest.fn(self),
    groupBy: jest.fn(self),
    addGroupBy: jest.fn(self),
    limit: jest.fn(self),
    offset: jest.fn(self),
    where: jest.fn(record),
    andWhere: jest.fn(record),
    getRawMany: jest.fn(terminal),
    getMany: jest.fn(terminal),
    getRawOne: jest.fn(() => terminal().then((rows) => rows[0] ?? null)),
    getOne: jest.fn(() => terminal().then((rows) => rows[0] ?? null)),
  });
  return qb;
};

interface FakeConfig {
  binding?: unknown[];
  pdf?: unknown[];
  vidsByColumnId?: Record<number, unknown[]>;
  /** 按 video_pool_id 反查所属专栏（I2）：key = 传入的 videoPoolId */
  columnsByVideoPoolId?: Record<string, unknown[]>;
  /** 参数名未知时的兜底返回（仅用于「查得到」的用例） */
  videoPoolColumns?: unknown[];
}

/** 假 DataSource：`manager.connection` 指回自身（与 MaterialService 取 DataSource 的路径一致） */
const buildDataSource = (config: FakeConfig) => {
  const rowsFor = ({ sql, params }: QueryCtx): unknown[] => {
    // 视频级 PDF 那一路必然过滤 pdf_material_id（该查询的 join 里也有 video_pool_id，必须先判）
    if (/pdf_material_id/i.test(sql)) {
      return config.pdf ?? [];
    }
    // 绑定表那一路过滤 material_id / materialId（若实现同时 join 出 classifyId 也不受影响）
    if (/learning_material|material_id|materialId/i.test(sql)) {
      return config.binding ?? [];
    }
    // 枚举专栏视频 vid：`cv.classify.classifyId = :classifyId`（where 里绑定了数字 classifyId）
    const classifyId = Number(params.classifyId ?? params.classify_id);
    if (/classify[_]?id/i.test(sql) && Number.isFinite(classifyId)) {
      return config.vidsByColumnId?.[classifyId] ?? [];
    }
    // 按 video_pool_id 反查所属专栏（D18 第 6 条 / I2）。
    // 注意：vid 枚举查询的 select 里也含 `vs.video_pool_id`，所以这里靠「绑定的参数值是 videoPoolId」
    // 区分（枚举查询的 where 绑的是 classifyId，已在上面被拦截）。参数名不写死：
    // 取 videoPoolId / video_pool_id / poolId / vid，或退一步取唯一/首个字符串参数。
    if (/video_pool_id|videoPoolId/i.test(sql)) {
      const poolId = String(
        params.videoPoolId ??
          params.video_pool_id ??
          params.poolId ??
          params.vid ??
          Object.values(params).find((value) => typeof value === 'string') ??
          '',
      );
      if (poolId) {
        return config.columnsByVideoPoolId?.[poolId] ?? config.videoPoolColumns ?? [];
      }
      return config.videoPoolColumns ?? [];
    }
    return config.binding ?? [];
  };

  const dataSource: Record<string, unknown> = {
    getRepository: jest.fn(() => ({
      // 绑定表也可能走 Repository.find；视频级 PDF 必须 join，走 createQueryBuilder
      find: jest.fn(() => Promise.resolve(config.binding ?? [])),
      findOne: jest.fn(() => Promise.resolve(null)),
      createQueryBuilder: jest.fn(() => makeQueryBuilder(rowsFor)),
    })),
  };
  dataSource.manager = {
    connection: dataSource,
    getRepository: dataSource.getRepository,
  };
  return dataSource as any;
};

/** 从任意返回结构里收集所有以 rid- 开头的字符串（对返回形状保持宽容） */
const collectRids = (value: unknown): string[] => {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === 'string') {
      if (v.startsWith('rid-')) out.push(v);
      return;
    }
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (v && typeof v === 'object') {
      Object.values(v as Record<string, unknown>).forEach(walk);
    }
  };
  walk(value);
  return out;
};

const resolveColumnsUsingMaterial = (watchCache as any)
  .resolveColumnsUsingMaterial as
  | ((materialId: string, dataSource: unknown) => Promise<unknown>)
  | undefined;

const clearWatchLearningMaterialCacheForMaterial = (watchCache as any)
  .clearWatchLearningMaterialCacheForMaterial as
  | ((materialId: string, dataSource: unknown) => Promise<unknown>)
  | undefined;

const resolveColumnsUsingVideoPoolId = (watchCache as any)
  .resolveColumnsUsingVideoPoolId as
  | ((videoPoolId: string, dataSource: unknown) => Promise<unknown>)
  | undefined;

const deletedKeys = async (): Promise<Set<string>> => {
  const redis = await initRedis();
  return new Set(
    (redis as unknown as { del: jest.Mock }).del.mock.calls
      .flat()
      .map((key: unknown) => String(key)),
  );
};

describe('watch-learning-material-cache - D18 素材 → 专栏两路解析', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolveColumnsUsingMaterial 是导出函数（契约钉死的两个新函数之一）', () => {
    expect(typeof resolveColumnsUsingMaterial).toBe('function');
  });

  it('绑定表命中：只有 ① 那一路有数据时也要解析出对应专栏', async () => {
    const dataSource = buildDataSource({ binding: [columnRow(BINDING_COLUMN)], pdf: [] });

    const result = await resolveColumnsUsingMaterial!('m-1', dataSource);

    expect(new Set(collectRids(result))).toEqual(new Set([BINDING_COLUMN.rid]));
  });

  it('视频级 PDF 命中：只有 ② 那一路有数据时也要解析出对应专栏', async () => {
    const dataSource = buildDataSource({ binding: [], pdf: [columnRow(PDF_COLUMN)] });

    const result = await resolveColumnsUsingMaterial!('m-1', dataSource);

    expect(new Set(collectRids(result))).toEqual(new Set([PDF_COLUMN.rid]));
  });

  it('两路同时命中：返回并集（两路都被覆盖）', async () => {
    const dataSource = buildDataSource({
      binding: [columnRow(BINDING_COLUMN)],
      pdf: [columnRow(PDF_COLUMN)],
    });

    const result = await resolveColumnsUsingMaterial!('m-1', dataSource);

    expect(new Set(collectRids(result))).toEqual(
      new Set([BINDING_COLUMN.rid, PDF_COLUMN.rid]),
    );
  });
});

describe('watch-learning-material-cache - D18 clearWatchLearningMaterialCacheForMaterial 精确 key', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('两路命中的专栏都清：`前缀:rid_` + 每个 vid 的 `前缀:rid_<vid>`', async () => {
    expect(typeof clearWatchLearningMaterialCacheForMaterial).toBe('function');
    const dataSource = buildDataSource({
      binding: [columnRow(BINDING_COLUMN)],
      pdf: [columnRow(PDF_COLUMN)],
      vidsByColumnId: {
        [BINDING_COLUMN.columnId]: [{ videoPoolId: 'vid-b1' }],
        [PDF_COLUMN.columnId]: [{ videoPoolId: 'vid-p1' }],
      },
    });

    await clearWatchLearningMaterialCacheForMaterial!('m-1', dataSource);

    expect(await deletedKeys()).toEqual(
      new Set([
        cacheKey(BINDING_COLUMN.rid, ''),
        cacheKey(BINDING_COLUMN.rid, 'vid-b1'),
        cacheKey(PDF_COLUMN.rid, ''),
        cacheKey(PDF_COLUMN.rid, 'vid-p1'),
      ]),
    );
  });

  it('素材未被任何专栏引用（两路都空）→ 不清任何 key', async () => {
    expect(typeof clearWatchLearningMaterialCacheForMaterial).toBe('function');
    const dataSource = buildDataSource({ binding: [], pdf: [] });

    await clearWatchLearningMaterialCacheForMaterial!('m-unused', dataSource);

    expect(await deletedKeys()).toEqual(new Set());
  });
});

/**
 * PQYO-23574 / D18 第 6 条（评审 I2）—— 按 video_pool_id 反查「该视频所属的专栏」。
 *
 * `VideoService.updateWechatPageInfo`（`POST /video/save-video-config`，会 upsert `pdf_material_id`）
 * 拿到的是视频池 id，需要先反查它落在哪个专栏，再交给 `clearWatchLearningMaterialCacheForColumns`
 * 清 `前缀:rid_` / `前缀:rid_<vid>`。本函数就是这条写路径的解析半步。
 *
 * 观测方式：同上——真模块 + 假 DataSource（按查询语义分流，不绑实体/别名），仅断言返回形态与降级行为。
 */
describe('watch-learning-material-cache - D18/I2 resolveColumnsUsingVideoPoolId（video_pool_id → 专栏）', () => {
  const VIDEO_POOL_COLUMN = { rid: 'rid-video-pool', columnId: 303 };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolveColumnsUsingVideoPoolId 是导出函数（I2 契约钉死的解析函数）', () => {
    expect(typeof resolveColumnsUsingVideoPoolId).toBe('function');
  });

  it('命中所属专栏：返回该专栏的 rid / columnId（可交给 clearWatchLearningMaterialCacheForColumns）', async () => {
    const dataSource = buildDataSource({
      columnsByVideoPoolId: { 'vid-pool-1': [columnRow(VIDEO_POOL_COLUMN)] },
    });

    const result = await resolveColumnsUsingVideoPoolId!('vid-pool-1', dataSource);

    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rid: VIDEO_POOL_COLUMN.rid,
          columnId: VIDEO_POOL_COLUMN.columnId,
        }),
      ]),
    );
  });

  it('该视频不属于任何专栏（无匹配）→ 返回空数组', async () => {
    const dataSource = buildDataSource({
      columnsByVideoPoolId: { 'other-pool': [columnRow(VIDEO_POOL_COLUMN)] },
    });

    const result = await resolveColumnsUsingVideoPoolId!('vid-pool-missing', dataSource);

    expect(result).toEqual([]);
  });

  it('dataSource 缺失 → 返回空数组且不抛错（历史单测直接 new repository 的降级路径）', async () => {
    await expect(
      resolveColumnsUsingVideoPoolId!('vid-pool-1', undefined),
    ).resolves.toEqual([]);
  });
});
