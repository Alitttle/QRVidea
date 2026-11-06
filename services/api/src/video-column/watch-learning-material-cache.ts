/**
 * 观看端学习资料缓存失效（PQYO-23574 / D17 + D18）。
 *
 * 观看端读取 `getWatchLearningMaterialsCached` 按 `前缀:rid_vid` 缓存 5 分钟（vid 缺省时为空串），
 * 缓存单元装的是「专栏配置 + 素材内容」——改到这两样的写路径都要失效对应 key，
 * 但本模块**不声称已穷举所有写路径**，实际覆盖以清单为准。
 *
 * 已挂失效的写路径清单（与代码同步维护，权威版本见 docs/video-column-learning-material-api.md §4.1
 * 与 docs/execution-plan.md §4.3.4）：
 *   1. 保存资料 / 切换开关 —— `VideoColumnLearningMaterialService`（已挂）；
 *   2. 删除素材 —— `MaterialService.deleteMaterial`（D17；含「素材被当视频级 PDF」的专栏，由本模块两路解析）；
 *   3. 替换素材 —— `MaterialService.replaceMaterialSuccess`（D18；`fileUrl`/`fileSize`/`title` 都变）；
 *   4. 改素材名 —— `MaterialService.updateMaterial`（D18；title 真变时，与其清素材预览页 CDN 同条件）；
 *   5. 删除专栏 —— `VideoColumnService.remove` / `batchRemove`（D18；清缓存早于删列，列没了不能再命中旧列表）；
 *   6. 改/清「视频自带 PDF」（`POST /video/save-video-config`）—— `VideoService`（D18；按 `video_pool_id` 反查专栏）。
 * 未入清单：`MaterialService.updateMaterialFileInfo` 当前**无调用方**（死代码）—— 将来接线时必须回来补清单。
 *
 * 新增写路径时先改上面这份清单与文档，再在对应位置挂失效；不要在本文件头部写「任何写路径都已覆盖」
 * 这类绝对断言。
 *
 * 路径 2/3/4/5/6 共用本模块（素材侧两路解析 / 视频→专栏解析），避免 `MaterialModule → VideoColumnModule`
 * 形成 `VideoColumnModule → VideoModule → MaterialModule` 的 ESM 循环（见 `material.module.ts` 注释）。
 *
 * 纯函数模块：不依赖任何 Nest provider，DataSource 由调用方传入。
 */
