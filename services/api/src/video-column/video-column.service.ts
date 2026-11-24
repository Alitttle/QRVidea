import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, In, DataSource, DeepPartial } from 'typeorm';
import {
  VideoColumn,
  VideoColumnToViewer,
} from './entities/video-column.entity';
import {
  CreateVideoColumnDto,
  ShelfStatus,
  AccessType,
  AppearanceStyle,
  APPEARANCE_STYLE_VALUES,
} from './dto/create-video-column.dto';
import { UpdateVideoColumnDto } from './dto/update-video-column.dto';
import {
  QueryVideoColumnDto,
  VideoColumnListResponseDto,
  VideoColumnVideoListResponseDto,
  VideoColumnVideoListResponseItemDto,
  SubscribedColumnListResponseDto,
} from './dto/query-video-column.dto';
import { portResult, PortResultType } from '../common/common';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { resolveDisplayName } from '../viewer/utils/resolve-display-name';
import { ViewerLoginSource } from '../viewer/viewer-login-source';
import { OAuthProvider } from '../viewer/entity/viewer-oauth.entity';
import {
  SUBSCRIBER_REAL_NAME_JOIN,
  VIDEO_COLUMN_TO_VIEWER_ID_JOIN,
} from '../viewer/viewer-collation';
import { deleteRedisCache, RedisCache } from '../common/decorators/redisCache';
import { ClassifyService } from '../video/classify.service';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { parseJson, generateRandomKey } from '../common/utils';
import { getVPoolIdFromVid } from '../common/tools';
import {
  VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT,
  VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT_PENDING,
  COLUMN_DETAIL_CACHE,
  ANTI_RECORD_IDENTITY_CACHE,
} from '../common/redisStaticVal';
import { VideoColumnViewerStat } from './entities/video-column.entity';
import { ChangeVideoOrderDto } from './dto/change-video-order.dto';
import { ViewerService } from '../viewer/viewer.service';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { CdnService } from '../cdn/cdn.service';
import config, { env } from '../config';
import { ResourceCodeConst } from '../resource-check/resource.types';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { WhitelistService } from './whitelist.service';
import {
  ColumnAuthErrorCode,
  throwColumnAuthError,
  type ColumnAuthErrorCodeType,
} from './column-auth-error';
import { VideoColumnSubscribeParamDto } from './dto/video-column-param.dto';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import { FindOptionsSelect, FindOptionsSelectByString } from 'typeorm';
import { AccessPermissionType } from './enums/access-permission-type.enum';
import { ViewerFormRecord } from './entities/column-form-template.entity';
import { VIEWER_BLOCKED_MESSAGE } from '../viewer/is-viewer-blocked';
import {
  phoneLast4,
  isExtAntiRecordEnabled,
  parseColumnAntiRecordConfig,
  serializeColumnAntiRecordConfig,
  toAntiRecordExtLike,
  withPhoneLast4ByExt,
  type AntiRecordExtLike,
} from './anti-record-config';
import { ColumnAntiRecordContextService } from '../video/column-anti-record-context.service';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { clearWatchLearningMaterialCacheForColumns } from './watch-learning-material-cache';

// 定时任务执行间隔（分钟），可通过环境变量 VIDEO_VIEW_COUNT_CRON_INTERVAL 配置，默认 5 分钟
export const VIDEO_VIEW_COUNT_CRON_INTERVAL = 5;
const VIDEO_VIEW_COUNT_CRON_INTERVAL_SECONDS =
  VIDEO_VIEW_COUNT_CRON_INTERVAL * 60;

@Injectable()
export class VideoColumnService {
  constructor(
    @InjectRepository(VideoColumn, 'default')
    private videoColumnRepository: Repository<VideoColumn>,
    @InjectRepository(VideoColumnToViewer, 'default')
    private videoColumnToViewerRepository: Repository<VideoColumnToViewer>,
    @InjectDataSource('default')
    private defaultDataSource: DataSource,
    private classifyService: ClassifyService,
    @InjectRedis() private readonly redis: Redis,
    @InjectRepository(VideoColumnViewerStat, 'default')
    private videoColumnViewerStatRepository: Repository<VideoColumnViewerStat>,
    private viewerService: ViewerService,
    private readonly userResourceAvailableService: UserResourceAvailableService,
    private readonly packageEntitlementService: PackageEntitlementService,
    private cdnService: CdnService,
    private watchCdnPurgeService: WatchCdnPurgeService,
    private whitelistService: WhitelistService,
    @InjectRepository(VideoColumnAccessPermission, 'default')
    private videoColumnAccessPermissionRepository: Repository<VideoColumnAccessPermission>,
    @InjectRepository(ViewerFormRecord, 'default')
    private viewerFormRecordRepository: Repository<ViewerFormRecord>,
    private readonly columnAntiRecordContext: ColumnAntiRecordContextService,
  ) {}

  /**
   * 外观风格归一（决策 D4）：null/缺省/未知值一律回退 'whiteSlide'，
   * 管理端 findOne/list 与观看端 :rid 共用。
   */
  private normalizeAppearanceStyle(value: unknown): AppearanceStyle {
    return APPEARANCE_STYLE_VALUES.includes(value as string)
      ? (value as AppearanceStyle)
      : AppearanceStyle.WHITE_SLIDE;
  }

