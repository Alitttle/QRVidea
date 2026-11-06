import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { portResult, PortResultType } from '../common/common';
import { uniqueArray } from '../common/utils';
import { getVPoolIdFromVid } from '../common/tools';
import { VideoColumn } from './entities/video-column.entity';
import { VideoColumnLearningMaterial } from './entities/video-column-learning-material.entity';
import { Material, MaterialType } from '../material/entity/material.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { ClassifyService } from '../video/classify.service';
import { RedisCache } from '../common/decorators/redisCache';
import { COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE } from '../common/redisStaticVal';
import { clearWatchLearningMaterialCacheForColumns } from './watch-learning-material-cache';

/**
 * 观看端学习资料缓存 5 分钟（秒）。
 * 已挂主动失效的写路径清单见 `watch-learning-material-cache.ts` 头部注释与
 * `docs/video-column-learning-material-api.md` §4.1；清单之外的写路径不在本机制覆盖范围内。
 */
const WATCH_LEARNING_MATERIAL_CACHE_TTL = 300;

/** 管理端学习资料行（含失效标记，失效行不过滤，§4.3.1） */
export interface ManageLearningMaterialItem {
  materialId: string;
  title: string;
  originalFilename: string;
  fileSize: number;
  fileUrl: string;
  sortOrder: number;
  invalid: boolean;
}

/** 观看端学习资料行（视频级在前，专栏级在后；不带 invalid，§4.3.2） */
export interface WatchLearningMaterialItem {
  materialId: string;
  title: string;
  fileSize: number;
  fileUrl: string;
  source: 'video' | 'column';
}

export interface ManageLearningMaterialsResult {
  enabled: boolean;
  list: ManageLearningMaterialItem[];
}

export interface WatchLearningMaterialsResult {
  enabled: boolean;
  list: WatchLearningMaterialItem[];
}

/**
 * 专栏级学习资料（PQYO-23574）。
 *
 * - 管理端：读（含开关）/ 全量替换（有序）/ 切换开关；
 * - 观看端：专栏资料（按开关）+ 当前视频自带 PDF 合并下发（视频级在前，§4.3.2 / D1 / D7）。
 * - 素材软删不删关联行（D11）：管理端标 `invalid=true` 并保留，观看端静默过滤。
 */
@Injectable()
export class VideoColumnLearningMaterialService {
  constructor(
    @InjectRepository(VideoColumnLearningMaterial, 'default')
    private readonly learningMaterialRepository: Repository<VideoColumnLearningMaterial>,
    @InjectRepository(VideoColumn, 'default')
    private readonly videoColumnRepository: Repository<VideoColumn>,
    @InjectRepository(VideoSetting, 'default')
    private readonly videoSettingRepository: Repository<VideoSetting>,
    @InjectRepository(Material, 'polyv')
    private readonly materialRepository: Repository<Material>,
    @InjectDataSource('default')
    private readonly defaultDataSource: DataSource,
    private readonly classifyService: ClassifyService,
  ) {}

  /** rid（8 位字符串）或数字 columnId 均支持 */
  private async resolveColumn(
    key: string | number,
  ): Promise<VideoColumn | null> {
    if (typeof key === 'number' && Number.isFinite(key)) {
      return await this.videoColumnRepository.findOne({
        where: { columnId: key },
      });
    }
    const raw = String(key ?? '').trim();
    if (!raw) {
      return null;
    }
    const byRid = await this.videoColumnRepository.findOne({
      where: { rid: raw },
    });
    if (byRid) {
      return byRid;
    }
    if (/^\d+$/.test(raw)) {
      return await this.videoColumnRepository.findOne({
        where: { columnId: parseInt(raw, 10) },
      });
    }
    return null;
  }

  /** 专栏归属主账号（columnId = classifyId） */
  private async resolveOwnerUserId(column: VideoColumn): Promise<string> {
    return await this.classifyService.getUserIdByClassifyId(column.columnId);
  }

  private async assertOwnedColumn(
    key: string | number,
    userId: string,
  ): Promise<{ column: VideoColumn } | { failed: PortResultType<never> }> {
    const column = await this.resolveColumn(key);
    if (!column) {
      return { failed: portResult.fail('专栏不存在') };
    }
    const ownerUserId = await this.resolveOwnerUserId(column);
    if (!ownerUserId || (userId && ownerUserId !== userId)) {
      return {
        failed: portResult.fail('专栏不属于当前用户'),
      };
    }
    return { column };
  }

  private async findMaterialsByIds(
    materialIds: string[],
  ): Promise<Map<string, Material>> {
    const map = new Map<string, Material>();
    if (!materialIds.length) {
      return map;
    }
    const materials = await this.materialRepository.find({
      where: { materialId: In(materialIds) },
    });
    materials.forEach((material) => map.set(material.materialId, material));
    return map;
  }

  private toManageItem(
    materialId: string,
    sortOrder: number,
    material: Material | undefined,
  ): ManageLearningMaterialItem {
    const invalid = !material || material.status !== 'success';
    return {
      materialId,
      title: material?.title || material?.originalFilename || '',
      originalFilename: material?.originalFilename || '',
      fileSize: Number(material?.fileSize ?? 0) || 0,
      fileUrl: material?.fileUrl || '',
      sortOrder,
      invalid,
    };
  }

