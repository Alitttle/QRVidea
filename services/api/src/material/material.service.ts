import { Injectable, Optional } from '@nestjs/common';
import { TrialService } from '../trial/trial.service';
import { TRIAL_LIMITS } from '../trial/trial-policy';
import { MediaAccessService } from '../media/media-access.service';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not, IsNull, FindOptionsWhere, Like } from 'typeorm';
import {
  Material,
  MaterialType,
  MaterialStatus,
} from './entity/material.entity';
import { MaterialReplaceLog } from './entity/material-replace-log.entity';
import { MaterialGroup } from './entity/material-group.entity';
import {
  UploadMaterialDto,
  GetMaterialListDto,
  CreateMaterialGroupDto,
  UpdateMaterialGroupDto,
  MoveMaterialDto,
  DeleteMaterialDto,
  UpdateMaterialDto,
  MaterialResponseDto,
  MaterialGroupResponseDto,
  MaterialListResponseDto,
  UploadMaterialSuccessDto,
  UploadMaterialFailDto,
  CancelMaterialUploadDto,
  UploadMaterialHeartBeatDto,
  MaterialPreviewDto,
  ReplaceMaterialSuccessDto,
  ReplaceMaterialCancelDto,
} from './dto/material.dto';
import { portResult, PortResultType } from '../common/common';
import { UserForToken } from '../types/request';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { UserService } from '../user/user.service';
import { outputLogger } from '../common/initLogger';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import {
  MATERIAL_PDF_LINEARIZE_QUEUE,
  UPLOADING_MATERIAL_LIST,
} from '../common/redisStaticVal';
import {
  getTimestamp,
  parseJson,
  uniqueArray,
  sanitizeFilename,
} from '../common/utils';
import { getVPoolIdFromVid } from '../common/tools';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { MaterialTag } from './entity/material-tag.entity';
import { getAliCdnAuthUrl } from '../common/ali-credential';
import { SpaceStatManager } from '../resource-check/space-stat-manager.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { BUCKETS } from '../ali-oss/ali-oss-bucket';
import config from '../config';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { ResourceCodeConst } from '../resource-check/resource.types';
import { ViewUrlService } from '../video/view-url.service';
import {
  CosService,
  MaterialReplaceType,
  materialSizeLimitMessage,
  resolveMaterialMaxFileSize,
} from '../cos/cos.service';
import { VideoColumnLearningMaterial } from '../video-column/entities/video-column-learning-material.entity';
import {
  clearWatchLearningMaterialCacheForColumns,
  clearWatchLearningMaterialCacheForMaterial,
  resolveColumnsUsingMaterial,
} from '../video-column/watch-learning-material-cache';

const PDF_LINEARIZE_MAX_RETRY = 3;
const PDF_LINEARIZE_BATCH_SIZE = 10;
const QPDF_CHECK_TIMEOUT_MS = 3000;

/**
 * 素材名称列物理长度：`material.title` 为 varchar(200)。
 * 唯一化会在基名后追加 `(n)`，故基名与后缀都必须落在该长度内（M1 兵线）。
 * 注：`material_tag.name` 是 varchar(100)（另一条 100 字上限的写路径，不在本轮范围）。
 */
const MATERIAL_TITLE_MAX_LENGTH = 200;

/**
 * 素材名称基名夹取（唯一真源）：trim + 按列长截断。
 *
 * 「查询已有名称的前缀」与「生成唯一名用的基名」必须同源：
 * 若调用方拿未夹取的 base 拼 `Like(base%)`，而 `generateUniqueTitle` 内部把 base 夹到 200，
 * 则 >200 字的基名会因前缀过长查不到既有 200 字同名，唯一化失效、最终与既有行重名（M1 追踪）。
 * 因此三个写 title 的入口（上传 / 替换 / 改名）都先经此函数，再把同一结果同时用于查询前缀与 `generateUniqueTitle`。
 * `generateUniqueTitle` 内部也走此函数（幂等兜底）。
 */
export function resolveMaterialTitleBase(
  baseTitle: string | null | undefined,
): string {
  return String(baseTitle ?? '')
    .trim()
    .slice(0, MATERIAL_TITLE_MAX_LENGTH);
}

interface MaterialPdfLinearizeQueueItem {
  materialId: string;
  userId: string;
  retryCount?: number;
}

@Injectable()
export class MaterialService {
  private qpdfAvailableCache: boolean | null = null;

  constructor(
    @InjectRepository(Material, 'polyv')
    private materialRepository: Repository<Material>,

    @InjectRepository(MaterialGroup, 'polyv')
    private materialGroupRepository: Repository<MaterialGroup>,

    @InjectRedis() private readonly redis: Redis,

    private readonly userService: UserService,

    private readonly userResourceAvailableService: UserResourceAvailableService,
    private readonly spaceStatManager: SpaceStatManager,
    private readonly materialCdnService: MaterialCdnService,
    private readonly aliOssService: AliOssService,
    private readonly cacheManagerService: CacheManagerService,

    /**
     * 专栏学习资料关联（PQYO-23574 §4.3.3 / D11）：素材删除前查引用。
     *
     * 与 #23525 / #23526 同口径用 `@Optional()`：不影响未提供该 provider 的既有单测
     * （直接 `new MaterialService(...)` 的用例与跨 feature 的 TestingModule 都不用改）；
     * 生产由 `MaterialModule` 的 `TypeOrmModule.forFeature([VideoColumnLearningMaterial], 'default')` 注入，
     * 装配真源由 `material.service.spec.ts` 的装配断言兜底（读 Nest DI 元数据校验 default 连接 token，
     * 漏配 → 删除不再提醒引用、也不清关联行）。
     */
    @Optional()
    @InjectRepository(VideoColumnLearningMaterial, 'default')
    private readonly learningMaterialRepository?: Repository<VideoColumnLearningMaterial>,

    /**
     * 素材分享链接下发（#23525 D2/D4）：给素材列表补 `shareUrl`。
     * 用 `@Optional()` 是为了不影响未提供该 provider 的既有单测；生产由 MaterialModule 注入。
     */
    @Optional() private readonly viewUrlService?: ViewUrlService,

    /**
     * 素材替换凭证（#23526 D3）：素材桶 STS 与临时 key 由 CosService 统一持有。
     */
    @Optional() private readonly cosService?: CosService,

    /**
     * 素材替换审计（#23526 D5）。
     */
    @Optional()
    @InjectRepository(MaterialReplaceLog, 'polyv')
    private readonly materialReplaceLogRepository?: Repository<MaterialReplaceLog>,

    /**
     * 观看页（cuplayer-watch）CDN 缓存清除（#23526）：替换后预览页 HTML 里的文件名/大小要变新。
     *
     * 用 `@Optional()` 是为了不影响未提供该 provider 的既有单测（构造器末位是可选参数区）；
     * 「漏装配 → 静默不清缓存」的风险由 `material-watch-cdn-wiring.spec.ts` 的模块装配断言兜底。
     */
    @Optional()
    private readonly watchCdnPurgeService?: WatchCdnPurgeService,
    @Optional() private readonly trialService?: TrialService,
    @Optional() private readonly media?: MediaAccessService,
  ) {}

  /**
   * 清 cuplayer-watch 素材预览页（`/material/:id`）缓存。
   *
   * 替换：页面上的文件名/大小取自素材表，不刷页面信息会停在替换前；
   * 删除：预览接口已返回 404，但 CDN 里缓存的 HTML 在 TTL 内还能被扫码打开；
   * 改名：预览页的 <title> 与 h1 用素材 title。
   * 只有非 video 素材才有该预览页（video 走安全视频观看链接）。
   * 失败只记日志，不影响主流程（对齐 CDN 刷新/审计口径）。
   */
  private async purgeMaterialWatchPages(
    userId: string,
    materials: Array<Pick<Material, 'materialId' | 'type'>>,
    scene: '替换' | '删除' | '更新',
  ): Promise<void> {
    const targets = (materials || [])
      .filter((m) => m?.materialId && m.type !== MaterialType.VIDEO)
      .map((m) => ({ materialId: m.materialId, ccUserId: userId }));
    if (targets.length === 0) {
      return;
    }
    try {
      await this.watchCdnPurgeService?.purgeMaterialPages(targets);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      outputLogger.error(`素材${scene}后观看页缓存清除失败`, {
        materialIds: targets.map((t) => t.materialId),
        errMsg,
      });
    }
  }

  /** 素材空间变更后清 PCS 空间缓存，否则 main-info 仍读旧快照 */
  private clearSpaceResourceCache(userId: string): void {
    setImmediate(() => {
      void this.cacheManagerService.clearResourceItemStateCache(
        userId,
        ResourceCodeConst.SPACE,
      );
    });
  }