  /**
   * 创建专栏
   */
  async create(
    createDto: CreateVideoColumnDto,
    userId: string,
  ): Promise<PortResultType<{ videoColumn: VideoColumn }>> {
    try {
      // 验证定时上架时必须有上架时间
      if (
        createDto.shelfStatus === ShelfStatus.SCHEDULED_ON_SHELF &&
        !createDto.shelfAt
      ) {
        throw new HttpException(
          '定时上架时必须填写上架时间',
          HttpStatus.BAD_REQUEST,
        );
      }

      // 验证密码获取形式时必须有密码
      if (
        createDto.accessType === AccessType.PASSWORD &&
        (!createDto.accessPassword ||
          !/^[a-zA-Z0-9]{3,12}$/.test(createDto.accessPassword))
      ) {
        throw new HttpException(
          '密码获取形式时必须填写3-12位数字或字母的密码',
          HttpStatus.BAD_REQUEST,
        );
      }

      // 根据 packagetypeid 限制专栏数量
      const maxColumnCount = await this.getMaxColumnCountByUserId(userId);

      const currentColumnCount = await this.videoColumnRepository
        .createQueryBuilder('videoColumn')
        .leftJoin('videoColumn.classify', 'classify')
        .leftJoin('classify.user', 'user')
        .where('user.userId = :userId', { userId })
        .getCount();

      if (currentColumnCount >= maxColumnCount) {
        throw new HttpException(
          `当前套餐最多可创建 ${maxColumnCount} 个专栏，已达到上限`,
          HttpStatus.BAD_REQUEST,
        );
      }

      const rid = await this.generateRandomKey();
      // 使用事务确保 VideoColumn 和 Classify 的创建是原子性的
      const saved = await this.defaultDataSource.transaction(
        async (manager) => {
          // 创建 VideoColumn
          const videoColumnPayload: DeepPartial<VideoColumn> = {
            columnName: createDto.columnName,
            rid,
            columnIntro: createDto.columnIntro || '',
            coverUrl: createDto.coverUrl || '',
            columnDesc: createDto.columnDesc || null,
            publishChannel: 'web',
            shelfStatus: createDto.shelfStatus ?? ShelfStatus.NOT_ON_SHELF,
            shelfAt: createDto.shelfAt
              ? new Date(createDto.shelfAt)
              : createDto.shelfStatus === ShelfStatus.IMMEDIATELY_ON_SHELF
                ? new Date()
                : null,
            accessType: createDto.accessType ?? AccessType.FREE,
            accessPassword:
              createDto.accessType === AccessType.PASSWORD
                ? createDto.accessPassword || ''
                : '',
            // 新建默认 white（决策 D4）；DTO 已用 @IsIn 校验合法值
            appearanceStyle: createDto.appearanceStyle ?? AppearanceStyle.WHITE,
            // 专栏级防录屏配置（需求3）：缺省 NULL = 关闭（D5 存量零感知）
            antiRecordConfig:
              createDto.antiRecord !== undefined
                ? serializeColumnAntiRecordConfig(createDto.antiRecord)
                : null,
          };
          if (createDto.formSetting !== undefined) {
            if (createDto.formSetting.formTemplateId !== undefined) {
              videoColumnPayload.formTemplateId =
                createDto.formSetting.formTemplateId;
            }
            if (createDto.formSetting.formNeedReview !== undefined) {
              videoColumnPayload.formNeedReview =
                createDto.formSetting.formNeedReview;
            }
            if (createDto.formSetting.formShowBeforeSubscribe !== undefined) {
              videoColumnPayload.formShowBeforeSubscribe =
                createDto.formSetting.formShowBeforeSubscribe;
            }
          }
          const videoColumn = manager.create(VideoColumn, videoColumnPayload);

          const savedVideoColumn = await manager.save(VideoColumn, videoColumn);

          // 使用 ClassifyService 创建对应的 Classify
          await this.classifyService.createClassify(
            manager,
            savedVideoColumn.columnId,
            createDto.columnName,
            userId,
          );

          return savedVideoColumn;
        },
      );

      if (
        createDto.accessPermissions &&
        createDto.accessPermissions.length > 0
      ) {
        await this.whitelistService.addAccessPermission(
          { columnId: saved.columnId, settings: createDto.accessPermissions },
          userId,
        );
      }

      await this.delFindOneCache(rid);
      return portResult.success('创建专栏成功', { videoColumn: saved });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '创建专栏失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException('创建专栏失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  private async getMaxColumnCountByUserId(userId: string): Promise<number> {
    return this.packageEntitlementService.getVideoColumnMaxNum(userId);
  }

  private async generateRandomKey(): Promise<string> {
    const rid = generateRandomKey();
    const exists = await this.videoColumnRepository.findOne({ where: { rid } });
    if (exists) {
      return this.generateRandomKey();
    }
    return rid;
  }

  /**
   * 查询专栏列表（分页）
   */
  async findAll(
    queryDto: QueryVideoColumnDto,
    userId?: string,
  ): Promise<PortResultType<VideoColumnListResponseDto>> {
    try {
      const { page = 1, pageSize = 10, keyword } = queryDto;
      const skip = (page - 1) * pageSize;

      // 使用 QueryBuilder 以支持关键词搜索
      const queryBuilder = this.videoColumnRepository
        .createQueryBuilder('videoColumn')
        .leftJoinAndSelect('videoColumn.classify', 'classify')
        .leftJoin('classify.user', 'user')
        .addSelect(['user.userId', 'user.company', 'user.name'])
        .orderBy('videoColumn.created_at', 'DESC')
        .skip(skip)
        .take(pageSize);

      // 构建查询条件
      const conditions: string[] = [];
      const params: Record<string, string> = {};

      // 如果传入了 userId，添加用户过滤条件
      if (userId) {
        conditions.push('user.userId = :userId');
        params.userId = userId;
      }

      // 如果有关键词，添加搜索条件（搜索专栏名称、简介、介绍）
      if (keyword) {
        conditions.push(
          '(videoColumn.columnName LIKE :keyword OR videoColumn.columnIntro LIKE :keyword OR videoColumn.columnDesc LIKE :keyword)',
        );
        params.keyword = `%${keyword}%`;
      }

      // 如果有条件，应用 where 子句
      if (conditions.length > 0) {
        queryBuilder.where(conditions.join(' AND '), params);
      }

      const [list, total] = await queryBuilder.getManyAndCount();

      // 不返回密码字段，并只返回 user 的 id、company、name
      const safeList = list.map(({ accessPassword, classify, ...rest }) => {
        const safeClassify = classify
          ? {
              ...classify,
              user: classify.user
                ? {
                    userId: classify.user.userId,
                    company: classify.user.company,
                    name: classify.user.name,
                  }
                : null,
            }
          : null;
        return {
          ...rest,
          appearanceStyle: this.normalizeAppearanceStyle(rest.appearanceStyle),
          classify: safeClassify,
        };
      });

      const statList = await Promise.all(
        safeList.map(async (v) => {
          const [stat, videoCount] = await Promise.all([
            this.getVideoColumnStat(v.columnId),
            this.classifyService.getVideoCountByClassifyId(v.columnId),
          ]);
          return {
            ...v,
            ...stat,
            videoCount,
          };
        }),
      );

      return portResult.success('获取专栏列表成功', {
        list: statList,
        total,
        page,
        pageSize,
      });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '获取专栏列表失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '获取专栏列表失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 根据ID查询专栏详情
   */
  @RedisCache({ prefix: COLUMN_DETAIL_CACHE })
  async findOne(
    rid: string,
  ): Promise<PortResultType<VideoColumn & { videoCount: number }>> {
    try {
      const select:
        | FindOptionsSelect<VideoColumn>
        | FindOptionsSelectByString<VideoColumn>
        | undefined = {
        columnId: true,
        rid: true,
        columnName: true,
        columnIntro: true,
        coverUrl: true,
        columnDesc: true,
        publishChannel: true,
        shelfStatus: true,
        shelfAt: true,
        accessType: true,
        accessPassword: true,
        created_at: true,
        updated_at: true,
        formTemplateId: true,
        formNeedReview: true,
        formShowBeforeSubscribe: true,
        appearanceStyle: true,
        antiRecordConfig: true,
        formTemplate: {
          id: true,
          name: true,
        },
        accessPermissions: {
          id: true,
          type: true,
          value: true,
          vtag: {
            id: true,
            name: true,
          },
        },
        classify: {
          classifyId: true,
          user: {
            userId: true,
          },
        },
      };
      const relations: string[] = [
        'accessPermissions',
        'accessPermissions.vtag',
        'formTemplate',
        'classify',
        'classify.user',
      ];
      let videoColumn = await this.videoColumnRepository.findOne({
        select,
        where: { rid },
        relations,
      });

      if (!videoColumn) {
        videoColumn = await this.videoColumnRepository.findOne({
          select,
          where: { columnId: parseInt(rid, 10) },
          relations,
        });
        if (!videoColumn) {
          throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
        }
      }

      console.log('videoColumn', videoColumn);
      // 存量/异常数据兜底（决策 D4）：管理端 detail 与观看端 :rid 共用本出口
      videoColumn.appearanceStyle = this.normalizeAppearanceStyle(
        videoColumn.appearanceStyle,
      );
      // 专栏级防录屏配置（需求3）：库内 JSON 串 → 完整对象回显（§2.2）；
      // 公开观看端的最小暴露由 controller 按调用方裁剪（§2.3）
      const antiRecord = parseColumnAntiRecordConfig(
        videoColumn.antiRecordConfig,
      );
      const videoCount = await this.classifyService.getVideoCountByClassifyId(
        videoColumn.columnId,
      );

      // 如果 accessPermissions 中有 type 为 viewer_id 的项，需要获取用户的昵称和手机号
      if (
        videoColumn.accessPermissions &&
        videoColumn.accessPermissions.length > 0
      ) {
        const viewerIdPermissions = videoColumn.accessPermissions.filter(
          (permission) => permission.type === AccessPermissionType.VIEWER_ID,
        );

        if (viewerIdPermissions.length > 0) {
          const viewerIds = viewerIdPermissions.map((p) => p.value);
          const viewers = await this.defaultDataSource.manager.find(Viewer, {
            where: { id: In(viewerIds) },
            select: ['id', 'nickname', 'phone', 'avatar'],
          });

          // 创建 viewerId 到 viewer 信息的映射（含用户姓名，按专栏 owner 取 viewer_to_user）
          const ownerUserId = videoColumn.classify?.user?.userId;
          const realNameByViewerId = new Map<string, string>();
          if (ownerUserId) {
            const viewerToUserRows = await this.defaultDataSource.manager.find(
              ViewerToUser,
              {
                where: { userId: ownerUserId, viewerId: In(viewerIds) },
                select: ['viewerId', 'realName'],
              },
            );
            viewerToUserRows.forEach((row) => {
              realNameByViewerId.set(row.viewerId, row.realName || '');
            });
          }

          const viewerMap = new Map<
            string,
            {
              nickname: string;
              phone: string;
              avatar: string;
              realName: string;
            }
          >();
          viewers.forEach((viewer) => {
            viewerMap.set(viewer.id, {
              nickname: viewer.nickname,
              phone: viewer.phone,
              avatar: viewer.avatar,
              realName: realNameByViewerId.get(viewer.id) || '',
            });
          });

          // 将用户信息添加到对应的权限项中
          videoColumn.accessPermissions = videoColumn.accessPermissions.map(
            (permission) => {
              if (permission.type === AccessPermissionType.VIEWER_ID) {
                const viewerInfo = viewerMap.get(permission.value);
                return {
                  ...permission,
                  viewerInfo: viewerInfo
                    ? {
                        nickname: viewerInfo.nickname,
                        phone: viewerInfo.phone,
                        avatar: viewerInfo.avatar,
                        realName: viewerInfo.realName,
                      }
                    : null,
                };
              }
              return permission;
            },
          );
        }
      }

      // 原始 JSON 串（antiRecordConfig）不下发（观看端最小暴露，§2.3），统一走 antiRecord 对象
      const { antiRecordConfig: _rawAntiRecordConfig, ...columnDetail } =
        videoColumn;
      return portResult.success('获取专栏详情成功', {
        ...columnDetail,
        videoCount,
        antiRecord,
      });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '获取专栏详情失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '获取专栏详情失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 防录屏身份部件预取（D3/D4/D13/D14/D20/D21）：
   * displayName = real_name || nickname；phoneLast4 = 手机后四位。
   * 最终 username 由 MarqueeService 按 nickname / nicknamePhone 组装，
   * 避免「仅昵称」误带手机号；跑马灯/水印类型不同时各取所需。
   * nickname/phone 变更不做跨 owner 扫描删除，依赖 10 分钟 TTL。
   */
  @RedisCache({ prefix: ANTI_RECORD_IDENTITY_CACHE, ttl: 600 })
  async getAntiRecordIdentity(
    viewerId: string,
    ownerUserId: string,
  ): Promise<{ displayName: string; phoneLast4: string }> {
    const viewer = await this.defaultDataSource.manager.findOne(Viewer, {
      where: { id: viewerId },
      select: ['id', 'nickname', 'phone'],
    });
    let realName = '';
    if (ownerUserId) {
      const link = await this.defaultDataSource.manager.findOne(ViewerToUser, {
        where: { viewerId, userId: ownerUserId },
        select: ['id', 'realName'],
      });
      realName = link?.realName || '';
    }
    const displayName = resolveDisplayName(realName, viewer?.nickname || '');
    if (!displayName) {
      throw new HttpException('观众昵称为空', HttpStatus.NOT_FOUND);
    }
    return {
      displayName,
      phoneLast4: phoneLast4(viewer?.phone || ''),
    };
  }

  /**
   * 专栏防录屏身份预取（D20/D21 合并接口）：
   * - ownerUserId 恒为专栏所属主账号（与已发布 `:rid/anti-record-identity` 一致）
   * - 可选 vid：生效配置与 MarqueeService 同口径——
   *   getEnabledColumnConfig(rid, vPoolId) 命中（专栏开且 vid 属专栏）→ 专栏配置；
   *   否则 → 该视频 video_pool.ext；
   *   无 vid（旧客户端）→ 仅专栏配置（与发布版行为一致）
   * - vid 前 10 位若与专栏 owner 不一致：400（D10 专栏视频恒属专栏 owner，合法流量不应触发）
   * - phoneLast4 在 @RedisCache 的 getAntiRecordIdentity 之后按 needsPhoneLast4 裁剪
   */
  async getAntiRecordIdentityForColumn(
    viewerId: string,
    rid: string,
    vid?: string,
  ): Promise<{ displayName: string; phoneLast4: string }> {
    const ownerUserId = await this.getUserIdByColumnRid(rid);
    if (!ownerUserId) {
      throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
    }
    const vidTrim = (vid || '').trim();
    if (vidTrim) {
      const ownerFromVid = vidTrim.substring(0, 10);
      if (ownerFromVid !== ownerUserId) {
        throw new HttpException(
          'vid 与专栏所属帐号不匹配',
          HttpStatus.BAD_REQUEST,
        );
      }
    }
    const parts = await this.getAntiRecordIdentity(viewerId, ownerUserId);
    if (!vidTrim) {
      const column = await this.videoColumnRepository.findOne({
        where: { rid },
        select: ['columnId', 'antiRecordConfig'],
      });
      const config = parseColumnAntiRecordConfig(column?.antiRecordConfig);
      return withPhoneLast4ByExt(parts, toAntiRecordExtLike(config));
    }
    const ext = await this.resolveEffectiveAntiRecordExt(vidTrim, rid);
    return withPhoneLast4ByExt(parts, ext);
  }

  private async resolveEffectiveAntiRecordExt(
    vid: string,
    rid?: string,
  ): Promise<AntiRecordExtLike> {
    const vPoolId = getVPoolIdFromVid(vid);
    const ownerFromVid = (vid || '').substring(0, 10);
    if (rid && rid.trim() && vPoolId) {
      const columnConfig =
        await this.columnAntiRecordContext.getEnabledColumnConfig(
          rid.trim(),
          vPoolId,
        );
      if (columnConfig) {
        return toAntiRecordExtLike(columnConfig);
      }
    }
    if (!ownerFromVid || !vPoolId) {
      return { marqueeEnabled: 'N', watermarkEnabled: 'N' };
    }
    const videoPoolRepository =
      VideoPoolEntityFactory.getRepository(ownerFromVid);
    const videoPool = await videoPoolRepository.findOne({
      where: { video_pool_id: vPoolId },
      select: ['video_pool_id', 'ext'],
    });
    return parseJson(videoPool?.ext) || {};
  }

  /**
   * 专栏视频项挂 antiRecordEnabled（§2.3）：单视频自身 video_pool.ext 口径。
项挂 antiRecordEnabled（§2.3）：单视频自身 video_pool.ext 口径。
   *
   * D10（2026-09-10 Operator 裁决）：专栏视频恒属专栏 owner 帐号（后台选择器只列
   * 自己的视频，不存在跨帐号数据）→ 直接用 owner 的 userid 取**单个** video_pool 分表，
   * 一次 `IN` 查询取全部 ext；不按 vid 前缀分组查多 shard（过度防御，已否掉），
   * 也禁止逐视频 N 次查询（N+1）。
   *
   * @param ownerUserId 专栏所属用户 id（由调用方从专栏上下文解析）
   * @param list        专栏视频列表，就地写入 antiRecordEnabled
   */
  private async attachVideoAntiRecordEnabled(
    ownerUserId: string | null,
    list: Array<{ videoPoolId: string; antiRecordEnabled?: boolean }>,
  ): Promise<void> {
    const enabledMap = new Map<string, boolean>();
    const poolIds = list
      .map((item) => getVPoolIdFromVid(item.videoPoolId || ''))
      .filter((poolId) => !!poolId);
    if (ownerUserId && poolIds.length > 0) {
      const videoPoolRepository =
        VideoPoolEntityFactory.getRepository(ownerUserId);
      const rows = await videoPoolRepository.find({
        where: { video_pool_id: In(poolIds), userid: ownerUserId },
        select: ['video_pool_id', 'ext'],
      });
      for (const row of rows) {
        enabledMap.set(
          row.video_pool_id || '',
          isExtAntiRecordEnabled(parseJson(row.ext) || {}),
        );
      }
    }
    for (const item of list) {
      item.antiRecordEnabled =
        enabledMap.get(getVPoolIdFromVid(item.videoPoolId)) ?? false;
    }
  }

  async delFindOneCache(rid: string): Promise<void> {
    await deleteRedisCache('findOne', [rid], {
      prefix: COLUMN_DETAIL_CACHE,
    });
  }

  /**
   * 根据专栏 id（rid 或 columnId）获取专栏所属用户 id
   */
  private getColumnOwnerUserId(
    videoColumn: VideoColumn & {
      classify?: { user?: { userId?: string } };
    },
    fallbackUserId?: string,
  ): string | null {
    return fallbackUserId || videoColumn.classify?.user?.userId || null;
  }

  private async resolveColumnPurgeEntries(
    columns: Array<{ rid: string; userId?: string | null }>,
  ): Promise<Array<{ rid: string; userId: string }>> {
    const entries: Array<{ rid: string; userId: string }> = [];
    for (const column of columns) {
      const userId =
        column.userId || (await this.getUserIdByColumnRid(column.rid));
      if (userId) {
        entries.push({ rid: column.rid, userId });
      }
    }
    return entries;
  }

  async getUserIdByColumnRid(rid: string): Promise<string | null> {
    let videoColumn = await this.videoColumnRepository.findOne({
      where: { rid },
      relations: ['classify', 'classify.user'],
    });
    if (!videoColumn) {
      const parsed = parseInt(rid, 10);
      if (!Number.isNaN(parsed)) {
        videoColumn = await this.videoColumnRepository.findOne({
          where: { columnId: parsed },
          relations: ['classify', 'classify.user'],
        });
      }
    }
    return videoColumn?.classify?.user?.userId ?? null;
  }

  /**
   * 更新专栏
   */
  /* eslint-disable-next-line sonarjs/cognitive-complexity -- 专栏更新逻辑分支较多，暂不拆分 */
  async update(
    id: number,
    updateDto: UpdateVideoColumnDto,
    userId: string,
  ): Promise<PortResultType<{ videoColumn: VideoColumn }>> {
    try {
      const videoColumn = await this.videoColumnRepository.findOne({
        where: { columnId: id },
      });

      if (!videoColumn) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      // 验证定时上架时必须有上架时间
      if (
        updateDto.shelfStatus === ShelfStatus.SCHEDULED_ON_SHELF &&
        !updateDto.shelfAt
      ) {
        throw new HttpException(
          '定时上架时必须填写上架时间',
          HttpStatus.BAD_REQUEST,
        );
      }

      // 验证密码获取形式时必须有密码
      if (updateDto.accessType === AccessType.PASSWORD) {
        if (
          !updateDto.accessPassword ||
          !/^[a-zA-Z0-9]{3,12}$/.test(updateDto.accessPassword)
        ) {
          throw new HttpException(
            '密码获取形式时必须填写3-12位数字或字母的密码',
            HttpStatus.BAD_REQUEST,
          );
        }
      }

      // 更新字段
      if (updateDto.columnName !== undefined) {
        videoColumn.columnName = updateDto.columnName;
      }
      if (updateDto.columnIntro !== undefined) {
        videoColumn.columnIntro = updateDto.columnIntro;
      }
      if (updateDto.coverUrl !== undefined) {
        videoColumn.coverUrl = updateDto.coverUrl;
      }
      if (updateDto.columnDesc !== undefined) {
        videoColumn.columnDesc = updateDto.columnDesc;
      }
      if (updateDto.publishChannel !== undefined) {
        videoColumn.publishChannel = 'web';
      }
      if (updateDto.shelfStatus !== undefined) {
        videoColumn.shelfStatus = updateDto.shelfStatus;
      }
      if (updateDto.shelfAt !== undefined) {
        videoColumn.shelfAt = updateDto.shelfAt
          ? new Date(updateDto.shelfAt)
          : null;
      }
      if (updateDto.accessType !== undefined) {
        videoColumn.accessType = updateDto.accessType;
        // 如果改为免费，清空密码
        if (updateDto.accessType === AccessType.FREE) {
          videoColumn.accessPassword = '';
        }
        if (updateDto.accessType !== AccessType.PREMISSION) {
          await this.whitelistService.removeAccessPermission(
            { columnId: videoColumn.columnId },
            userId,
          );
        }
      }
      if (updateDto.accessPassword !== undefined) {
        videoColumn.accessPassword = updateDto.accessPassword;
      }
      if (updateDto.appearanceStyle !== undefined) {
        videoColumn.appearanceStyle = updateDto.appearanceStyle;
      }

      // 专栏级防录屏配置（需求3，§2.2 更新语义）：
      // 缺省 = 不改动；显式传（含 {enabled:false}）= 统一写回 JSON
      if (updateDto.antiRecord !== undefined) {
        videoColumn.antiRecordConfig = serializeColumnAntiRecordConfig(
          updateDto.antiRecord,
        );
      }

      // 更新信息登记表单配置 formSetting
      if (updateDto.formSetting !== undefined) {
        if (updateDto.formSetting.formTemplateId !== undefined) {
          videoColumn.formTemplateId = updateDto.formSetting.formTemplateId;
        }
        if (updateDto.formSetting.formNeedReview !== undefined) {
          videoColumn.formNeedReview = updateDto.formSetting.formNeedReview;
        }
        if (updateDto.formSetting.formShowBeforeSubscribe !== undefined) {
          videoColumn.formShowBeforeSubscribe =
            updateDto.formSetting.formShowBeforeSubscribe;
        }
      } else {
        // 未传 formSetting 代表关闭信息登记，取消与表单模板的关联
        videoColumn.formTemplateId = null;
        videoColumn.formNeedReview = false;
        videoColumn.formShowBeforeSubscribe = false;
      }

      // 更新权限设置：如果明确传入了 accessPermissions
      if (updateDto.accessPermissions !== undefined) {
        // 先删除该专栏的所有旧权限
        await this.whitelistService.removeAccessPermission(
          { columnId: videoColumn.columnId },
          userId,
        );
        // 如果有新权限，则添加
        if (updateDto.accessPermissions.length > 0) {
          await this.whitelistService.addAccessPermission(
            {
              columnId: videoColumn.columnId,
              settings: updateDto.accessPermissions,
            },
            userId,
          );
        }
      }

      const updated = await this.videoColumnRepository.save(videoColumn);
      await this.delFindOneCache(videoColumn.rid);
      await this.delFindOneCache(String(id));
      await this.delColumnWatchCDNCache([{ rid: videoColumn.rid, userId }]);
      return portResult.success('更新专栏成功', { videoColumn: updated });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '更新专栏失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException('更新专栏失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * 删除专栏
   */
  async remove(id: number): Promise<PortResultType<void>> {
    try {
      const videoColumn = await this.videoColumnRepository.findOne({
        where: { columnId: id },
        relations: ['classify', 'classify.user'],
      });

      if (!videoColumn) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      const ownerUserId = this.getColumnOwnerUserId(videoColumn);

      // D18 第 5 条（顺序要求，评审 M1）：清观看端学习资料缓存必须在删列**之前**。
      // 本仓 `synchronize` 会按实体的 `onDelete: CASCADE` 建出 `classify.classifyId → video_column`
      // 外键，删列会级联清掉 `classify_video`，之后再枚举 vid 就查不到了 → `前缀:rid_<vid>` 静默残留。
      // 所以先拿 vid 清 key，再 remove；失败只记日志、不影响删除结果。
      await clearWatchLearningMaterialCacheForColumns(
        [{ rid: videoColumn.rid, columnId: videoColumn.columnId }],
        this.defaultDataSource,
      );

      await this.videoColumnRepository.remove(videoColumn);

      await this.delFindOneCache(videoColumn.rid);
      await this.delColumnWatchCDNCache([
        { rid: videoColumn.rid, userId: ownerUserId },
      ]);
      return portResult.success('删除专栏成功');
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '删除专栏失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException('删除专栏失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * 批量更新专栏上架状态
   */
  async batchUpdateShelfStatus(
    ids: number[],
    shelfStatus: ShelfStatus.NOT_ON_SHELF | ShelfStatus.IMMEDIATELY_ON_SHELF,
  ): Promise<PortResultType<{ successCount: number; failCount: number }>> {
    try {
      if (!ids || ids.length === 0) {
        throw new HttpException('专栏ID数组不能为空', HttpStatus.BAD_REQUEST);
      }

      // 查询所有需要更新的专栏
      const videoColumns = await this.videoColumnRepository.find({
        where: { columnId: In(ids) },
        relations: ['classify', 'classify.user'],
      });

      if (videoColumns.length === 0) {
        throw new HttpException('未找到任何专栏', HttpStatus.NOT_FOUND);
      }

      // 批量更新上架状态
      const setData: QueryDeepPartialEntity<VideoColumn> = { shelfStatus };
      if (shelfStatus === ShelfStatus.IMMEDIATELY_ON_SHELF) {
        setData.shelfAt = new Date();
      }
      const updateResult = await this.videoColumnRepository.update(
        { columnId: In(ids) },
        setData,
      );

      // 清除缓存
      for (const v of videoColumns) {
        await this.delFindOneCache(v.rid);
        await this.delFindOneCache(String(v.columnId));
      }

      const successCount = updateResult.affected || 0;
      const failCount = ids.length - successCount;

      await this.delColumnWatchCDNCache(
        videoColumns.map((v) => ({
          rid: v.rid,
          userId: this.getColumnOwnerUserId(v),
        })),
      );

      return portResult.success('批量更新上架状态成功', {
        successCount,
        failCount,
      });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '批量更新上架状态失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '批量更新上架状态失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 批量删除专栏
   */
  async batchRemove(
    ids: number[],
  ): Promise<PortResultType<{ successCount: number; failCount: number }>> {
    try {
      if (!ids || ids.length === 0) {
        throw new HttpException('专栏ID数组不能为空', HttpStatus.BAD_REQUEST);
      }

      // 查询所有需要删除的专栏
      const videoColumns = await this.videoColumnRepository.find({
        where: { columnId: In(ids) },
        relations: ['classify', 'classify.user'],
      });

      if (videoColumns.length === 0) {
        throw new HttpException('未找到任何专栏', HttpStatus.NOT_FOUND);
      }

      // D18 第 5 条（顺序要求，评审 M1）：清观看端学习资料缓存必须在删列**之前**——
      // 本地 `synchronize` 会按实体 `onDelete: CASCADE` 建出 `classify.classifyId → video_column` 外键，
      // 删列会级联清掉 `classify_video`，之后枚举 vid 就查不到 → `前缀:rid_<vid>` 静默残留。
      // 所以先用这批 vid 清精确 key，再执行删除（精确 key、不扫库）。
      await clearWatchLearningMaterialCacheForColumns(
        videoColumns.map((v) => ({ rid: v.rid, columnId: v.columnId })),
        this.defaultDataSource,
      );

      // 批量删除
      const deleteResult = await this.videoColumnRepository.delete({
        columnId: In(ids),
      });

      const successCount = deleteResult.affected || 0;
      const failCount = ids.length - successCount;

      // 清除缓存
      for (const v of videoColumns) {
        await this.delFindOneCache(v.rid);
      }

      await this.delColumnWatchCDNCache(
        videoColumns.map((v) => ({
          rid: v.rid,
          userId: this.getColumnOwnerUserId(v),
        })),
      );

      return portResult.success('批量删除专栏成功', {
        successCount,
        failCount,
      });
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '批量删除专栏失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '批量删除专栏失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async subscribe(options: {
    rid: string;
    viewer: Viewer;
    bodyDto: VideoColumnSubscribeParamDto;
  }): Promise<PortResultType<unknown>> {
    try {
      const {
        rid,
        viewer,
        bodyDto: { password, phone },
      } = options;
      const videoColumn = await this.videoColumnRepository.findOne({
        select: {
          columnId: true,
          accessType: true,
          accessPassword: true,
          shelfStatus: true,
          classify: { classifyId: true, user: { userId: true } },
        },
        where: { rid },
        relations: ['classify', 'classify.user'],
      });

      if (!videoColumn) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      if (await this.viewerService.checkIfBlocked({
        rid,
        viewerId: viewer.id,
        phone: phone || viewer.phone,
      })) {
        throw new HttpException(VIEWER_BLOCKED_MESSAGE, HttpStatus.FORBIDDEN);
      }

      if (
        videoColumn.accessType === 'password' &&
        videoColumn.accessPassword !== password
      ) {
        throw new HttpException('密码错误', HttpStatus.FORBIDDEN);
      }

      // 判断专栏是否已下架（1 = 立即上架）
      if (videoColumn.shelfStatus !== 1) {
        throw new HttpException('专栏未上架，无法订阅', HttpStatus.FORBIDDEN);
      }

      // 判断是否已订阅（幂等）
      const existedRelation = await this.videoColumnToViewerRepository.exists({
        where: {
          videoColumn: { columnId: videoColumn.columnId },
          viewer: { id: viewer.id },
        },
        relations: ['videoColumn', 'viewer'],
      });

      if (existedRelation) {
        return portResult.success('已订阅该专栏');
      }

      // 检查专栏是否配置了观看权限
      const hasPermissions =
        await this.videoColumnAccessPermissionRepository.exists({
          where: { columnId: videoColumn.columnId },
        });

      if (hasPermissions) {
        if (phone) {
          await this.viewerService.associateViewerToUser(
            viewer.id,
            videoColumn.classify.user.userId,
          );
          const result = await this.whitelistService.subscribeWithPhone({
            dto: { rid, phone, password },
            viewerId: viewer.id,
            userId: videoColumn.classify.user.userId,
          });
          if (!result.success) {
            return result;
          }
          // 手机号合并可能把旧观众的订阅改挂到当前观众，不能再插一条。
          const mergedRelation =
            await this.videoColumnToViewerRepository.exists({
              where: {
                videoColumn: { columnId: videoColumn.columnId },
                viewer: { id: viewer.id },
              },
            });
          if (mergedRelation) {
            this.delIsSubscribedCache(rid, viewer.id);
            return portResult.success('订阅专栏成功');
          }
        } else {
          const eligibility =
            await this.whitelistService.checkSubscriptionEligibility({
              columnId: videoColumn.columnId,
              viewerId: viewer.id,
              userId: videoColumn.classify.user.userId,
            });
          if (!eligibility.eligible) {
            if (eligibility.requirePhone) {
              return portResult.info(
                eligibility.reason || '请填写手机号码以验证订阅资格',
                501,
              );
            }
            throwColumnAuthError(
              (eligibility.code as ColumnAuthErrorCodeType) ||
                ColumnAuthErrorCode.Z005,
            );
          }
        }
      }

      const userId = await this.classifyService.getUserIdByClassifyId(
        videoColumn.columnId,
      );
      const relation = this.videoColumnToViewerRepository.create({
        videoColumn,
        viewer,
        userId,
      });

      await this.videoColumnToViewerRepository.save(relation);
      this.delIsSubscribedCache(rid, viewer.id);

      await this.viewerService.associateViewerToUser(viewer.id, userId);
      return portResult.success('订阅专栏成功');
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '订阅专栏失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException('订阅专栏失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * 判断观众是否已订阅指定的专栏
   * @param rid 专栏8位字符串ID
   * @param viewer 观众对象或观众ID
   * @returns 是否已订阅
   */
  @RedisCache({ prefix: 'video_column_is_subscribed_1' })
  async isSubscribed(rid: string, viewerId: string): Promise<boolean> {
    try {
      return await this.videoColumnToViewerRepository.exists({
        where: {
          videoColumn: { rid },
          viewer: { id: viewerId },
        },
      });
    } catch (error: unknown) {
      // 查询失败时返回 false，避免影响调用方
      return false;
    }
  }

  async delIsSubscribedCache(rid: string, viewerId: string): Promise<void> {
    await deleteRedisCache('isSubscribed', [rid, viewerId], {
      prefix: 'video_column_is_subscribed_1',
    });
  }

  /**
   * 将视频添加到专栏
   * @param columnId 专栏ID
   * @param videoId 视频ID（video_pool_id）
   * @param userId 用户ID
   * @returns 操作结果
   */
  async addVideoToColumn(
    columnId: number,
    vids: string[],
    userId: string,
  ): Promise<PortResultType<void>> {
    try {
      // 验证专栏是否存在
      const videoColumn = await this.videoColumnRepository.findOne({
        where: { columnId },
      });

      if (!videoColumn) {
        throw new HttpException('专栏不存在', HttpStatus.BAD_REQUEST);
      }

      // 专栏和分类是一对一关系，classifyId = columnId
      const classifyId = columnId;

      // 调用 ClassifyService 添加视频到分类
      const result = await this.classifyService.addMultipleVideosToClassify({
        classifyId,
        vids,
        userId,
      });

      if (result === null) {
        return portResult.success('视频已存在于该专栏中');
      }

      await this.delColumnWatchCDNCache([{ rid: videoColumn.rid, userId }]);

      return portResult.success('视频已成功添加到专栏');
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '添加视频到专栏失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '添加视频到专栏失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 从专栏中移除视频
   * @param columnId 专栏ID
   * @param vids 视频ID列表（video_pool_id）
   * @param userId 用户ID
   * @returns 操作结果
   */
  async removeVideoFromColumn(
    columnId: number,
    vids: string[],
    userId: string,
  ): Promise<PortResultType<void>> {
    try {
      // 验证专栏是否存在
      const videoColumn = await this.videoColumnRepository.findOne({
        where: { columnId },
      });

      if (!videoColumn) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      // 专栏和分类是一对一关系，classifyId = columnId
      const classifyId = columnId;

      // 调用 ClassifyService 从分类中移除视频
      const removedCount =
        await this.classifyService.removeMultipleVideosFromClassify({
          classifyId,
          vids,
          userId,
        });

      if (removedCount === 0) {
        return portResult.success('视频不存在于该专栏中');
      }

      await this.delColumnWatchCDNCache([{ rid: videoColumn.rid, userId }]);

      return portResult.success(`已成功从专栏中移除 ${removedCount} 个视频`);
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '从专栏中移除视频失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '从专栏中移除视频失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 调整专栏内视频顺序
   * @param columnId 专栏ID
   * @param dto 排序参数
   */
  async changeVideoOrder(
    columnId: number,
    dto: ChangeVideoOrderDto,
  ): Promise<PortResultType<void>> {
    try {
      const videoColumn = await this.videoColumnRepository.findOne({
        where: { columnId },
        relations: ['classify', 'classify.user'],
      });

      if (!videoColumn) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      await this.classifyService.changeVideoOrder({
        classifyId: columnId,
        currentIndex: dto.currentIndex,
        newIndex: dto.newIndex,
      });

      await this.delColumnWatchCDNCache([
        {
          rid: videoColumn.rid,
          userId: this.getColumnOwnerUserId(videoColumn),
        },
      ]);

      return portResult.success('更新专栏视频顺序成功');
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '更新专栏视频顺序失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '更新专栏视频顺序失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getVideosByRid(options: {
    rid: string;
    queryDto: QueryVideoColumnDto;
    checkShelfStatus?: boolean;
  }) {
    const { rid, queryDto, checkShelfStatus } = options;
    const videoColumn = await this.videoColumnRepository.findOne({
      where: { rid },
    });

    if (!videoColumn) {
      throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
    }

    return await this.getVideosByColumnIdWithViewerCount({
      columnId: videoColumn.columnId,
      queryDto,
      checkShelfStatus: checkShelfStatus || false,
    });
  }

  /**
   * 根据专栏ID获取视频列表（分页）
   */
  async getVideosByColumnId(options: {
    columnId: number;
    queryDto: QueryVideoColumnDto;
    checkShelfStatus?: boolean;
  }): Promise<VideoColumnVideoListResponseDto> {
    const { columnId, queryDto, checkShelfStatus = false } = options;
    try {
      const {
        page = 1,
        pageSize = 10,
        keyword,
        includeIntro = false,
      } = queryDto;

      // 如果检查上架状态，先验证专栏是否已上架
      if (checkShelfStatus) {
        const column = await this.videoColumnRepository.findOne({
          where: { columnId },
          select: ['columnId', 'shelfStatus'],
        });

        if (!column) {
          throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
        }

        if (column.shelfStatus !== 1) {
          throw new HttpException('专栏未上架', HttpStatus.FORBIDDEN);
        }
      }

      const result = await this.classifyService.getVideosByClassifyId({
        classifyId: columnId,
        page,
        pageSize,
        keyword,
        includeIntro,
      });
      const list = result?.list ?? [];
      // 单视频自身防录屏开关（§2.3，D2 的「专栏关但视频开」判定用）：
      // 放在本方法而非 WithViewerCount 包装层，保证 GET /video-column/:rid/videos 与
      // 管理端列表两条路径都带该字段，且每次请求只多一次分表 IN 查询。
      // D10：专栏视频恒属专栏 owner 帐号 → 用 columnId（= classifyId）解析 owner userid，
      // 单分表一次 IN 查询；不按 vid 前缀分组，不逐视频查（N+1）。
      // 注：getVideosByClassifyId 在 classify/user 缺失时已抛 404，故拿到列表时 owner 必可解析。
      const ownerUserId = list.length
        ? await this.classifyService.getUserIdByClassifyId(columnId)
        : '';
      await this.attachVideoAntiRecordEnabled(ownerUserId, list);
      return result;
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '获取专栏视频列表失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '获取专栏视频列表失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getVideosByColumnIdWithViewerCount(options: {
    columnId: number;
    queryDto: QueryVideoColumnDto;
    checkShelfStatus: boolean;
  }) {
    const { columnId, queryDto, checkShelfStatus } = options;
    const result = await this.getVideosByColumnId({
      columnId,
      queryDto,
      checkShelfStatus,
    });
    const list: (VideoColumnVideoListResponseItemDto & {
      viewCount: number;
      viewerCount: number;
    })[] = result.list.map((v) => ({ ...v, viewCount: 0, viewerCount: 0 }));
    if (list.length > 0) {
      await Promise.all(
        list.map(async (v) => {
          const { viewCount, viewerCount } = await this.getVideoViewCount(
            columnId,
            v.videoPoolId,
          );
          v.viewCount = viewCount;
          v.viewerCount = viewerCount;
        }),
      );
    }
    // antiRecordEnabled 已在 getVideosByColumnId 内挂载（复制对象时随字段带出），此处不重复查询
    return { ...result, list };
  }

  async recordVideoView(options: {
    rid: string;
    videoId: string;
    viewerToken: string;
  }) {
    try {
      const { rid, videoId, viewerToken } = options;
      const viewer = parseJson(await this.redis.get(viewerToken));
      if (!viewer) {
        throw new HttpException('观众不存在', HttpStatus.NOT_FOUND);
      }
      if (viewer.jwtType !== 'viewer') {
        throw new HttpException('观众Token无效', HttpStatus.BAD_REQUEST);
      }
      if (!viewer.id) {
        throw new HttpException('观众ID不存在', HttpStatus.BAD_REQUEST);
      }
      // 确保 viewer.id 是字符串类型
      if (typeof viewer.id !== 'string') {
        throw new HttpException('观众ID格式错误', HttpStatus.BAD_REQUEST);
      }
      const viewerId = viewer.id;
      const key = `${VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT}:${rid}:${videoId}:${viewerId}`;
      await this.redis
        .pipeline()
        .incr(key)
        .sadd(VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT_PENDING, key)
        .exec();
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '记录视频浏览失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '记录视频浏览失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async processVideoViewCountPending() {
    let keys: string[] = [];
    do {
      keys = await this.redis.spop(
        VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT_PENDING,
        10,
      );
      await Promise.all(
        keys.map(async (key) => {
          const result = await this.redis.multi().get(key).del(key).exec();
          if (!result || result.length < 1) {
            return;
          }
          const firstResult = result[0];
          if (!firstResult || firstResult.length < 2) {
            return;
          }
          const [, countStr] = firstResult;
          const viewCount = parseInt(String(countStr));
          if (isNaN(viewCount)) {
            return;
          }
          const parts = key.split(':');
          const rid = parts[1];
          const [, , videoId, viewerId] = parts;
          if (!rid || !videoId || !viewerId) {
            return;
          }
          await this.defaultDataSource.transaction(async (manager) => {
            const videoColumn = await manager
              .getRepository(VideoColumn)
              .findOne({
                where: { rid },
              });
            if (!videoColumn) {
              return;
            }
            const columnId = videoColumn.columnId;
            const statRepository = manager.getRepository(VideoColumnViewerStat);
            const exists = await statRepository.exists({
              where: {
                columnId,
                videoId,
                viewerId,
              },
            });
            if (exists) {
              await statRepository
                .createQueryBuilder()
                .update(VideoColumnViewerStat)
                .set({
                  videoView: () => `videoView + ${viewCount}`,
                  updated_at: new Date(),
                })
                .where('columnId = :columnId', { columnId })
                .andWhere('videoId = :videoId', { videoId })
                .andWhere('viewerId = :viewerId', { viewerId })
                .execute();
              return;
            }
            // 先获取或创建 VideoColumnToViewer 关系
            const videoColumnToViewerRepository =
              manager.getRepository(VideoColumnToViewer);
            const videoColumnToViewer =
              await videoColumnToViewerRepository.findOne({
                where: {
                  videoColumn: { columnId },
                  viewer: { id: viewerId },
                },
              });

            if (!videoColumnToViewer) {
              // 关系不存在
              return;
            }

            await statRepository.save({
              videoId,
              viewerId,
              columnId,
              videoView: viewCount,
              videoColumnToViewerRelationId: videoColumnToViewer.relationId,
            });
          });
        }),
      );
    } while (keys.length > 0);
  }

  /**
   * 获取专栏下指定视频的浏览总数
   * @param columnId 专栏ID
   * @param videoId 视频ID
   * @returns 浏览总数
   */
  @RedisCache({
    prefix: 'video_column_viewer_video_view_count',
    ttl: VIDEO_VIEW_COUNT_CRON_INTERVAL_SECONDS,
  })
  async getVideoViewCount(
    columnId: number,
    videoId: string,
  ): Promise<{ viewCount: number; viewerCount: number }> {
    const [viewerCount, viewerCountDistinct] = await Promise.all<
      [
        Promise<{ total: string | number | null } | undefined>,
        Promise<{ distinctViewerCount: string | number | null } | undefined>,
      ]
    >([
      this.videoColumnViewerStatRepository
        .createQueryBuilder('stat')
        .select('SUM(stat.videoView)', 'total')
        .where('stat.columnId = :columnId', { columnId })
        .andWhere('stat.videoId = :videoId', { videoId })
        .getRawOne<{ total: string | number | null }>(),
      this.videoColumnViewerStatRepository
        .createQueryBuilder('stat')
        .select('COUNT(DISTINCT stat.viewerId)', 'distinctViewerCount')
        .where('stat.columnId = :columnId', { columnId })
        .andWhere('stat.videoId = :videoId', { videoId })
        .getRawOne<{ distinctViewerCount: string | number | null }>(),
    ]);

    // 可以将访客量（distinctViewerCount）附加到结果（如有需要），这里只是查询获得
    return {
      viewCount: viewerCount?.total
        ? parseInt(String(viewerCount.total), 10)
        : 0,
      viewerCount: viewerCountDistinct?.distinctViewerCount
        ? parseInt(String(viewerCountDistinct.distinctViewerCount), 10)
        : 0,
    };
  }

  /**
   * 获取专栏下的浏览总数
   * @param columnId 专栏ID
   * @returns 浏览总数
   */
  async getViewCount(columnId: number): Promise<number> {
    const result = await this.videoColumnViewerStatRepository
      .createQueryBuilder('stat')
      .select('SUM(stat.videoView)', 'total')
      .where('stat.columnId = :columnId', { columnId })
      .getRawOne<{ total: string | number | null }>();

    return result?.total ? parseInt(String(result.total), 10) : 0;
  }

  /**
   * 获取专栏下的浏览总人数（去重后的观众数）
   * @param columnId 专栏ID
   * @returns 浏览总人数
   */
  async getViewerCount(columnId: number): Promise<number> {
    const result = await this.videoColumnViewerStatRepository
      .createQueryBuilder('stat')
      .select('COUNT(DISTINCT stat.viewerId)', 'total')
      .where('stat.columnId = :columnId', { columnId })
      .getRawOne<{ total: string | number | null }>();

    return result?.total ? parseInt(String(result.total), 10) : 0;
  }

  /**
   * 获取专栏的订阅量
   * @param columnId 专栏ID
   * @returns 订阅量
   */
  async getSubscriptionCount(columnId: number): Promise<number> {
    return await this.videoColumnToViewerRepository.count({
      where: {
        videoColumn: { columnId },
      },
    });
  }

  /**
   * 获取专栏当前信息采集总数
   * @param columnId 专栏ID
   * @returns 信息采集记录总数
   */
  async getFormRecordCount(columnId: number): Promise<number> {
    return await this.viewerFormRecordRepository.count({
      where: { columnId },
    });
  }

  /**
   * 获取专栏的统计信息
   * @param columnId 专栏ID
   * @returns 统计信息
   */
  @RedisCache({
    prefix: 'video_column_stat_1',
    ttl: VIDEO_VIEW_COUNT_CRON_INTERVAL_SECONDS,
  })
  async getVideoColumnStat(columnId: number) {
    const [viewCount, viewerCount, subscriptionCount, formRecordCount] =
      await Promise.all([
        this.getViewCount(columnId),
        this.getViewerCount(columnId),
        this.getSubscriptionCount(columnId),
        this.getFormRecordCount(columnId),
      ]);
    return {
      viewCount,
      viewerCount: viewerCount,
      subscriptionCount,
      formRecordCount,
    };
  }

  /**
   * 获取专栏的订阅观众信息（包含头像、名称、微信openId、订阅时间、观看视频个数）
   * @param columnId 专栏ID
   * @param queryDto 查询参数（分页、关键词）
   * @returns 订阅观众信息列表
   * @description 优化版本：通过 JOIN 减少数据库查询次数，从3次优化到2次
   */
  async getSubscribedViewers(columnId: number, queryDto: QueryVideoColumnDto) {
    try {
      const { page = 1, pageSize = 10, keyword } = queryDto;
      const skip = (page - 1) * pageSize;

      // Mexico 专栏观众是 web_guest，订阅关系表里的人都应展示；
      // JOIN viewer.id 用 collation 归一，避免墨西哥库 utf8mb3 混用 500。
      const queryBuilder = this.videoColumnToViewerRepository
        .createQueryBuilder('vctv')
        .innerJoinAndMapOne(
          'vctv.viewer',
          Viewer,
          'viewer',
          VIDEO_COLUMN_TO_VIEWER_ID_JOIN,
        )
        .leftJoin(
          'viewer_oauth',
          'vo',
          'CONVERT(vo.viewer_id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(viewer.id USING utf8mb4) COLLATE utf8mb4_unicode_ci AND vo.provider = :provider',
          { provider: OAuthProvider.WEIXIN },
        )
        .leftJoin('vctv.videoColumn', 'videoColumn')
        .leftJoin('viewer_to_user', 'vtu', SUBSCRIBER_REAL_NAME_JOIN)
        .where('videoColumn.columnId = :columnId', { columnId });

      if (keyword) {
        queryBuilder.andWhere(
          '(viewer.nickname LIKE :keyword OR viewer.phone LIKE :keyword OR viewer.email LIKE :keyword OR vo.openid LIKE :keyword OR vtu.real_name LIKE :keyword)',
          { keyword: `%${keyword}%` },
        );
      }

      const total = await queryBuilder.getCount();

      const relations = await queryBuilder
        .addSelect('vo.openid', 'wechatOpenId') // 添加 openid 到查询结果
        .addSelect('vtu.real_name', 'realName') // 用户姓名（D6/D18）
        .orderBy('vctv.subscribeAt', 'DESC')
        .skip(skip)
        .take(pageSize)
        .getRawAndEntities();

      const viewerIds = relations.entities.map((r) => r.viewer.id);

      if (viewerIds.length === 0) {
        return { list: [], total, page, pageSize };
      }

      const lookVideoCountList = await this.getViewerLookVideoCount({
        viewerIds,
        columnId,
      });
      const viewerLookCountMap = new Map<string, number>();
      lookVideoCountList.forEach((r) => {
        viewerLookCountMap.set(r.viewerId, parseInt(String(r.videoCount), 10));
      });

      const list = relations.entities.map((relation, index) => {
        const viewer = relation.viewer;
        const rawRow = relations.raw[index] as {
          wechatOpenId?: string;
          realName?: string;
        };
        const openid = rawRow?.wechatOpenId || '';
        const videoCount = viewerLookCountMap.get(viewer.id) || 0;

        return {
          avatar: viewer.avatar,
          nickname: viewer.nickname,
          realName: rawRow?.realName || '',
          viewerId: viewer.id,
          phone: viewer.phone || '',
          email: viewer.email || '',
          wechatOpenId: openid,
          subscribeAt: relation.subscribeAt,
          videoCount,
        };
      });

      return {
        list,
        total,
        page,
        pageSize,
      };
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '获取订阅观众信息失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '获取订阅观众信息失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @RedisCache({
    prefix: 'video_column_viewer_look_video_count',
    ttl: VIDEO_VIEW_COUNT_CRON_INTERVAL_SECONDS,
  })
  async getViewerLookVideoCount(options: {
    viewerIds: string[];
    columnId: number;
  }): Promise<{ viewerId: string; videoCount: number }[]> {
    const { viewerIds, columnId } = options;
    return await this.videoColumnViewerStatRepository
      .createQueryBuilder('stat')
      .select('stat.viewerId', 'viewerId')
      .addSelect('COUNT(DISTINCT stat.videoId)', 'videoCount')
      .where('stat.columnId = :columnId', { columnId })
      .andWhere('stat.viewerId IN (:...viewerIds)', { viewerIds })
      .groupBy('stat.viewerId')
      .getRawMany<{ viewerId: string; videoCount: number }>();
  }

  /**
   * 获取指定观众的统计信息（观看的视频数量、订阅的专栏数、信息登记记录数）
   * @param viewerId 观众ID
   * @returns 观众统计信息
   */
  @RedisCache({
    prefix: 'viewer_stat',
    ttl: VIDEO_VIEW_COUNT_CRON_INTERVAL_SECONDS,
  })
  async getViewerStat(
    viewerId: string,
    userId: string,
  ): Promise<{
    watchedVideoCount: number;
    subscribedColumnCount: number;
    formRecordCount: number;
  }> {
    try {
      const [watchedVideoCount, subscribedColumnCount, formRecordCount] =
        await Promise.all([
          this.getWatchedVideoCount(viewerId, userId),
          this.getSubscribedColumnCount(viewerId, userId),
          this.getViewerFormRecordCount(viewerId, userId),
        ]);

      return {
        watchedVideoCount,
        subscribedColumnCount,
        formRecordCount,
      };
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '获取观众统计信息失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '获取观众统计信息失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 获取观众观看的视频数量（所有专栏）
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 观看的视频数量
   */
  private async getWatchedVideoCount(
    viewerId: string,
    userId: string,
  ): Promise<number> {
    const result = await this.videoColumnViewerStatRepository
      .createQueryBuilder('stat')
      .leftJoin('stat.videoColumnToViewer', 'vctv')
      .select('COUNT(DISTINCT stat.videoId)', 'videoCount')
      .where('stat.viewerId = :viewerId', { viewerId })
      .andWhere('vctv.userId = :userId', { userId })
      .getRawOne<{ videoCount: string }>();

    return result ? parseInt(result.videoCount, 10) : 0;
  }

  /**
   * 获取观众订阅的专栏数
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 订阅的专栏数
   */
  private async getSubscribedColumnCount(
    viewerId: string,
    userId: string,
  ): Promise<number> {
    return await this.videoColumnToViewerRepository
      .createQueryBuilder('vctv')
      .leftJoin('vctv.videoColumn', 'videoColumn')
      .where('vctv.viewer.id = :viewerId', { viewerId })
      .andWhere('vctv.userId = :userId', { userId })
      .andWhere('videoColumn.shelfStatus = :shelfStatus', { shelfStatus: 1 }) // 只统计已上架的专栏
      .getCount();
  }

  /**
   * 观众在当前用户名下专栏的信息登记记录总数
   */
  private async getViewerFormRecordCount(
    viewerId: string,
    userId: string,
  ): Promise<number> {
    // 专栏归属用户在 classify.user，video_column 表无 userId 列
    return await this.viewerFormRecordRepository
      .createQueryBuilder('record')
      .innerJoin('record.videoColumn', 'videoColumn')
      .innerJoin('videoColumn.classify', 'classify')
      .innerJoin('classify.user', 'ownerUser')
      .where('record.viewerId = :viewerId', { viewerId })
      .andWhere('ownerUser.userId = :userId', { userId })
      .getCount();
  }

  /**
   * 获取观众订阅的专栏列表
   * @param viewerId 观众ID
   * @param queryDto 查询参数（分页、关键词）
   * @returns 订阅专栏列表
   */
  async getSubscribedColumns(options: {
    viewerId: string;
    queryDto: QueryVideoColumnDto;
    userId: string;
  }): Promise<SubscribedColumnListResponseDto> {
    const { viewerId, queryDto, userId } = options;
    try {
      const { page = 1, pageSize = 10, keyword } = queryDto;
      const skip = (page - 1) * pageSize;

      // 构建查询：获取观众订阅的专栏信息
      const queryBuilder = this.videoColumnToViewerRepository
        .createQueryBuilder('vctv')
        .leftJoinAndSelect('vctv.videoColumn', 'videoColumn')
        .where('vctv.viewer.id = :viewerId', { viewerId })
        .andWhere('vctv.userId = :userId', { userId })
        .orderBy('vctv.subscribeAt', 'DESC')
        .skip(skip)
        .take(pageSize);

      // 关键词搜索：支持搜索专栏名称、简介、介绍
      if (keyword) {
        queryBuilder.andWhere(
          '(videoColumn.columnName LIKE :keyword OR videoColumn.columnIntro LIKE :keyword OR videoColumn.columnDesc LIKE :keyword)',
          { keyword: `%${keyword}%` },
        );
      }

      // 获取总数
      const total = await queryBuilder.getCount();

      // 获取订阅关系列表
      const relations = await queryBuilder.getMany();

      // 如果没有订阅专栏，直接返回
      if (relations.length === 0) {
        return { list: [], total, page, pageSize };
      }

      // 获取所有专栏ID
      const columnIds = relations.map((r) => r.videoColumn.columnId);

      // 批量获取专栏统计信息
      const statList = await this.getVideoColumnStats(columnIds);

      // 批量获取视频数量
      const videoCountPromises = columnIds.map((columnId) =>
        this.classifyService.getVideoCountByClassifyId(columnId),
      );
      const videoCounts = await Promise.all(videoCountPromises);

      // 构建返回数据
      const list = relations.map((relation) => {
        const videoColumn = relation.videoColumn;
        const columnId = videoColumn.columnId;
        const stat = statList.find(
          (s: { columnId: number }) => s.columnId === columnId,
        ) || {
          viewCount: 0,
          viewerCount: 0,
          subscriptionCount: 0,
        };
        const videoCountIndex = columnIds.indexOf(columnId);
        const videoCount =
          videoCountIndex >= 0 ? videoCounts[videoCountIndex] : 0;

        return {
          columnId: videoColumn.columnId,
          columnName: videoColumn.columnName,
          columnIntro: videoColumn.columnIntro,
          columnDesc: videoColumn.columnDesc,
          coverUrl: videoColumn.coverUrl,
          shelfAt: videoColumn.shelfAt,
          subscriptionCount: stat.subscriptionCount,
          videoCount,
          isShelf: videoColumn.shelfStatus === 1, // 1表示已上架
          subscribedAt: relation.subscribeAt,
        };
      });

      return {
        list,
        total,
        page,
        pageSize,
      };
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (error instanceof Error) {
        throw new HttpException(
          error.message || '获取观众订阅的专栏列表失败',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
      throw new HttpException(
        '获取观众订阅的专栏列表失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 批量获取专栏统计信息
   * @param columnIds 专栏ID数组
   * @returns 专栏统计信息列表
   */
  private async getVideoColumnStats(columnIds: number[]): Promise<
    Array<{
      columnId: number;
      viewCount: number;
      viewerCount: number;
      subscriptionCount: number;
    }>
  > {
    if (columnIds.length === 0) {
      return [];
    }

    // 批量获取订阅量
    const subscriptionCounts = await this.videoColumnToViewerRepository
      .createQueryBuilder('vctv')
      .select('videoColumn.columnId', 'columnId')
      .addSelect('COUNT(vctv.relationId)', 'subscriptionCount')
      .leftJoin('vctv.videoColumn', 'videoColumn')
      .where('videoColumn.columnId IN (:...columnIds)', { columnIds })
      .groupBy('videoColumn.columnId')
      .getRawMany<{ columnId: number; subscriptionCount: string }>();

    // 批量获取浏览统计
    const viewStats = await this.videoColumnViewerStatRepository
      .createQueryBuilder('stat')
      .select('stat.columnId', 'columnId')
      .addSelect('SUM(stat.videoView)', 'viewCount')
      .addSelect('COUNT(DISTINCT stat.viewerId)', 'viewerCount')
      .where('stat.columnId IN (:...columnIds)', { columnIds })
      .groupBy('stat.columnId')
      .getRawMany<{
        columnId: number;
        viewCount: string;
        viewerCount: string;
      }>();

    // 合并结果
    const resultMap = new Map<
      number,
      { viewCount: number; viewerCount: number; subscriptionCount: number }
    >();

    // 初始化所有专栏ID
    columnIds.forEach((columnId) => {
      resultMap.set(columnId, {
        viewCount: 0,
        viewerCount: 0,
        subscriptionCount: 0,
      });
    });

    // 填充订阅量
    subscriptionCounts.forEach((item) => {
      const stat = resultMap.get(item.columnId);
      if (stat) {
        stat.subscriptionCount = parseInt(item.subscriptionCount, 10);
      }
    });

    // 填充浏览统计
    viewStats.forEach((item) => {
      const stat = resultMap.get(item.columnId);
      if (stat) {
        stat.viewCount = parseInt(item.viewCount, 10) || 0;
        stat.viewerCount = parseInt(item.viewerCount, 10) || 0;
      }
    });

    // 转换为数组
    return Array.from(resultMap.entries()).map(([columnId, stat]) => ({
      columnId,
      ...stat,
    }));
  }

  async delColumnWatchCDNCache(
    columns: Array<{ rid: string; userId?: string | null }>,
  ): Promise<void> {
    const entries = await this.resolveColumnPurgeEntries(columns);
    if (entries.length === 0) {
      return;
    }
    await this.watchCdnPurgeService.purgeColumnPages(entries);
  }
}