import { DataSource, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { deleteRedisCacheBatch } from '../common/decorators/redisCache';
import { COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE } from '../common/redisStaticVal';
import { outputLogger } from '../common/initLogger';
import {
  ClassifyVideo,
  VideoSetting,
} from '../video/entity/video_setting.entity';
import { VideoColumnLearningMaterial } from './entities/video-column-learning-material.entity';

/** 需要失效观看端缓存的专栏标识 */
export interface WatchLearningMaterialCacheColumn {
  /** 专栏 rid（缓存 key 的第二段，不能为空） */
  rid: string;
  /** 专栏 ID（columnId = classifyId），用于枚举关联视频的 vid */
  columnId: number;
}

/**
 * 专栏关联视频的 `video_pool_id` 列表（观看页 vid 即 video_pool_id）。
 * 只查关系表 + video_setting 主键，不拉视频详情，一次轻量查询。
 */
async function resolveColumnVideoIds(
  columnId: number,
  dataSource: DataSource | undefined,
): Promise<string[]> {
  if (!dataSource) {
    return [];
  }
  const rows = await dataSource
    .getRepository(ClassifyVideo)
    .createQueryBuilder('cv')
    .innerJoin('cv.videoSetting', 'vs')
    .select('vs.video_pool_id', 'videoPoolId')
    .where('cv.classify.classifyId = :classifyId', { classifyId: columnId })
    .getRawMany<{ videoPoolId: string }>();
  return rows.map((row) => row.videoPoolId).filter((vid) => Boolean(vid));
}

/**
 * 从 `classify_video`（别名固定为 `cv`）续接「→ classify → video_column」并把 `rid` / `columnId` 选出来。
 *
 * 「视频 → 专栏」这个 join 有两处调用方：① 视频级 PDF 那一路（以 `video_setting` 为查询根、
 * 按 `vs.pdf_material_id` 过滤）；② `resolveColumnsUsingVideoPoolId`（以 `classify_video` 为查询根、
 * 按 `cv.video_pool_id` 过滤）。join 逻辑收敛在这里，避免两处各抄一份。
 */
function selectColumnsFromClassifyVideo<T extends ObjectLiteral>(
  queryBuilder: SelectQueryBuilder<T>,
): SelectQueryBuilder<T> {
  return queryBuilder
    .innerJoin('cv.classify', 'c')
    .innerJoin('c.videoColumn', 'vc')
    .select('vc.rid', 'rid')
    .addSelect('vc.columnId', 'columnId');
}

/** 把「素材 → 专栏」任一路查询的 raw 行归一成缓存列（rid 为空的行丢弃，columnId 缺失按 0） */
function toCacheColumns(
  rows:
    | Array<{ rid?: string | null; columnId?: number | null }>
    | null
    | undefined,
): WatchLearningMaterialCacheColumn[] {
  return (rows ?? [])
    .map((row) => ({
      rid: String(row?.rid ?? '').trim(),
      columnId: Number(row?.columnId) || 0,
    }))
    .filter((column) => Boolean(column.rid));
}

/**
 * 找到「用到该素材」的专栏（D18）：
 *   ① 专栏学习资料绑定表 `video_column_learning_material ⋈ video_column`；
 *   ② 视频级 PDF `video_setting.pdf_material_id ⋈ classify_video ⋈ classify ⋈ video_column`
 *      —— 素材被某专栏下视频当作视频级 PDF 时，播放页（带 vid）那条资料也要立即更新。
 *
 * 两路合并按 rid 去重（`clearWatchLearningMaterialCacheForColumns` 内再兜底一次）。
 * `dataSource` 缺失（历史单测直接 new 出来的 repository 没有 `manager.connection`）时返回空数组并 warn；
 * 单路查询失败只记日志、不抛错（调用方随后按「没有用到该素材的专栏」处理）。
 */
export async function resolveColumnsUsingMaterial(
  materialId: string,
  dataSource: DataSource | undefined,
): Promise<WatchLearningMaterialCacheColumn[]> {
  const id = String(materialId ?? '').trim();
  if (!id) {
    return [];
  }
  if (!dataSource) {
    outputLogger.warn({
      type: 'columnLearningMaterialWatchCache',
      message:
        'DataSource unavailable, cannot resolve columns using material; skip clearing watch cache',
      materialId: id,
    });
    return [];
  }

  // ① 绑定表：material_id = :materialId，取所属专栏的 rid / columnId
  let bindingColumns: WatchLearningMaterialCacheColumn[] = [];
  try {
    const rows = await dataSource
      .getRepository(VideoColumnLearningMaterial)
      .createQueryBuilder('vclm')
      .innerJoin('vclm.videoColumn', 'vc')
      .select('vc.rid', 'rid')
      .addSelect('vc.columnId', 'columnId')
      .where('vclm.materialId = :materialId', { materialId: id })
      .getRawMany<{ rid: string; columnId: number }>();
    bindingColumns = toCacheColumns(rows);
  } catch (error: unknown) {
    outputLogger.error({
      type: 'columnLearningMaterialWatchCache',
      message: 'Failed to resolve columns from learning material bindings',
      error,
      materialId: id,
    });
  }

  // ② 视频级 PDF：pdf_material_id = :materialId
  // 显式写 join 条件（不用 VideoSetting.classifyVideos 关系）：该 OneToMany 的 inverse 侧指向
  // ClassifyVideo.classify（而非 videoSetting），关系元数据不可靠；这里按真实外键列直接连。
  let videoPdfColumns: WatchLearningMaterialCacheColumn[] = [];
  try {
    const rows = await selectColumnsFromClassifyVideo(
      dataSource
        .getRepository(VideoSetting)
        .createQueryBuilder('vs')
        .innerJoin(ClassifyVideo, 'cv', 'cv.video_pool_id = vs.video_pool_id')
        .where('vs.pdf_material_id = :materialId', { materialId: id }),
    ).getRawMany<{ rid: string; columnId: number }>();
    videoPdfColumns = toCacheColumns(rows);
  } catch (error: unknown) {
    outputLogger.error({
      type: 'columnLearningMaterialWatchCache',
      message: 'Failed to resolve columns using material as video-level PDF',
      error,
      materialId: id,
    });
  }

  return [...bindingColumns, ...videoPdfColumns];
}

/**
 * 找到某个视频（`video_pool_id`，即观看页 URL 里的 vid）所属的专栏（D18 第 6 条）。
 *
 * 一个视频可能同时挂在多个专栏下，所以返回数组；join 与视频级 PDF 那一路共用
 * `selectColumnsFromClassifyVideo`。`dataSource` 缺失时返回空数组并 warn；
 * 查询失败只记日志、不抛错（调用方随后按「该视频不属于任何专栏」处理）。
 */
export async function resolveColumnsUsingVideoPoolId(
  videoPoolId: string,
  dataSource: DataSource | undefined,
): Promise<WatchLearningMaterialCacheColumn[]> {
  const id = String(videoPoolId ?? '').trim();
  if (!id) {
    return [];
  }
  if (!dataSource) {
    outputLogger.warn({
      type: 'columnLearningMaterialWatchCache',
      message:
        'DataSource unavailable, cannot resolve columns using video pool id; skip clearing watch cache',
      videoPoolId: id,
    });
    return [];
  }

  try {
    const rows = await selectColumnsFromClassifyVideo(
      dataSource
        .getRepository(ClassifyVideo)
        .createQueryBuilder('cv')
        .where('cv.video_pool_id = :videoPoolId', { videoPoolId: id }),
    ).getRawMany<{ rid: string; columnId: number }>();
    return toCacheColumns(rows);
  } catch (error: unknown) {
    outputLogger.error({
      type: 'columnLearningMaterialWatchCache',
      message: 'Failed to resolve columns using video pool id',
      error,
      videoPoolId: id,
    });
    return [];
  }
}

/**
 * 失效某素材相关的全部专栏观看端缓存（D18）= 解析两路「用到该素材的专栏」+ 逐专栏精确删 key。
 * 供 `MaterialService` 的替换 / 改名 / 删素材三条写路径共用。
 */
export async function clearWatchLearningMaterialCacheForMaterial(
  materialId: string,
  dataSource: DataSource | undefined,
): Promise<void> {
  const columns = await resolveColumnsUsingMaterial(materialId, dataSource);
  await clearWatchLearningMaterialCacheForColumns(columns, dataSource);
}

/**
 * 失效若干专栏的观看端学习资料缓存（精确 key，不扫库）。
 *
 * 缓存 key 只有两种形态：`缓存前缀:rid_`（专栏页，无 vid）与 `缓存前缀:rid_vid`（专栏视频页），
 * 而 vid 集合 = 专栏关联视频的 `video_pool_id`（观看页 URL 里的 vid 就是它），可枚举，
 * 所以这里列出来逐个精确删，不做前缀扫描。按 rid 去重、跳过空 rid。
 *
 * `dataSource` 缺失（历史单测直接 new 出来的 repository 没有 `manager.connection`）时无法枚举 vid，
 * 此时只清每个 rid 的专栏页 key，并记一笔 warn。
 *
 * 清理失败只记日志不抛错（与 `clearWatchLearningMaterialCache` 同口径）：
 * 数据已经写入成功，不能因缓存问题把接口变红。
 */
export async function clearWatchLearningMaterialCacheForColumns(
  columns: Array<WatchLearningMaterialCacheColumn>,
  dataSource: DataSource | undefined,
): Promise<void> {
  const seen = new Set<string>();
  const uniqueColumns: WatchLearningMaterialCacheColumn[] = [];
  (columns ?? []).forEach((column) => {
    const rid = String(column?.rid ?? '').trim();
    if (!rid || seen.has(rid)) {
      return;
    }
    seen.add(rid);
    uniqueColumns.push({ rid, columnId: column.columnId });
  });
  if (uniqueColumns.length === 0) {
    return;
  }
  if (!dataSource) {
    outputLogger.warn({
      type: 'columnLearningMaterialWatchCache',
      message:
        'DataSource unavailable, skip enumerating column videos; only the no-vid watch cache key will be cleared',
      rids: uniqueColumns.map((column) => column.rid),
    });
  }

  for (const column of uniqueColumns) {
    try {
      const vids = await resolveColumnVideoIds(column.columnId, dataSource);
      await deleteRedisCacheBatch(
        'getWatchLearningMaterialsCached',
        // [[rid, '']] = 专栏页（无 vid）；[rid, vid] = 专栏视频页
        [[column.rid, ''], ...vids.map((vid) => [column.rid, vid])],
        { prefix: COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE },
      );
    } catch (error: unknown) {
      outputLogger.error({
        type: 'columnLearningMaterialWatchCache',
        message: 'Failed to clear watch learning material cache',
        error,
        rid: column.rid,
        columnId: column.columnId,
      });
    }
  }
}