  /**
   * 通用：生成不重复的名称/标题。
   * 如已存在「名称」「名称(1)」「名称(2)」，再次新增同名则生成「名称(3)」。
   * 同一批次请求内可通过 batchUsedTitles 参与去重。
   * 结果长度受 MATERIAL_TITLE_MAX_LENGTH 约束（含 `(n)` 后缀），不会写超列长。
   */
  async generateUniqueTitle(options: {
    baseTitle: string;
    batchUsedTitles?: Set<string>;
    getExistingItems: () => Promise<string[]>;
  }): Promise<string> {
    const { batchUsedTitles, getExistingItems } = options;

    // M1 兵线：`title` 是 varchar(200)，而基名上限与「加后缀」叠加后会超列长
    // （200 字无扩展名基名 + `(1)` = 203 → 写库失败）。先夹基名，后面的后缀追加
    // 再单独预留后缀长度，保证最终结果 ≤ 200。
    // 复用唯一真源，保证「调用方拼 Like 前缀用的 base」与这里用的 base 完全一致。
    const baseTitle = resolveMaterialTitleBase(options.baseTitle);
    if (!baseTitle) {
      return baseTitle;
    }

    const candidates = new Set<string>();

    const existingItems = await getExistingItems();
    for (const item of existingItems) {
      if (item) {
        candidates.add(item);
      }
    }

    if (batchUsedTitles) {
      for (const title of batchUsedTitles) {
        if (title.startsWith(baseTitle)) {
          candidates.add(title);
        }
      }
    }

    if (candidates.size === 0) {
      if (batchUsedTitles) {
        batchUsedTitles.add(baseTitle);
      }
      return baseTitle;
    }

    const escapeRegExp = (str: string) =>
      str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const pattern = new RegExp(`^${escapeRegExp(baseTitle)}(?:\\((\\d+)\\))?$`);

    let maxSuffix = 0;
    let hasBase = false;

    for (const title of candidates) {
      const match = pattern.exec(title);
      if (!match) continue;
      if (!match[1]) {
        hasBase = true;
      } else {
        const num = parseInt(match[1], 10);
        if (!Number.isNaN(num) && num > maxSuffix) {
          maxSuffix = num;
        }
      }
    }

    let uniqueTitle = baseTitle;
    if (hasBase || maxSuffix > 0) {
      const suffix = `(${maxSuffix + 1})`;
      // 后缀先占位，再按剩余长度夹基名 —— 否则 200 字基名 + `(1)` 会超列长、
      // 直接截断又会退回与既有基名同名（唯一化失效）
      uniqueTitle = `${baseTitle.slice(
        0,
        MATERIAL_TITLE_MAX_LENGTH - suffix.length,
      )}${suffix}`;
    }

    if (batchUsedTitles) {
      batchUsedTitles.add(uniqueTitle);
    }

    return uniqueTitle;
  }

  /**
   * 同账号 + 同类型下、标题以 baseTitle 开头的既有素材名（供唯一化使用）。
   * 传 excludeMaterialId 排除自身，避免「新名与旧名相同」被误加序号。
   */
  private async findExistingMaterialTitles(
    userId: string,
    type: MaterialType,
    baseTitle: string,
    excludeMaterialId?: string,
  ): Promise<string[]> {
    const where: FindOptionsWhere<Material> = {
      userid: userId,
      type,
      status: Not('deleted'),
      title: Like(`${baseTitle}%`),
    };
    if (excludeMaterialId) {
      where.materialId = Not(excludeMaterialId);
    }
    const list = await this.materialRepository.find({
      where,
      select: ['title'],
    });
    return list.map((m) => m.title).filter((t): t is string => !!t);
  }

  /**
   * 非视频类型素材返回网宿 CDN 鉴权地址，视频类型返回原始 fileUrl。
   * 私有化 RustFS 返回按资源/预览权限签发的短期媒体入口。
   */
  private getMaterialFileUrl(material: Material, publiclyShared = false): string {
    const raw = material.fileUrl ?? '';
    if (!raw) return '';
    if (config.deployMode === 'private' && material.type !== MaterialType.VIDEO) return this.media?.protectUrl(raw, { kind: publiclyShared ? 'material' : 'preview', owner: material.userid, id: material.materialId }) || '';
    if (material.type === MaterialType.VIDEO) return raw;
    return getAliCdnAuthUrl(raw);
  }

  /**
   * 上传素材（音频、图片、PDF）
   * 注意：视频素材通过视频上传接口创建，这里不处理视频上传
   */
  async uploadMaterial(options: {
    user: UserForToken;
    body: UploadMaterialDto;
    ip: string;
  }) {
    const { user, body, ip } = options;
    const { materials } = body;
    const userId = user.userid;

    const dbUser = await this.userService.getUserById(userId);
    if (!dbUser) {
      return portResult.fail('用户不存在');
    }

    let totalSize = 0;
    materials.forEach((item) => {
      totalSize += item.size;
    });

    const spaceItemState =
      await this.userResourceAvailableService.getSpaceItemStateByUserId(userId);
    const residualSpace = spaceItemState.getDisplayTotalAvailable();
    const isExceed = spaceItemState.isNoAmountAndOutOfAvailable();
    if (isExceed || totalSize > residualSpace) {
      return portResult.fail('空间不足');
    }

    const result: (string | null)[] = [];
    const now = new Date();
    const batchUsedTitles = new Set<string>();

    for (const materialItem of materials) {
      try {
        // 验证素材类型（视频类型不应该通过此接口上传）
        if (materialItem.type === MaterialType.VIDEO) {
          result.push(null);
          continue;
        }

        // 确定分组
        const groupId = materialItem.groupId;
        if (groupId) {
          // 验证分组是否存在且属于当前用户，且素材类型匹配
          const group = await this.materialGroupRepository.findOne({
            where: { id: groupId, userid: userId },
          });
          if (!group || group.type !== materialItem.type) {
            result.push(null);
            continue;
          }
        }

        // 生成同一账号 + 同一素材类型下不重复的素材名称。
        // 查询前缀与生成基名同源（先夹到列长），否则超长基名查不到既有同名 → 唯一化失效。
        const baseTitle = resolveMaterialTitleBase(materialItem.title);
        const finalTitle = await this.generateUniqueTitle({
          baseTitle,
          batchUsedTitles,
          getExistingItems: () =>
            this.findExistingMaterialTitles(
              userId,
              materialItem.type,
              baseTitle,
            ),
        });

        const sanitizedFilename = sanitizeFilename(materialItem.filename);
        if (sanitizedFilename !== materialItem.filename) {
          outputLogger.info({
            type: 'filenameSanitized',
            original: materialItem.filename,
            sanitized: sanitizedFilename,
          });
        }

        // 创建素材记录（materialId 由 TypeORM 自动生成 UUID）
        const material = this.materialRepository.create({
          userid: userId,
          type: materialItem.type,
          title: finalTitle,
          originalFilename: sanitizedFilename,
          fileSize: materialItem.size,
          fileUrl: materialItem.fileUrl,
          group_id: groupId,
          // 标签信息通过 material_tag / material_to_tag 关联表维护，
          // 这里暂不在 material 实体上直接持久化 tag 字段
          describ: materialItem.describ,
          status: 'preuploading', // 上传中状态
          ptime: now,
          lmodify: now,
        });

        const savedMaterial = await this.materialRepository.save(material);
        result.push(savedMaterial.materialId);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        outputLogger.error('上传素材失败', { errMsg, materialItem });
        result.push(null);
      }
    }

    // 添加到心跳列表
    if (result.length > 0) {
      await this.addHeartbeatToRedis(
        userId,
        result.filter(Boolean) as string[],
      );
    }

    return portResult.success('', result);
  }

  /**
   * 添加心跳到 Redis
   */
  private async addHeartbeatToRedis(userId: string, materialIds: string[]) {
    const timestamp = getTimestamp({
      minute: 30,
    });
    const result = materialIds.map((materialId) => [
      timestamp,
      JSON.stringify({ userId, materialId }),
    ]);
    return this.redis.zadd(UPLOADING_MATERIAL_LIST, ...result.flat());
  }

  private extractObjectKeyFromUrl(fileUrl: string): string {
    if (config.deployMode === 'private') return this.cosService?.parseMaterialObjectKey(fileUrl) || '';
    const normalized = fileUrl.startsWith('//') ? `https:${fileUrl}` : fileUrl;
    const parsed = new URL(normalized);
    return parsed.pathname.replace(/^\/+/, '');
  }

  private buildMaterialCdnUrlFromObjectKey(objectKey: string): string {
    return `https://${config.materialCdnDomain}/${objectKey}`;
  }

  /**
   * 读取 OSS 对象真实大小（R-F2：上传/替换都不信任客户端上报的 fileSize）。
   *
   * 拿不到（对象不存在 / STS 无读权限 / 网络抖动 / 单测未 mock）→ 返回 null 并记日志，
   * 调用方降级用客户端上报值继续（**不新增阻塞点**，避免读权限波动影响主流程）。
   */
  private async resolveObjectRealSize(
    objectKey: string,
  ): Promise<number | null> {
    if (!objectKey) {
      return null;
    }
    try {
      const size = config.deployMode === 'private'
        ? await this.cosService?.headMaterialObjectSize(objectKey)
        : await this.aliOssService.headObjectSize(BUCKETS.CUPLAYER_MATERIAL, objectKey);
      if (typeof size === 'number' && Number.isFinite(size) && size >= 0) {
        return size;
      }
      outputLogger.warn('素材对象大小读取为空，降级使用客户端上报值', {
        objectKey,
      });
      return null;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      outputLogger.error('读取素材对象大小异常，降级使用客户端上报值', {
        objectKey,
        errMsg,
      });
      return null;
    }
  }