  /**
   * 替换只覆盖同一对象，file_url 不变。观看页按这个地址拉 PDF，
   * 浏览器和 pdf.js 会一直用旧文件。带上修改时间，替换后地址就会变。
   */
  private watchFileUrl(material: Material): string {
    const fileUrl = material.fileUrl || '';
    const version = material.lmodify ? new Date(material.lmodify).getTime() : 0;
    if (!fileUrl || !Number.isFinite(version) || version <= 0) {
      return fileUrl;
    }
    try {
      const parsed = new URL(fileUrl);
      parsed.searchParams.set('v', String(version));
      return parsed.toString();
    } catch {
      const joiner = fileUrl.includes('?') ? '&' : '?';
      return `${fileUrl}${joiner}v=${version}`;
    }
  }

  private toWatchItem(
    material: Material,
    source: 'video' | 'column',
  ): WatchLearningMaterialItem {
    return {
      materialId: material.materialId,
      title: material.title || material.originalFilename || '',
      fileSize: Number(material.fileSize ?? 0) || 0,
      fileUrl: this.watchFileUrl(material),
      source,
    };
  }

  /**
   * 管理端读取（§4.3.1）：按 sort_order 升序；失效素材标记 invalid 且不过滤。
   */
  async getLearningMaterials(
    key: string | number,
    userId: string,
  ): Promise<PortResultType<ManageLearningMaterialsResult>> {
    const resolved = await this.assertOwnedColumn(key, userId);
    if ('failed' in resolved) {
      return resolved.failed;
    }
    const { column } = resolved;

    const bindings = await this.learningMaterialRepository.find({
      where: { columnId: column.columnId },
      order: { sortOrder: 'ASC' },
    });
    const materialMap = await this.findMaterialsByIds(
      bindings.map((binding) => binding.materialId),
    );

    return portResult.success('获取学习资料成功', {
      enabled: column.learningMaterialEnabled !== false,
      list: bindings.map((binding) =>
        this.toManageItem(
          binding.materialId,
          binding.sortOrder,
          materialMap.get(binding.materialId),
        ),
      ),
    });
  }

  /**
   * 管理端全量替换（§4.3.1 / D2）：数组顺序即 sort_order（1..n），重复去重，[] 清空，事务内先删后插。
   * `extraAllowedUserIds`：素材表的 userid 口径（cc_user userid）与专栏归属 userId 可能存在映射差异，
   * 由调用方补入，避免误判「非本账号素材」。
   */
  async saveLearningMaterials(
    key: string | number,
    userId: string,
    materialIds: string[],
    extraAllowedUserIds: string[] = [],
  ): Promise<PortResultType<ManageLearningMaterialsResult>> {
    const resolved = await this.assertOwnedColumn(key, userId);
    if ('failed' in resolved) {
      return resolved.failed;
    }
    const { column } = resolved;

    const orderedIds = uniqueArray(
      (materialIds ?? []).filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0,
      ),
    );
    const allowedUserIds = uniqueArray(
      [userId, await this.resolveOwnerUserId(column), ...extraAllowedUserIds]
        .filter((id): id is string => Boolean(id))
        .map((id) => id),
    );

    const materialMap = await this.findMaterialsByIds(orderedIds);
    for (const materialId of orderedIds) {
      const material = materialMap.get(materialId);
      if (!material) {
        return portResult.fail('学习资料不存在或已被删除');
      }
      if (material.type !== MaterialType.PDF) {
        return portResult.fail('学习资料仅支持 PDF 文档');
      }
      if (material.status !== 'success') {
        return portResult.fail('所选文档当前不可用，请重新选择');
      }
      if (!allowedUserIds.includes(material.userid)) {
        return portResult.fail('学习资料不属于当前账号');
      }
    }

    await this.defaultDataSource.transaction(async (manager) => {
      await manager.delete(VideoColumnLearningMaterial, {
        columnId: column.columnId,
      });
      if (orderedIds.length === 0) {
        return;
      }
      const rows = orderedIds.map((materialId, index) => ({
        columnId: column.columnId,
        materialId,
        sortOrder: index + 1,
      }));
      await manager.save(VideoColumnLearningMaterial, rows);
    });

    // 全量替换后观看端立即生效（D6「改动即时保存」）
    await this.clearWatchLearningMaterialCache(column);