  /** file_url → object key（解析失败返回空串，不抛异常） */
  private tryExtractObjectKeyFromUrl(fileUrl: string): string {
    if (!fileUrl) {
      return '';
    }
    try {
      return this.extractObjectKeyFromUrl(fileUrl);
    } catch {
      return '';
    }
  }

  private runQpdfLinearize(
    inputPath: string,
    outputPath: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn('qpdf', ['--linearize', inputPath, outputPath], {
        stdio: 'pipe',
      });
      let stderr = '';
      child.stderr?.setEncoding('utf8');
      child.stderr?.on('data', (chunk: string) => {
        stderr += chunk;
      });
      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        if (code === 0) {
          resolve();
          return;
        }
        reject(new Error(`qpdf exited with code ${code}. ${stderr}`));
      });
    });
  }

  private async hasQpdfBinary(): Promise<boolean> {
    if (this.qpdfAvailableCache !== null) {
      return this.qpdfAvailableCache;
    }
    const available = await new Promise<boolean>((resolve) => {
      const child = spawn('qpdf', ['--version'], {
        stdio: 'ignore',
      });
      const timer = setTimeout(() => {
        child.kill();
        resolve(false);
      }, QPDF_CHECK_TIMEOUT_MS);
      child.on('error', () => {
        clearTimeout(timer);
        resolve(false);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve(code === 0);
      });
    });
    this.qpdfAvailableCache = available;
    return available;
  }

  private async processSinglePdfLinearizeTask(
    task: MaterialPdfLinearizeQueueItem,
  ): Promise<void> {
    const material = await this.materialRepository.findOne({
      where: {
        materialId: task.materialId,
        userid: task.userId,
        type: MaterialType.PDF,
        status: 'success',
      },
      select: ['materialId', 'userid', 'fileUrl'],
    });
    if (!material?.fileUrl) {
      return;
    }

    const objectKey = this.extractObjectKeyFromUrl(material.fileUrl);
    if (!objectKey) {
      throw new Error('PDF object key is empty');
    }

    const tempDir = await mkdtemp(join(tmpdir(), 'material-pdf-linearize-'));
    const inputPath = join(tempDir, 'input.pdf');
    const outputPath = join(tempDir, 'output.pdf');

    try {
      await this.aliOssService.downloadObjectToFile(
        BUCKETS.CUPLAYER_MATERIAL,
        objectKey,
        inputPath,
      );
      await this.runQpdfLinearize(inputPath, outputPath);
      await this.aliOssService.uploadFile(
        BUCKETS.CUPLAYER_MATERIAL,
        objectKey,
        outputPath,
        { headers: { 'Cache-Control': 'no-cache' } },
      );
      await this.materialCdnService.enqueue([
        this.buildMaterialCdnUrlFromObjectKey(objectKey),
      ]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }

  async enqueuePdfLinearizeTask(
    userId: string,
    materialId: string,
  ): Promise<void> {
    const hasQpdf = await this.hasQpdfBinary();
    if (!hasQpdf) {
      outputLogger.info('qpdf 不可用，跳过 PDF 线性化入队', {
        userId,
        materialId,
      });
      return;
    }
    const item: MaterialPdfLinearizeQueueItem = {
      userId,
      materialId,
      retryCount: 0,
    };
    await this.redis.rpush(MATERIAL_PDF_LINEARIZE_QUEUE, JSON.stringify(item));
  }

  async processPdfLinearizeQueue(): Promise<void> {
    const rawList = await this.redis.lrange(
      MATERIAL_PDF_LINEARIZE_QUEUE,
      0,
      PDF_LINEARIZE_BATCH_SIZE - 1,
    );
    if (rawList.length === 0) return;
    await this.redis.ltrim(MATERIAL_PDF_LINEARIZE_QUEUE, rawList.length, -1);

    for (const raw of rawList) {
      const task = parseJson(raw) as MaterialPdfLinearizeQueueItem | null;
      if (!task?.materialId || !task.userId) {
        continue;
      }
      try {
        await this.processSinglePdfLinearizeTask(task);
      } catch (err: unknown) {
        const retryCount = (task.retryCount ?? 0) + 1;
        const errMsg = err instanceof Error ? err.message : String(err);
        outputLogger.error('处理 PDF 线性化队列失败', {
          materialId: task.materialId,
          userId: task.userId,
          retryCount,
          errMsg,
        });
        if (retryCount < PDF_LINEARIZE_MAX_RETRY) {
          await this.redis.rpush(
            MATERIAL_PDF_LINEARIZE_QUEUE,
            JSON.stringify({ ...task, retryCount }),
          );
        }
      }
    }
  }

  /**
   * 仅结束仍在上传的记录；晚到的失败/超时不能覆盖成功或取消状态。
   */
  private async finalizeMaterialUploadFailure(
    userId: string,
    materialId: string,
    failReason: string,
  ) {
    const result = await this.materialRepository.update(
      { materialId, userid: userId, status: 'preuploading' },
      {
        status: 'error',
        lmodify: new Date(),
      },
    );
    if (!result.affected) return false;

    await this.trialService?.releaseUpload(userId, materialId);
    await this.redis.zrem(
      UPLOADING_MATERIAL_LIST,
      JSON.stringify({ userId, materialId }),
    );

    outputLogger.error('上传素材失败', {
      userId,
      materialId,
      failReason,
    });
    return true;
  }

  /**
   * 上传素材成功
   */
  async uploadMaterialSuccess(userId: string, body: UploadMaterialSuccessDto) {
    const { materialId, fileUrl } = body;
    const material = await this.materialRepository.findOne({
      where: {
        materialId,
        userid: userId,
      },
    });

    if (!material) {
      return portResult.fail('素材不存在');
    }

    if (material.status !== 'preuploading') {
      return portResult.fail('素材状态错误');
    }

    // R-F2：服务端以 OSS 对象真实大小强制上限（与替换、小程序 PostObject 同一真源
    // `resolveMaterialMaxFileSize`）。video 不走素材上传，不做大小校验。
    // 云端保留历史大小回退；私有化必须证明对象存在且可读。
    const isSizeLimitedType = material.type !== MaterialType.VIDEO;
    const maxFileSize = isSizeLimitedType
      ? resolveMaterialMaxFileSize(material.type as MaterialReplaceType)
      : 0;
    const fileObjectKey = config.deployMode === 'private'
      ? this.cosService?.parseMaterialObjectKey(fileUrl) || ''
      : this.tryExtractObjectKeyFromUrl(fileUrl);
    if (config.deployMode === 'private' && !fileObjectKey.startsWith(`${userId}/uploadmaterial/`)) {
      return portResult.fail('La ruta del archivo no pertenece a esta cuenta. Vuelve a cargarlo.');
    }
    const normalizedFileUrl = config.deployMode === 'private'
      ? this.cosService!.getMaterialObjectUrl(fileObjectKey)
      : fileUrl;
    const realFileSize = isSizeLimitedType
      ? await this.resolveObjectRealSize(fileObjectKey)
      : null;
    if (config.deployMode === 'private' && isSizeLimitedType && realFileSize === null) {
      return portResult.fail('No se pudo verificar el archivo en el almacenamiento. Vuelve a intentarlo.');
    }
    if (realFileSize !== null && realFileSize > maxFileSize) {
      await this.finalizeMaterialUploadFailure(
        userId,
        materialId,
        '文件超过大小限制',
      );
      return portResult.fail(
        materialSizeLimitMessage(material.type as MaterialReplaceType),
      );
    }
    // 真实值优先；降级时沿用创建时上报的大小（既有行为）
    const resolvedFileSize = realFileSize ?? (Number(material.fileSize) || 0);
    if (this.trialService && await this.trialService.isTrial(userId)) {
      if (realFileSize === null) return portResult.fail('No se pudo verificar el tamaño del archivo. Inténtalo de nuevo.');
      await this.trialService.reserveUpload(userId, materialId, realFileSize);
    }

    // 更新素材状态和文件URL
    const updateResult = await this.materialRepository.update(
      { materialId, userid: userId, status: 'preuploading' },
      {
        status: 'success',
        fileUrl: normalizedFileUrl,
        fileSize: resolvedFileSize,
        lmodify: new Date(),
      },
    );

    if (!updateResult.affected) {
      // Cancellation can win while HEAD is pending; do not retain a late reservation.
      const current = await this.materialRepository.findOne({ where: { materialId, userid: userId } });
      if (!current || ['deleted', 'error'].includes(current.status)) {
        await this.trialService?.releaseUpload(userId, materialId);
      }
      return portResult.fail('素材状态错误');
    }

    // if (material.type === MaterialType.PDF) {
    //   await this.enqueuePdfLinearizeTask(userId, materialId);
    // }

    // 从心跳列表移除
    await this.redis.zrem(
      UPLOADING_MATERIAL_LIST,
      JSON.stringify({ userId, materialId }),
    );

    // 非视频素材，上传成功后上报空间变更（用真实大小；head 降级时即上报值）
    if (material.type !== MaterialType.VIDEO && resolvedFileSize > 0) {
      await this.spaceStatManager.updateSpaceStat(
        {
          userid: userId,
          diskspace: resolvedFileSize,
          indate: new Date(),
        },
        0,
      );
      this.clearSpaceResourceCache(userId);
    }

    return portResult.success('上传成功');
  }

  /**
   * 上传素材失败
   */
  async uploadMaterialFail(userId: string, body: UploadMaterialFailDto) {
    const { materialId, failReason } = body;
    const material = await this.materialRepository.findOne({
      where: {
        materialId,
        userid: userId,
        status: 'preuploading',
      },
    });

    if (!material) {
      return portResult.fail('素材不存在或状态错误');
    }

    const changed = await this.finalizeMaterialUploadFailure(
      userId,
      materialId,
      failReason ?? '',
    );
    if (!changed) return portResult.fail('素材不存在或状态错误');

    return portResult.success('');
  }

  /**
   * 取消上传素材
   */
  async cancelMaterialUpload(userId: string, body: CancelMaterialUploadDto) {
    const { materialIdList } = body;
    const materials = await this.materialRepository.find({
      where: {
        materialId: In(materialIdList),
        userid: userId,
        status: In(['preuploading', 'error']),
      },
    });

    if (materials.length === 0) {
      return portResult.fail('没有找到要取消的素材');
    }

    // 逐条确认取消成功，避免批量读写间上传完成后仍释放其空间。
    let canceled = 0;
    for (const { materialId } of materials) {
      const result = await this.materialRepository.update(
        { materialId, userid: userId, status: In(['preuploading', 'error']) },
        { status: 'deleted', lmodify: new Date() },
      );
      if (!result.affected) continue;
      canceled++;
      await this.trialService?.releaseUpload(userId, materialId);
      await this.redis.zrem(
        UPLOADING_MATERIAL_LIST,
        JSON.stringify({ userId, materialId }),
      );
    }

    if (!canceled) return portResult.fail('没有找到要取消的素材');
    return portResult.success('取消成功');
  }

  async checkUploadingHeartbeat() {
    const list = await this.redis.zrangebyscore(
      UPLOADING_MATERIAL_LIST,
      0,
      Date.now(),
    );
    if (list.length === 0) {
      return;
    }
    try {
      await Promise.all(
        list.map(async (item) => {
          const data = parseJson(item) as {
            userId: string;
            materialId: string;
          } | null;
          if (
            typeof data?.userId === 'string' && data.userId &&
            typeof data.materialId === 'string' && data.materialId
          ) {
            const { userId, materialId } = data;
            if (await this.finalizeMaterialUploadFailure(userId, materialId, '上传心跳超时')) {
              return;
            }
          }
          await this.redis.zrem(UPLOADING_MATERIAL_LIST, item);
        }),
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      outputLogger.error('检查上传素材心跳失败', { errMsg });
    }
  }

  /**
   * 上传素材心跳
   */
  async uploadMaterialHeartBeat(
    userId: string,
    body: UploadMaterialHeartBeatDto,
  ) {
    const { materials } = body;
    await this.addHeartbeatToRedis(
      userId,
      materials.map((item) => item.materialId),
    );
    return portResult.success('');
  }

  /**
   * 更新素材文件信息（上传成功后调用）
   */
  async updateMaterialFileInfo(
    materialId: string,
    fileUrl: string,
    mimeType?: string,
  ) {
    const material = await this.materialRepository.findOne({
      where: { materialId },
    });

    if (!material) {
      return portResult.fail('素材不存在');
    }

    material.fileUrl = fileUrl;
    if (mimeType) {
      material.mimeType = mimeType;
    }
    material.lmodify = new Date();

    await this.materialRepository.save(material);
    return portResult.success('更新成功');
  }

  /**
   * 获取素材列表
   */
  async getMaterialList(
    userId: string,
    dto: GetMaterialListDto,
  ): Promise<MaterialListResponseDto> {
    const { type, groupId, keyword, status, page = 1, pageSize = 20 } = dto;

    const queryBuilder = this.materialRepository
      .createQueryBuilder('material')
      .leftJoinAndSelect('material.group', 'group')
      .leftJoinAndSelect('material.materialToTags', 'materialToTags')
      .leftJoinAndSelect('materialToTags.tag', 'tag')
      .where('material.userid = :userId', { userId })
      .andWhere('material.type = :type', { type });

    // 默认只展示上传成功的素材，避免取消/失败/上传中的记录出现在素材库
    if (status) {
      queryBuilder.andWhere('material.status = :statusFilter', {
        statusFilter: status,
      });
    } else {
      queryBuilder.andWhere('material.status = :successStatus', {
        successStatus: 'success',
      });
    }

    if (groupId !== undefined) {
      queryBuilder.andWhere('material.group_id = :groupId', { groupId });
    }

    if (keyword) {
      queryBuilder.andWhere(
        '(material.title LIKE :keyword OR material.originalFilename LIKE :keyword)',
        { keyword: `%${keyword}%` },
      );
    }

    queryBuilder.orderBy('material.ptime', 'DESC');

    const skip = (page - 1) * pageSize;
    queryBuilder.skip(skip).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();

    // firstImage 由 Controller 层根据 video_pool.ext 富化，此处不依赖 VideoService 避免循环依赖
    // tags 来自 material_to_tag + material_tag 关联
    const materialList: MaterialResponseDto[] = list.map((material) => {
      const tags =
        material.materialToTags
          ?.map((mt) => mt.tag)
          .filter(
            (
              t,
            ): t is NonNullable<
              (typeof material.materialToTags)[number]['tag']
            > => t != null,
          )
          .map((t) => ({
            tagId: t.tagId,
            name: t.name,
            color: t.color,
          })) ?? [];
      return {
        materialId: material.materialId,
        userid: material.userid,
        type: material.type,
        title: material.title,
        originalFilename: material.originalFilename,
        fileSize: material.fileSize,
        fileUrl: this.getMaterialFileUrl(material),
        group_id: material.group_id,
        groupName: material.group?.name,
        videoPoolId: material.videoPoolId,
        firstImage: undefined,
        mimeType: material.mimeType,
        describ: material.describ,
        ptime: material.ptime,
        lmodify: material.lmodify,
        status: material.status,
        tags,
        // 非 video 素材由 ViewUrlService 富化为预览页链接（D2/D4）；video 固定空串（D1）
        shareUrl: '',
      };
    });

    // 分享链接解析失败不得影响列表接口（对齐 withViewUrls 降级口径）
    let listWithShareUrl = materialList;
    if (this.viewUrlService) {
      try {
        listWithShareUrl = await this.viewUrlService.attachMaterialShareUrls(
          userId,
          materialList,
        );
      } catch (error) {
        outputLogger.error('attach shareUrl to material list fail', error);
      }
    }

    return {
      list: listWithShareUrl,
      total,
      page,
      pageSize,
    };
  }

  /**
   * 获取素材详情
   */
  async getTagsAndGroupIdByVideoPoolId(
    videoPoolIds: string[],
    userId: string,
  ): Promise<Map<string, { tags: MaterialTag[]; groupId: number | null }>> {
    if (!videoPoolIds?.length) {
      return new Map();
    }

    videoPoolIds = uniqueArray(videoPoolIds);

    const materials = await this.materialRepository.find({
      where: {
        userid: userId,
        videoPoolId: In(videoPoolIds),
        status: Not('deleted'),
      },
      relations: ['materialToTags', 'materialToTags.tag'],
    });

    const result = new Map<
      string,
      { tags: MaterialTag[]; groupId: number | null }
    >();

    for (const material of materials) {
      const videoPoolId = material.videoPoolId;
      if (!videoPoolId) continue;

      const tags =
        material.materialToTags
          ?.map((mt) => mt.tag)
          .filter(
            (
              t,
            ): t is NonNullable<
              (typeof material.materialToTags)[number]['tag']
            > => t != null,
          ) ?? [];

      const groupId = material.group_id ?? null;

      result.set(videoPoolId, { tags, groupId });
    }

    return result;
  }

  /**
   * 获取素材详情
   */
  async getMaterialById(materialId: string, userId: string) {
    const material = await this.materialRepository.findOne({
      where: { materialId, userid: userId },
      relations: ['group', 'materialToTags', 'materialToTags.tag'],
    });

    if (material?.status === 'deleted') {
      return portResult.fail('素材已删除');
    }

    if (!material) {
      return portResult.fail('素材不存在');
    }

    const tags =
      material.materialToTags
        ?.map((mt) => mt.tag)
        .filter(
          (
            t,
          ): t is NonNullable<
            (typeof material.materialToTags)[number]['tag']
          > => t != null,
        )
        .map((t) => ({ tagId: t.tagId, name: t.name, color: t.color })) ?? [];

    const result: MaterialResponseDto = {
      materialId: material.materialId,
      userid: material.userid,
      type: material.type,
      title: material.title,
      originalFilename: material.originalFilename,
      fileSize: material.fileSize,
      fileUrl: this.getMaterialFileUrl(material),
      group_id: material.group_id,
      groupName: material.group?.name,
      videoPoolId: material.videoPoolId,
      mimeType: material.mimeType,
      describ: material.describ,
      ptime: material.ptime,
      lmodify: material.lmodify,
      tags,
      status: material.status,
    };

    return portResult.success('', result);
  }

  /**
   * 更新素材信息
   */
  async updateMaterial(
    materialId: string,
    userId: string,
    dto: UpdateMaterialDto,
  ) {
    const material = await this.materialRepository.findOne({
      where: { materialId, userid: userId },
    });

    if (!material || material.status === 'deleted') {
      return portResult.fail('素材不存在或已删除');
    }

    if (!material) {
      return portResult.fail('素材不存在');
    }

    const previousTitle = material.title;

    if (dto.title !== undefined) {
      const nextTitle = (dto.title ?? '').trim();
      if (!nextTitle) {
        return portResult.fail('素材名称不能为空');
      }
      // D10：改名遇重名自动唯一化（同账号 + 同类型），并排除自身，
      // 使「新名与当前名相同」保持原名而不是变成 name(1)
      if (nextTitle !== (previousTitle ?? '').trim()) {
        // 查询前缀与生成基名同源（先夹到列长），否则超长基名查不到既有同名 → 唯一化失效
        const baseTitle = resolveMaterialTitleBase(nextTitle);
        material.title = await this.generateUniqueTitle({
          baseTitle,
          getExistingItems: () =>
            this.findExistingMaterialTitles(
              userId,
              material.type,
              baseTitle,
              material.materialId,
            ),
        });
      }
    }
    // 标签信息通过 material_tag / material_to_tag 关联表维护，
    // 这里暂不在 material 实体上直接更新 tag 字段
    if (dto.describ !== undefined) {
      material.describ = dto.describ;
    }
    material.lmodify = new Date();

    await this.materialRepository.save(material);

    // 预览页的 <title> 与 h1 用素材 title（describ 不展示），只有标题真变了才清缓存
    if (material.title !== previousTitle) {
      await this.purgeMaterialWatchPages(userId, [material], '更新');
      // D18 第 4 条：改名后观看端学习资料列表里的名称也要立即变新（与清预览页 CDN 同条件）。
      // 素材可能同时被专栏级资料与视频级 PDF 引用，统一走两路解析。
      await clearWatchLearningMaterialCacheForMaterial(
        material.materialId,
        this.learningMaterialRepository?.manager?.connection,
      );
    }

    return portResult.success('更新成功');
  }

  /**
   * 删除素材
   */
  async deleteMaterial(userId: string, dto: DeleteMaterialDto) {
    const { materialIds, force } = dto;

    const materials = await this.materialRepository.find({
      where: {
        materialId: In(materialIds),
        userid: userId,
      },
    });

    // 过滤掉已删除的素材
    const activeMaterials = materials.filter((m) => m.status !== 'deleted');

    if (activeMaterials.length === 0) {
      // 允许重试已删记录的账本清理，不释放可从视频回收站恢复的源文件。
      for (const material of materials) {
        if (material.type !== MaterialType.VIDEO) {
          await this.trialService?.releaseUpload(userId, material.materialId);
        }
      }
      return portResult.fail('没有找到要删除的素材');
    }

    // 专栏学习资料关联（§4.3.3 / D11 + D17）：预检与观看端缓存失效共用同一份结果，
    // 因此在预检之前无条件算一次（force=true 路径也需要它来取被引用专栏的 rid）。
    const references = await this.findLearningMaterialReferences(
      activeMaterials.map((material) => material.materialId),
    );

    // 专栏学习资料关联预检（§4.3.3 / D11）：被引用时先提醒，确认后才软删。
    // 响应体保持既有三字段（行为不变），rid 仅供本方法内部失效缓存用。
    if (force !== true && references.length > 0) {
      return portResult.fail('素材已被专栏引用，请确认是否强制删除', {
        referenced: references.map(({ materialId, columnId, columnName }) => ({
          materialId,
          columnId,
          columnName,
        })),
      });
    }

    // D18：观看端缓存装的是「专栏配置 + 素材内容」，而素材→专栏有两路（① 专栏级资料绑定表、
    // ② 视频级 PDF `video_setting.pdf_material_id`）。路径①依赖绑定行，而 D16 会先把这些绑定行删掉，
    // 所以**必须在删关联行之前**解析，否则删完就查不到绑定那一路了。
    const columnsUsingMaterials = (
      await Promise.all(
        activeMaterials.map((material) =>
          resolveColumnsUsingMaterial(
            material.materialId,
            this.learningMaterialRepository?.manager?.connection,
          ),
        ),
      )
    ).flat();

    // D16：先清专栏学习资料关联行，再软删素材。素材在 polyv 库、关联表在 cuplayer 库，无法同一事务，
    // 顺序取「宁可素材还在但已解绑」，不要「素材已删但关联悬空」。
    // 不依赖预检分支（本次没查到引用也照样执行），保证本次删除的素材一定被解绑。
    // 边界：素材若在更早的流程里已被软删，会在上面的 activeMaterials 空判处提前 return，
    // 其历史悬空关联不会由这里清理；关联表由本需求新建，不存在这类历史数据。
    // 空值安全：历史单测直接 new 时该 @Optional() 依赖为 undefined。异常直接抛出（此时素材尚未软删）。
    await this.learningMaterialRepository?.delete({
      materialId: In(activeMaterials.map((material) => material.materialId)),
    });

    // 删除前为 success 的非视频素材才需要上报空间变更（在修改 status 前计算）
    const totalNonVideoSpace = activeMaterials
      .filter(
        (material) =>
          material.type !== MaterialType.VIDEO && material.status === 'success',
      )
      .reduce(
        (sum, material) => sum + (parseInt(String(material.fileSize), 10) || 0),
        0,
      );

    // 软删除
    activeMaterials.forEach((material) => {
      material.status = 'deleted';
      material.lmodify = new Date();
    });

    await this.materialRepository.save(activeMaterials);

    for (const material of activeMaterials) {
      if (material.type !== MaterialType.VIDEO) {
        await this.trialService?.releaseUpload(userId, material.materialId);
      }
    }

    // D17/D18：素材软删成功后，同步失效被引用专栏的观看端学习资料缓存（专栏页 + 每个视频页），
    // 否则观看页最多 5 分钟（TTL=300s）仍展示已删资料。覆盖「专栏级资料」与「视频级 PDF」两路；
    // 无引用时跳过；清缓存失败只记日志不抛错（与 clearWatchLearningMaterialCache 同口径）。
    if (columnsUsingMaterials.length > 0) {
      await clearWatchLearningMaterialCacheForColumns(
        columnsUsingMaterials,
        this.learningMaterialRepository?.manager?.connection,
      );
    }

    // 非视频素材删除后上报空间变更（空间减少为负数）
    if (totalNonVideoSpace > 0) {
      await this.spaceStatManager.updateSpaceStat(
        {
          userid: userId,
          diskspace: -totalNonVideoSpace,
          indate: new Date(),
        },
        0,
      );
      this.clearSpaceResourceCache(userId);
    }

    // 素材库 CDN 使用火山云，将已删除素材的 fileUrl 加入刷新队列
    const urls = activeMaterials
      .map((m) => m.fileUrl)
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
    if (urls.length > 0) {
      await this.materialCdnService.enqueue(urls);
    }

    // 软删除后预览页已不可访问（接口 404），但 CDN 里缓存的 HTML 在 TTL 内仍可被扫码打开
    await this.purgeMaterialWatchPages(userId, activeMaterials, '删除');

    return portResult.success('删除成功');
  }

  /**
   * 查询素材被哪些专栏用作学习资料（§4.3.3 / D11 + D17）。
   * 返回按素材去重后的 [{ materialId, columnId, columnName, rid }]；
   * `rid` 供调用方失效观看端缓存（D17），dedup key 仍为 materialId + columnId。
   */
  private async findLearningMaterialReferences(materialIds: string[]): Promise<
    Array<{
      materialId: string;
      columnId: number;
      columnName: string;
      rid: string;
    }>
  > {
    // 直接构造（非 DI）的历史单测里该可选依赖为 undefined → 视为「无引用」
    if (!materialIds.length || !this.learningMaterialRepository) {
      return [];
    }
    const rows = await this.learningMaterialRepository.find({
      where: { materialId: In(materialIds) },
      relations: ['videoColumn'],
    });
    const seen = new Set<string>();
    const referenced: Array<{
      materialId: string;
      columnId: number;
      columnName: string;
      rid: string;
    }> = [];
    rows.forEach((row) => {
      const key = `${row.materialId}::${row.columnId}`;
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      referenced.push({
        materialId: row.materialId,
        columnId: row.columnId,
        columnName: row.videoColumn?.columnName || '',
        rid: row.videoColumn?.rid || '',
      });
    });
    return referenced;
  }

  /**
   * 创建分组（支持多层级）
   */
  async createGroup(userId: string, dto: CreateMaterialGroupDto) {
    const { name, sortOrder = 0, parentId, type } = dto;

    // 校验父级分组（如果传了 parentId），并确定素材类型
    let groupType: MaterialType | undefined = type;
    if (parentId !== undefined) {
      const parentGroup = await this.materialGroupRepository.findOne({
        where: { id: parentId, userid: userId },
      });
      if (!parentGroup) {
        return portResult.fail('父级分组不存在');
      }
      // 子分组素材类型必须与父分组一致
      groupType = parentGroup.type;
    } else {
      // 顶层分组必须显式指定素材类型
      if (!groupType) {
        return portResult.fail('分组素材类型不能为空');
      }
    }

    // 检查分组名称是否重复（同一用户 + 同一素材类型 + 同一父级）
    const existingGroup = await this.materialGroupRepository.findOne({
      where: {
        userid: userId,
        name,
        type: groupType,
        parentId: parentId ?? IsNull(),
      },
    });

    if (existingGroup) {
      return portResult.fail('分组名称已存在');
    }

    const now = new Date();
    const group = this.materialGroupRepository.create({
      userid: userId,
      name,
      type: groupType,
      sortOrder,
      parentId: parentId ?? null,
      ptime: now,
      lmodify: now,
    });

    await this.materialGroupRepository.save(group);

    const result: MaterialGroupResponseDto = {
      id: group.id,
      userid: group.userid,
      name: group.name,
      type: group.type,
      sortOrder: group.sortOrder,
      parentId: group.parentId ?? undefined,
      ptime: group.ptime,
      lmodify: group.lmodify,
    };

    return portResult.success('创建成功', result);
  }

  /**
   * 更新分组
   */
  async updateGroup(
    groupId: number,
    userId: string,
    dto: UpdateMaterialGroupDto,
  ) {
    const group = await this.materialGroupRepository.findOne({
      where: { id: groupId, userid: userId },
    });

    if (!group) {
      return portResult.fail('分组不存在');
    }

    // 检查名称是否重复
    if (dto.name && dto.name !== group.name) {
      const existingGroup = await this.materialGroupRepository.findOne({
        where: { userid: userId, name: dto.name },
      });

      if (existingGroup) {
        return portResult.fail('分组名称已存在');
      }
    }

    if (dto.name) {
      group.name = dto.name;
    }
    if (dto.sortOrder !== undefined) {
      group.sortOrder = dto.sortOrder;
    }
    group.lmodify = new Date();

    await this.materialGroupRepository.save(group);
    return portResult.success('更新成功');
  }

  /**
   * 删除分组
   */
  async deleteGroup(groupId: number, userId: string) {
    const group = await this.materialGroupRepository.findOne({
      where: { id: groupId, userid: userId },
    });

    if (!group) {
      return portResult.fail('分组不存在');
    }

    // 将分组下的素材移出分组（group_id 置为 null）
    const materialsInGroup = await this.materialRepository.find({
      where: { group_id: groupId, userid: userId },
    });
    if (materialsInGroup.length > 0) {
      type UpdatePayload = Parameters<typeof this.materialRepository.update>[1];
      const updatePayload: UpdatePayload = {
        group_id: null,
        lmodify: new Date(),
      } as unknown as UpdatePayload;
      await this.materialRepository.update(
        { group_id: groupId, userid: userId },
        updatePayload,
      );
    }

    // 删除分组
    await this.materialGroupRepository.remove(group);
    return portResult.success('删除成功');
  }

  /**
   * 获取分组列表
   * - 支持按 parentId 获取多级分组
   * - 不传 parentId 时只返回顶层分组（parentId IS NULL）
   */
  async getGroupList(
    userId: string,
    type?: MaterialType,
    parentId?: number,
    status?: MaterialStatus,
  ): Promise<MaterialGroupResponseDto[]> {
    const where: FindOptionsWhere<MaterialGroup> = {
      userid: userId,
      parentId: parentId === undefined ? IsNull() : parentId,
    };

    if (type) {
      where.type = type;
    }

    const groups = await this.materialGroupRepository.find({
      where,
      order: { sortOrder: 'ASC', ptime: 'ASC' },
    });

    // 获取每个分组的素材数量
    const groupIds = groups.map((g) => g.id);
    const countMap = new Map<number, number>();
    const childCountMap = new Map<number, number>();

    // 只有当有分组时才查询素材数量，避免 IN () 语法错误
    if (groupIds.length > 0) {
      // 统计每个分组下的素材数量
      const materialQueryBuilder = this.materialRepository
        .createQueryBuilder('material')
        .select('material.group_id', 'groupId')
        .addSelect('COUNT(*)', 'count')
        .where('material.userid = :userId', { userId })
        .andWhere('material.group_id IN (:...groupIds)', { groupIds });

      if (type) {
        materialQueryBuilder.andWhere('material.type = :type', { type });
      }

      if (status) {
        materialQueryBuilder.andWhere('material.status = :statusFilter', {
          statusFilter: status,
        });
      } else {
        materialQueryBuilder.andWhere('material.status = :successStatus', {
          successStatus: 'success',
        });
      }

      interface GroupCountRow {
        groupId: number;
        count: string;
      }
      interface ChildCountRow {
        parentId: number;
        count: string;
      }

      const materialCounts = await materialQueryBuilder
        .groupBy('material.group_id')
        .getRawMany<GroupCountRow>();

      materialCounts.forEach((item) => {
        countMap.set(item.groupId, parseInt(item.count, 10));
      });

      // 统计每个分组的直接子分组数量
      const childCounts = await this.materialGroupRepository
        .createQueryBuilder('group')
        .select('group.parent_id', 'parentId')
        .addSelect('COUNT(*)', 'count')
        .where('group.userid = :userId', { userId })
        .andWhere('group.parent_id IN (:...groupIds)', { groupIds })
        .groupBy('group.parent_id')
        .getRawMany<ChildCountRow>();

      childCounts.forEach((item) => {
        childCountMap.set(item.parentId, parseInt(item.count, 10));
      });
    }

    return groups.map((group) => ({
      id: group.id,
      userid: group.userid,
      name: group.name,
      type: group.type,
      sortOrder: group.sortOrder,
      parentId: group.parentId ?? undefined,
      materialCount: countMap.get(group.id) || 0,
      childGroupCount: childCountMap.get(group.id) || 0,
      ptime: group.ptime,
      lmodify: group.lmodify,
    }));
  }

  /**
   * 移动素材到分组
   */
  async moveMaterialToGroup(userId: string, dto: MoveMaterialDto) {
    const { materialIds, groupId } = dto;

    // 验证目标分组是否存在且属于当前用户
    const targetGroup = await this.materialGroupRepository.findOne({
      where: { id: groupId, userid: userId },
    });

    if (!targetGroup) {
      return portResult.fail('目标分组不存在');
    }

    // 验证素材是否存在且属于当前用户
    const materials = (
      await Promise.all(
        materialIds.map(async (materialId) =>
          this.getMaterialWithCreate({ userId, materialId }),
        ),
      )
    ).filter((v) => v !== undefined);

    if (materials.length === 0) {
      return portResult.fail('没有找到要移动的素材');
    }

    // 校验素材类型是否与目标分组素材类型一致
    const hasTypeMismatch = materials.some(
      (material) => material.type !== targetGroup.type,
    );
    if (hasTypeMismatch) {
      return portResult.fail('目标分组与素材类型不匹配');
    }

    // 更新分组
    materials.forEach((material) => {
      material.group_id = groupId;
      material.lmodify = new Date();
    });

    await this.materialRepository.save(materials);
    return portResult.success('移动成功');
  }

  /**
   * 创建视频素材记录（由视频上传成功后调用）
   */
  async createVideoMaterial(options: {
    userId: string;
    videoPoolId: string;
    title: string;
    filename: string;
    size: number;
    fileUrl: string;
    groupId?: number;
  }) {
    const { userId, videoPoolId, title, filename, size, fileUrl, groupId } =
      options;

    const now = new Date();
    const finalTitle = await this.generateUniqueTitle({
      baseTitle: title,
      getExistingItems: async () => {
        const list = await this.materialRepository.find({
          where: {
            userid: userId,
            type: MaterialType.VIDEO,
            status: Not('deleted'),
            title: Like(`${title}%`),
          },
          select: ['title'],
        });
        return list.map((m) => m.title).filter((t): t is string => !!t);
      },
    });
    // 创建素材记录（materialId 由 TypeORM 自动生成 UUID），可不属于任何分组
    const material = this.materialRepository.create({
      userid: userId,
      type: MaterialType.VIDEO,
      title: finalTitle,
      originalFilename: filename,
      fileSize: size,
      fileUrl,
      group_id: groupId,
      videoPoolId,
      status: 'success', // 视频上传成功后直接为成功状态
      ptime: now,
      lmodify: now,
    });

    return await this.materialRepository.save(material);
  }

  /**
   * 根据 videoPoolId 删除素材库中的素材（软删除），支持传多个 videoPoolId
   */
  async deleteMaterialByVideoPoolId(userId: string, videoPoolIds: string[]) {
    const materials = await this.materialRepository.find({
      where: {
        userid: userId,
        videoPoolId: In(videoPoolIds),
        status: Not('deleted'),
      },
    });

    if (!materials || materials.length === 0) {
      return portResult.fail('素材不存在或已删除');
    }

    // 软删除所有找到的素材
    materials.forEach((material) => {
      material.status = 'deleted';
      material.lmodify = new Date();
    });

    await this.materialRepository.save(materials);

    const urls = materials
      .map((m) => m.fileUrl)
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
    if (urls.length > 0) {
      await this.materialCdnService.enqueue(urls);
    }

    // 正常情况这里全是 video 素材（无预览页），过滤后在 helper 内空转；
    // 保留调用以兼容万一有非 video 记录挂着 videoPoolId 的脏数据
    await this.purgeMaterialWatchPages(userId, materials, '删除');

    return portResult.success('删除成功');
  }

  async recoverMaterialByVideoPoolId(userId: string, videoPoolIds: string[]) {
    const materials = await this.materialRepository.find({
      where: {
        userid: userId,
        videoPoolId: In(videoPoolIds),
        status: 'deleted',
      },
    });
    if (!materials || materials.length === 0) {
      return portResult.fail('素材不存在或已恢复');
    }

    materials.forEach((material) => {
      material.status = 'success';
      material.lmodify = new Date();
    });
    await this.materialRepository.save(materials);

    return portResult.success('恢复成功');
  }

  async getMaterialWithCreate(options: { userId: string; materialId: string }) {
    const { userId, materialId } = options;

    let material = await this.materialRepository.findOne({
      where: { materialId, userid: userId },
    });

    // 已存在且未删除，直接返回
    if (material && material.status !== 'deleted') {
      return material;
    }

    // materialId 可能是视频 id（素材库「全部」列表用 video_pool_id 充当 materialId）
    const videoPoolId = getVPoolIdFromVid(materialId) || materialId;
    if (!material) {
      material = await this.materialRepository.findOne({
        where: {
          videoPoolId,
          userid: userId,
          type: MaterialType.VIDEO,
        },
      });
    }

    if (material) {
      if (material.status === 'deleted') {
        return;
      }
      return material;
    }

    // video_pool 按 userid 首字母分表，必须用 userId 选仓库，不能用 videoPoolId
    const videoRepo = VideoPoolEntityFactory.getRepository(userId);
    const video = await videoRepo.findOne({
      where: { video_pool_id: videoPoolId, userid: userId },
    });

    if (!video) {
      return;
    }

    return await this.createVideoMaterial({
      userId,
      videoPoolId: video.video_pool_id,
      title: video.title ?? '',
      filename: video.title ?? '',
      size: Number(video.size) || 0,
      fileUrl: '',
    });
  }

  async getPdfMaterialMapByIds(userId: string, materialIds: string[]) {
    const map = new Map<
      string,
      {
        materialId: string;
        title?: string;
        originalFilename: string;
        fileUrl?: string;
      }
    >();
    if (!materialIds.length) {
      return map;
    }
    const materials = await this.materialRepository.find({
      where: {
        userid: userId,
        type: MaterialType.PDF,
        status: 'success',
        materialId: In(materialIds),
      },
      select: ['materialId', 'title', 'originalFilename', 'fileUrl'],
    });
    materials.forEach((item) => {
      map.set(item.materialId, item);
    });
    return map;
  }

  // ==================== #23525 公开素材预览 ====================

  /**
   * 公开的素材预览信息（免登录，D2）。
   * 素材不存在 / 已删除 / video 类型，以及任何非 success 状态（preuploading、error）
   * 一律按「不存在」处理（见计划 §4.2）。
   */
  async getMaterialPreviewInfo(
    materialId: string,
  ): Promise<PortResultType<MaterialPreviewDto>> {
    const id = String(materialId || '').trim();
    if (!id) {
      return portResult.notFound('素材不存在');
    }

    const material = await this.materialRepository.findOne({
      where: { materialId: id },
    });
    // 只有上传成功（success）的素材可被公开预览：preuploading / error / deleted
    // 等未就绪状态一律按「不存在」处理（计划 §4.2）。
    if (!material || material.status !== 'success') {
      return portResult.notFound('素材不存在');
    }
    if (material.type === MaterialType.VIDEO) {
      return portResult.notFound('素材不存在');
    }

    const data: MaterialPreviewDto = {
      materialId: material.materialId,
      type: material.type,
      title: material.title ?? '',
      originalFilename: material.originalFilename ?? '',
      fileSize: Number(material.fileSize) || 0,
      mimeType: material.mimeType ?? null,
      fileUrl: this.getMaterialFileUrl(material, true),
      userid: material.userid,
    };
    return portResult.success('', data);
  }

  // ==================== #23526 素材替换 ====================

  /** video 走安全视频已有「视频替换」，这里只用于 pdf/audio/image */
  private isReplaceableMaterialType(type: MaterialType): boolean {
    return (
      type === MaterialType.PDF ||
      type === MaterialType.AUDIO ||
      type === MaterialType.IMAGE
    );
  }

  private normalizeObjectKey(objectKey: string): string {
    return String(objectKey || '')
      .trim()
      .replace(/^\/+/, '');
  }

  private getObjectKeyExtension(objectKey: string): string {
    const key = this.normalizeObjectKey(objectKey);
    const base = key.slice(key.lastIndexOf('/') + 1);
    const dot = base.lastIndexOf('.');
    if (dot <= 0 || dot === base.length - 1) {
      return '';
    }
    return base.slice(dot + 1).toLowerCase();
  }

  /** 素材当前 file_url → object key（失败返回空串，不抛异常） */
  private resolveTargetObjectKey(material: Material): string {
    if (!material.fileUrl) {
      return '';
    }
    try {
      return this.normalizeObjectKey(
        this.extractObjectKeyFromUrl(material.fileUrl),
      );
    } catch {
      return '';
    }
  }

  /**
   * 校验客户端上报的临时 key 确实落在该素材的替换临时目录，且与原文件同扩展名。
   * **不信任客户端传 targetKey**：目标 key 一律由服务端从 DB 重新推导。
   * @returns 规范化后的临时 key；不合法返回空串
   */
  private validateReplaceTempKey(
    material: Material,
    rawTempKey: string,
    targetKey: string,
  ): string {
    const tempKey = this.normalizeObjectKey(rawTempKey);
    if (!tempKey || tempKey.includes('..')) {
      return '';
    }
    if (!tempKey.startsWith(`${material.userid}/uploadmaterial/`)) {
      return '';
    }
    if (!tempKey.includes(`/replace-tmp/${material.materialId}-`)) {
      return '';
    }
    const tempExt = this.getObjectKeyExtension(tempKey);
    const targetExt = this.getObjectKeyExtension(targetKey);
    if (!tempExt || !targetExt || tempExt !== targetExt) {
      return '';
    }
    return tempKey;
  }

  /** 从文件名扩展名推导 MIME（同扩展名约束下等价于沿用原类型） */
  private resolveMimeTypeFromFilename(fileName: string): string | null {
    const ext = this.getObjectKeyExtension(fileName);
    const map: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      aac: 'audio/aac',
      m4a: 'audio/mp4',
      ogg: 'audio/ogg',
      flac: 'audio/flac',
      pdf: 'application/pdf',
    };
    return map[ext] ?? null;
  }

  /** 替换失败/取消时清理临时对象（清理失败不阻塞主流程，R2） */
  private async deleteReplaceTempObject(tempKey: string): Promise<void> {
    if (!tempKey) {
      return;
    }
    try {
      await this.cosService?.deleteMaterialObject(tempKey);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      outputLogger.error('删除素材替换临时对象失败', { tempKey, errMsg });
    }
  }

  /**
   * 取素材替换上传凭证（D3 第一步）：先传临时 key，鉴黄通过后再覆盖原 key。
   * 临时 key 由 CosService 生成（当天 `.../replace-tmp/` 下、与素材同扩展名）。
   */
  async getMaterialReplaceCredential(materialId: string, userId: string) {
    const material = await this.materialRepository.findOne({
      where: { materialId, userid: userId },
    });
    if (
      !material ||
      material.status === 'deleted' ||
      material.userid !== userId
    ) {
      return portResult.fail('素材不存在');
    }
    if (material.status !== 'success') {
      return portResult.fail('素材暂未上传成功，无法替换');
    }
    if (!this.isReplaceableMaterialType(material.type)) {
      return portResult.fail('该类型素材暂不支持替换');
    }
    const targetKey = this.resolveTargetObjectKey(material);
    if (!targetKey || !this.getObjectKeyExtension(targetKey)) {
      return portResult.fail('素材文件地址异常，暂不支持替换');
    }
    if (!this.cosService) {
      return portResult.fail('获取凭证失败');
    }

    return await this.cosService.getMaterialReplaceUpload({
      userId,
      materialId: material.materialId,
      targetKey,
      type: material.type as MaterialReplaceType,
      ...(await this.trialService?.isTrial(userId) ? { maxBytes: TRIAL_LIMITS.fileBytes } : {}),
    });
  }

  /**
   * 替换成功上报（D3）：鉴黄（仅 image）→ 覆盖原 key → 删临时对象 →
   * 更新素材 → 空间变更 → 刷 CDN → 写审计。
   * 旧内容不保留、不归档、不支持回滚（D5）。
   */
  async replaceMaterialSuccess(
    materialId: string,
    userId: string,
    body: ReplaceMaterialSuccessDto,
    options: { operator?: string; ip?: string } = {},
  ) {
    const { operator, ip } = options;

    const material = await this.materialRepository.findOne({
      where: { materialId, userid: userId },
    });
    if (
      !material ||
      material.status === 'deleted' ||
      material.userid !== userId
    ) {
      return portResult.fail('素材不存在');
    }
    if (material.status !== 'success') {
      return portResult.fail('素材暂未上传成功，无法替换');
    }
    if (!this.isReplaceableMaterialType(material.type)) {
      return portResult.fail('该类型素材暂不支持替换');
    }

    const targetKey = this.resolveTargetObjectKey(material);
    if (!targetKey || (config.deployMode === 'private' && !targetKey.startsWith(`${userId}/uploadmaterial/`))) {
      return portResult.fail('素材文件地址异常，暂不支持替换');
    }
    const tempKey = this.validateReplaceTempKey(
      material,
      body.tempKey,
      targetKey,
    );
    if (!tempKey) {
      return portResult.fail('临时文件校验失败，请重新上传');
    }

    // R-F2：服务端以临时对象真实大小校验上限（与上传/小程序同一真源），不信任 body.fileSize；
    // 超限 → 删临时对象且**不覆盖、不更新素材、不写审计**；head 失败降级用上报值继续（不阻塞）。
    const replaceType = material.type as MaterialReplaceType;
    const maxFileSize = resolveMaterialMaxFileSize(replaceType);
    const realTempSize = await this.resolveObjectRealSize(tempKey);
    if (config.deployMode === 'private' && realTempSize === null) return portResult.fail('No se pudo verificar el archivo en el almacenamiento. Vuelve a intentarlo.');
    if (realTempSize !== null && realTempSize > maxFileSize) {
      await this.deleteReplaceTempObject(tempKey);
      return portResult.fail(materialSizeLimitMessage(replaceType));
    }
    const oldFileSize = Math.max(0, Number(material.fileSize) || 0);
    const trialAccount = await this.trialService?.isTrial(userId);
    if (trialAccount) {
      if (realTempSize === null) return portResult.fail('No se pudo verificar el tamaño del archivo. Inténtalo de nuevo.');
      // Keep the old bytes reserved until the copy succeeds; a failed shrink frees no space.
      await this.trialService!.reserveUpload(userId, material.materialId, Math.max(oldFileSize, realTempSize));
    }

    // 覆盖同一 COS 对象（链接、二维码天然不变）
    try {
      if (!this.cosService) {
        return portResult.fail('替换失败，请稍后重试');
      }
      await this.cosService.replaceMaterialObject(tempKey, targetKey);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      outputLogger.error('素材替换覆盖对象失败', {
        materialId: material.materialId,
        targetKey,
        errMsg,
      });
      if (trialAccount) await this.trialService!.releaseUpload(userId, material.materialId, oldFileSize);
      await this.deleteReplaceTempObject(tempKey);
      return portResult.fail('替换失败，请稍后重试');
    }

    if (trialAccount) await this.trialService!.releaseUpload(userId, material.materialId, realTempSize!);

    // 临时对象使命结束，无论后续步骤如何都清理
    await this.deleteReplaceTempObject(tempKey);

    // 真实大小优先（R-F2）；head 降级时回退客户端上报值
    const newFileSize = realTempSize ?? (Number(body.fileSize) || 0);
    const newFilename = sanitizeFilename(body.fileName || '');
    const derivedMimeType = this.resolveMimeTypeFromFilename(newFilename);
    const now = new Date();

    // D7：替换后素材名称同步为新文件名去扩展名，并按上传口径做同账号 + 同类型唯一化。
    // 无扩展名 / 空文件名时回落素材既有 originalFilename（同样去扩展名），避免名称被清空。
    const rawBaseTitle =
      newFilename.split('.').slice(0, -1).join('.').trim() ||
      (material.originalFilename ?? '')
        .split('.')
        .slice(0, -1)
        .join('.')
        .trim() ||
      newFilename.trim() ||
      (material.originalFilename ?? '').trim();
    // 查询前缀与生成基名同源（先夹到列长），否则超长基名查不到既有同名 → 唯一化失效
    const baseTitle = resolveMaterialTitleBase(rawBaseTitle);
    const finalTitle = await this.generateUniqueTitle({
      baseTitle,
      getExistingItems: () =>
        this.findExistingMaterialTitles(
          userId,
          material.type,
          baseTitle,
          material.materialId,
        ),
    });

    // 只更新名称与文件元信息：file_url / group_id / video_pool_id 保持不变
    await this.materialRepository.update(
      { materialId: material.materialId },
      {
        title: finalTitle,
        fileSize: newFileSize,
        originalFilename: newFilename,
        mimeType: derivedMimeType ?? material.mimeType,
        lmodify: now,
      },
    );

    await this.spaceStatManager.updateSpaceStat(
      {
        userid: userId,
        diskspace: newFileSize - oldFileSize,
        indate: new Date(),
      },
      0,
    );
    this.clearSpaceResourceCache(userId);

    // R3：删除路径 enqueue 的是 OSS 域 fileUrl，而素材对外访问走 materialCdnDomain，
    // 两个形态都入队（幂等、代价低），覆盖后 CDN 缓存不留旧内容
    const refreshUrls = [
      material.fileUrl,
      this.buildMaterialCdnUrlFromObjectKey(targetKey),
    ].filter((u): u is string => typeof u === 'string' && u.length > 0);
    if (refreshUrls.length > 0) {
      try {
        await this.materialCdnService.enqueue(refreshUrls);
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        outputLogger.error('素材替换后 CDN 刷新入队失败', {
          materialId: material.materialId,
          errMsg,
        });
      }
    }

    // 预览页（cuplayer-watch `/material/:id`）是可缓存的 HTML，页面上的文件名/大小取自素材表：
    // 素材 CDN 刷新只管文件本体，必须同时清观看页缓存，否则扫码/复制链接打开的仍是替换前的信息
    await this.purgeMaterialWatchPages(userId, [material], '替换');

    // D18 第 3 条：替换后 fileUrl/fileSize/title 都变，观看端学习资料列表（专栏级 / 视频级 PDF）
    // 里的旧名称与旧大小必须立即失效（materialId 不变，与替换前一致）。
    await clearWatchLearningMaterialCacheForMaterial(
      material.materialId,
      this.learningMaterialRepository?.manager?.connection,
    );

    // 审计留痕（D5）：替换是唯一记录，写失败不回滚已完成的替换
    try {
      await this.materialReplaceLogRepository?.save({
        materialId: material.materialId,
        userid: userId,
        operator: operator ?? null,
        oldFilename: material.originalFilename ?? '',
        newFilename,
        oldFileSize,
        newFileSize,
        mimeType: derivedMimeType ?? material.mimeType ?? null,
        objectKey: targetKey,
        clientIp: ip ?? null,
        ptime: now,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      outputLogger.error('素材替换审计写入失败', {
        materialId: material.materialId,
        errMsg,
      });
    }

    return portResult.success('替换成功');
  }

  /**
   * 取消替换：清理已直传的临时对象（前端取消/失败时调用，R2）。
   */
  async replaceMaterialCancel(
    materialId: string,
    userId: string,
    body: ReplaceMaterialCancelDto,
  ) {
    const material = await this.materialRepository.findOne({
      where: { materialId, userid: userId },
    });
    if (
      !material ||
      material.status === 'deleted' ||
      material.userid !== userId
    ) {
      return portResult.fail('素材不存在');
    }
    const targetKey = this.resolveTargetObjectKey(material);
    if (!targetKey) {
      return portResult.fail('素材文件地址异常，暂不支持替换');
    }
    const tempKey = this.validateReplaceTempKey(
      material,
      body.tempKey,
      targetKey,
    );
    if (!tempKey) {
      return portResult.fail('临时文件校验失败');
    }

    await this.deleteReplaceTempObject(tempKey);
    return portResult.success('已取消替换');
  }
}