    return await this.getLearningMaterials(key, userId);
  }

  /**
   * 管理端切换显示开关（§4.3.1 / D1 / D10）：只控专栏级资料，不影响视频自带 PDF。
   */
  async setLearningMaterialEnabled(
    key: string | number,
    userId: string,
    enabled: boolean,
  ): Promise<PortResultType<{ enabled: boolean }>> {
    const resolved = await this.assertOwnedColumn(key, userId);
    if ('failed' in resolved) {
      return resolved.failed;
    }
    const { column } = resolved;

    await this.videoColumnRepository.update(
      { columnId: column.columnId },
      { learningMaterialEnabled: enabled },
    );

    // 开关切换后观看端立即生效（D1 / D6）
    await this.clearWatchLearningMaterialCache(column);

    return portResult.success('设置学习资料展示状态成功', { enabled });
  }

  /**
   * 观看端读取（§4.3.2 / D1 / D7 / D9）：
   * - 只看 `material.status='success'`；
   * - `learning_material_enabled=0` 时不返回 source='column'；source='video' 不受开关影响；
   * - vid 命中时视频级 PDF 排最前，其后专栏资料按 sort_order 升序；vid 缺省只返回专栏资料。
   * - 不做订阅校验（与现有 `:rid/videos` 同口径，订阅门禁在观看页 UI 层）。
   *
   * 观看页每次进入都会读，加缓存；失效见 `clearWatchLearningMaterialCache`。
   */
  async getWatchLearningMaterials(
    rid: string,
    vid?: string,
  ): Promise<PortResultType<WatchLearningMaterialsResult>> {
    // vid 必须先归一成字符串再进缓存：@RedisCache 按「实参个数与取值」拼 key，
    // 若把 undefined 透传进去会被拼成 `缓存前缀:rid_null`（与「vid 缺省」同义却是另一种 key），
    // 失效时极易漏删。归一后 key 只有 `缓存前缀:rid_` 与 `缓存前缀:rid_<vid>` 两种。
    return await this.getWatchLearningMaterialsCached(rid, vid ?? '');
  }

  /** 观看端读取的缓存单元（key = `缓存前缀:rid_vid`；vid 缺省时为空串） */
  @RedisCache({
    ttl: WATCH_LEARNING_MATERIAL_CACHE_TTL,
    prefix: COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE,
  })
  private async getWatchLearningMaterialsCached(
    rid: string,
    vid: string,
  ): Promise<PortResultType<WatchLearningMaterialsResult>> {
    const column = await this.resolveColumn(rid);
    if (!column) {
      return portResult.fail('专栏不存在');
    }
    const ownerUserId = await this.resolveOwnerUserId(column);
    const enabled = column.learningMaterialEnabled !== false;

    const list: WatchLearningMaterialItem[] = [];

    // ① 视频级 PDF（最多 1 条，排最前，不受专栏开关影响）
    const videoMaterialId = vid
      ? await this.resolveVideoPdfMaterialId(vid)
      : '';
    if (videoMaterialId) {
      // material_id 是主键，单条按主键点查
      const videoMaterial = await this.materialRepository.findOne({
        where: {
          materialId: videoMaterialId,
          type: MaterialType.PDF,
          status: 'success',
          ...(ownerUserId ? { userid: ownerUserId } : {}),
        },
      });
      if (videoMaterial) {
        list.push(this.toWatchItem(videoMaterial, 'video'));
      }
    }

    // ② 专栏级资料（受开关控制，按 sort_order 升序）
    if (enabled) {
      const bindings = await this.learningMaterialRepository.find({
        where: { columnId: column.columnId },
        order: { sortOrder: 'ASC' },
      });
      const materialIds = bindings.map((binding) => binding.materialId);
      if (materialIds.length) {
        const columnMaterials = await this.materialRepository.find({
          where: {
            materialId: In(materialIds),
            type: MaterialType.PDF,
            status: 'success',
            ...(ownerUserId ? { userid: ownerUserId } : {}),
          },
        });
        const columnMap = new Map(
          columnMaterials.map((material) => [material.materialId, material]),
        );
        bindings.forEach((binding) => {
          const material = columnMap.get(binding.materialId);
          if (material) {
            list.push(this.toWatchItem(material, 'column'));
          }
        });
      }
    }

    return portResult.success('获取学习资料成功', { enabled, list });
  }

  /**
   * 失效某专栏的观看端学习资料缓存（精确 key，不扫库）。
   *
   * 缓存 key 只有两种形态：`缓存前缀:rid_`（专栏页，无 vid）与 `缓存前缀:rid_vid`（专栏视频页），
   * 而 vid 集合 = 专栏关联视频的 `video_pool_id`（观看页 URL 里的 vid 就是它），可枚举，
   * 所以这里列出来逐个精确删，不做前缀扫描。
   * 清理失败只记日志不抛错：数据已写入成功，不能因缓存问题让接口报错。
   */
  async clearWatchLearningMaterialCache(
    column: Pick<VideoColumn, 'rid' | 'columnId'>,
  ): Promise<void> {
    if (!column?.rid) {
      return;
    }
    // 实现搬到共享纯函数模块，与素材删除路径（D17）共用；行为不变。
    await clearWatchLearningMaterialCacheForColumns(
      [{ rid: column.rid, columnId: column.columnId }],
      this.defaultDataSource,
    );
  }

  /** vid → video_pool_id → video_setting.pdf_material_id */
  private async resolveVideoPdfMaterialId(vid: string): Promise<string> {
    const videoPoolId = getVPoolIdFromVid(vid);
    if (!videoPoolId) {
      return '';
    }
    const videoSetting = await this.videoSettingRepository.findOne({
      where: { video_pool_id: videoPoolId },
      select: ['pdf_material_id'],
    });
    return videoSetting?.pdf_material_id || '';
  }
}
