import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { Viewer } from './entity/viewer.entity';
import { ViewerOAuth, OAuthProvider } from './entity/viewer-oauth.entity';
import { ViewerToTag } from './entity/viewer-to-tag.entity';
import { ViewerToUser } from './entity/viewer-to-user.entity';
import config from '../config';
import { JwtService } from '@nestjs/jwt';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { GetViewerListDto } from './dto/get-viewer-list.dto';
import { CreateViewerDto } from './dto/create-viewer.dto';
import { ViewerListResponseDto } from './dto/viewer-list-response.dto';
import { ViewerResponseDto } from './dto/viewer-response.dto';
import { portResult, PortResultType } from '../common/common';
import { User } from '../user/entity/user.entity';
import { VTagService } from './vtag.service';
import { deleteRedisCache, RedisCache } from '../common/decorators/redisCache';
import { ANTI_RECORD_IDENTITY_CACHE } from '../common/redisStaticVal';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { Classify } from '../video/entity/video_setting.entity';
import { WhitelistService } from '../video-column/whitelist.service';
import {
  ViewerLoginSource,
  type ViewerLoginSourceType,
} from './viewer-login-source';
import { VIEWER_TO_USER_ID_JOIN } from './viewer-collation';
import { isViewerBlockedForMerchant } from './is-viewer-blocked';
import { outputLogger } from '../common/initLogger';
import { stringify } from 'csv-stringify';
import { Readable, Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { UpdateViewerDto } from './dto/update-viewer.dto';
import {
  checkRealNameBadwords,
  resolveUniqueRealName,
} from './viewer-real-name.helper';

export interface SaveOAuthUserParams {
  provider: OAuthProvider;
  openid: string;
  unionid?: string;
  phone?: string;
  email?: string;
  nickname?: string;
  avatar?: string;
  access_token: string;
  refresh_token?: string;
  expires_at?: Date;
  scope?: string;
  ext?: Record<string, unknown>;
  /** 新建 viewer 时的登录来源，默认微信 OAuth */
  loginSource?: ViewerLoginSourceType;
}

@Injectable()
export class ViewerService {
  constructor(
    @InjectDataSource('default')
    private defaultDataSource: DataSource,
    private jwtService: JwtService,
    @InjectRedis() private readonly redis: Redis,

    private vtagService: VTagService,
    private whitelistService: WhitelistService,
  ) {}

  /**
   * 保存从第三方认证的用户信息
   * 如果有 openid、phone、email，需要判断帐号是否已经存在
   * 需要同时保存 viewer 和对应的 viewer_oauth
   */
  async saveOAuthUser(params: SaveOAuthUserParams): Promise<{
    viewer: Viewer;
    viewerOAuth: ViewerOAuth;
    isNewViewer: boolean;
    token: string;
  }> {
    return await this.defaultDataSource.transaction(async (manager) => {
      const existingOAuth = await this.findExistingOAuth(manager, params);
      const { viewer, isNewViewer } = await this.findOrCreateViewer(
        manager,
        {
          ...params,
          loginSource: params.loginSource ?? ViewerLoginSource.WEIXIN,
        },
        existingOAuth,
      );
      const viewerOAuth = await this.createOrUpdateViewerOAuth(
        manager,
        params,
        viewer,
        existingOAuth,
      );

      const token = await this.getToken({
        viewer,
        expireTime: 30 * 24 * 60 * 60,
      });

      // 排除密码字段
      const { password, ...viewerWithoutPassword } = viewer;

      return {
        viewer: viewerWithoutPassword as Viewer,
        viewerOAuth,
        isNewViewer,
        token,
      };
    });
  }

  /**
   * 查找已存在的 OAuth 记录
   */
  private async findExistingOAuth(
    manager: EntityManager,
    params: SaveOAuthUserParams,
  ): Promise<ViewerOAuth | null> {
    let existingOAuth = await manager.findOne(ViewerOAuth, {
      where: {
        provider: params.provider,
        openid: params.openid,
      },
      relations: ['viewer'],
    });

    if (!existingOAuth && params.unionid && params.unionid.trim() !== '') {
      existingOAuth = await manager.findOne(ViewerOAuth, {
        where: {
          provider: params.provider,
          unionid: params.unionid,
        },
        relations: ['viewer'],
      });
    }

    return existingOAuth;
  }

  /**
   * 查找或创建 Viewer
   */
  private async findOrCreateViewer(
    manager: EntityManager,
    params: SaveOAuthUserParams,
    existingOAuth: ViewerOAuth | null,
  ): Promise<{ viewer: Viewer; isNewViewer: boolean }> {
    if (existingOAuth?.viewer) {
      return { viewer: existingOAuth.viewer, isNewViewer: false };
    }

    let viewer = await this.findViewerByPhoneOrEmail(manager, params);

    if (!viewer) {
      viewer = await this.createNewViewer(manager, params);
      return { viewer, isNewViewer: true };
    }

    viewer = await this.updateViewerInfo(manager, viewer, params);
    return { viewer, isNewViewer: false };
  }

  /**
   * 通过 phone 或 email 查找 Viewer
   */
  private async findViewerByPhoneOrEmail(
    manager: EntityManager,
    params: SaveOAuthUserParams,
  ): Promise<Viewer | null> {
    if (params.phone && params.phone.trim() !== '') {
      const viewer = await manager.findOne(Viewer, {
        where: { phone: params.phone },
      });
      if (viewer) {
        return viewer;
      }
    }

    if (params.email && params.email.trim() !== '') {
      return await manager.findOne(Viewer, {
        where: { email: params.email },
      });
    }

    return null;
  }

  /**
   * 创建新的 Viewer
   */
  private async createNewViewer(
    manager: EntityManager,
    params: SaveOAuthUserParams,
  ): Promise<Viewer> {
    const viewer = manager.create(Viewer, {
      nickname: params.nickname || '',
      avatar: params.avatar || '',
      email: params.email || '',
      phone: params.phone || '',
      password: '', // 第三方登录不需要密码
      loginSource: params.loginSource ?? ViewerLoginSource.WEIXIN,
    });
    return await manager.save(Viewer, viewer);
  }

  /**
   * 更新 Viewer 信息
   */
  private async updateViewerInfo(
    manager: EntityManager,
    viewer: Viewer,
    params: SaveOAuthUserParams,
  ): Promise<Viewer> {
    if (params.nickname && params.nickname.trim() !== '') {
      viewer.nickname = params.nickname;
    }
    if (params.avatar && params.avatar.trim() !== '') {
      viewer.avatar = params.avatar;
    }
    if (params.email && params.email.trim() !== '' && !viewer.email) {
      viewer.email = params.email;
    }
    if (params.phone && params.phone.trim() !== '' && !viewer.phone) {
      viewer.phone = params.phone;
    }
    return await manager.save(Viewer, viewer);
  }

  /**
   * 创建或更新 ViewerOAuth
   */
  private async createOrUpdateViewerOAuth(
    manager: EntityManager,
    params: SaveOAuthUserParams,
    viewer: Viewer,
    existingOAuth: ViewerOAuth | null,
  ): Promise<ViewerOAuth> {
    if (existingOAuth) {
      return await this.updateViewerOAuth(manager, existingOAuth, params);
    }
    return await this.createViewerOAuth(manager, params, viewer);
  }

  /**
   * 更新已存在的 ViewerOAuth
   */
  private async updateViewerOAuth(
    manager: EntityManager,
    existingOAuth: ViewerOAuth,
    params: SaveOAuthUserParams,
  ): Promise<ViewerOAuth> {
    existingOAuth.access_token = params.access_token;
    existingOAuth.refresh_token = params.refresh_token || '';
    existingOAuth.expires_at = params.expires_at;
    existingOAuth.scope = params.scope || '';
    existingOAuth.nickname = params.nickname || '';
    existingOAuth.avatar = params.avatar || '';
    existingOAuth.unionid = params.unionid || '';
    existingOAuth.ext = params.ext;
    return await manager.save(ViewerOAuth, existingOAuth);
  }

  /**
   * 创建新的 ViewerOAuth
   */
  private async createViewerOAuth(
    manager: EntityManager,
    params: SaveOAuthUserParams,
    viewer: Viewer,
  ): Promise<ViewerOAuth> {
    const viewerOAuth = manager.create(ViewerOAuth, {
      viewer_id: viewer.id,
      provider: params.provider,
      openid: params.openid,
      unionid: params.unionid || '',
      access_token: params.access_token,
      refresh_token: params.refresh_token || '',
      expires_at: params.expires_at,
      scope: params.scope || '',
      nickname: params.nickname || '',
      avatar: params.avatar || '',
      ext: params.ext,
    });
    return await manager.save(ViewerOAuth, viewerOAuth);
  }

  async getToken(options: {
    viewer: Viewer;
    rememberMe?: boolean;
    expireTime?: number;
    /** 写入 Redis 的 payload 中标记游客 token，供 column-token-expired 校验 */
    isGuestToken?: boolean;
  }) {
    const { viewer, rememberMe = false, isGuestToken = false } = options;
    const payload = {
      ...viewer,
      jwtType: 'viewer' as const,
      ...(isGuestToken ? { isGuestToken: true as const } : {}),
    };
    const token = this.jwtService.sign(payload, {
      secret: config.jwtConfig.secret,
    });
    const expireTime = rememberMe
      ? config.rememberMeTime
      : options.expireTime || config.jwtConfig.expireTime;
    await this.redis.set(token, JSON.stringify(payload), 'EX', expireTime);
    return token;
  }

  /** 按 ID 读取观众（鉴权内部用，不做管理员归属校验） */
  async findViewerById(viewerId: string): Promise<Viewer | null> {
    return await this.defaultDataSource.manager.findOne(Viewer, {
      where: { id: viewerId },
    });
  }

  /**
   * 在事务内创建 Web 匿名游客并发 token（Redis payload 含 isGuestToken，与专栏 rid 无关）
   */
  private async createWebGuestViewerInTransaction(
    manager: EntityManager,
  ): Promise<{ viewer: Viewer; token: string }> {
    const viewer = manager.create(Viewer, {
      nickname: '游客',
      avatar: '',
      email: '',
      phone: '',
      password: '',
      loginSource: ViewerLoginSource.WEB_GUEST,
    });
    const saved = await manager.save(Viewer, viewer);
    const token = await this.getToken({
      viewer: saved,
      expireTime: 30 * 24 * 60 * 60,
      isGuestToken: true,
    });
    const { password, ...viewerWithoutPassword } = saved;
    return {
      viewer: viewerWithoutPassword as Viewer,
      token,
    };
  }

  /** Mexico 专栏统一 Web 游客；历史 weixinH5 专栏亦按 web 处理 */
  private columnSupportsWebGuest(publishChannel: string): boolean {
    return publishChannel === 'web' || publishChannel === 'weixinH5';
  }

  /**
   * Web 专栏游客：专栏存在且为 Web 渠道（含历史 weixinH5）时创建匿名观众并发 token
   */
  async createWebGuestViewer(rid: string): Promise<{
    viewer: Viewer;
    token: string;
  }> {
    const column = await this.defaultDataSource.manager.findOne(VideoColumn, {
      where: { rid },
    });
    if (!column || !this.columnSupportsWebGuest(column.publishChannel)) {
      console.log(`2_yao_createWebGuestViewer_rid:${rid}`);
      throw new BadRequestException('专栏不存在或未开启 Web 发布渠道');
    }
    console.log(`3_yao_createWebGuestViewer_return`);
    return await this.defaultDataSource.transaction(async (manager) =>
      this.createWebGuestViewerInTransaction(manager),
    );
  }

  /**
   * 静态页等场景：与专栏无关，创建匿名观众并返回游客 token（Redis 标记 isGuestToken）
   */
  async createStandaloneWebGuestViewer(): Promise<{
    viewer: Viewer;
    token: string;
  }> {
    return await this.defaultDataSource.transaction(async (manager) =>
      this.createWebGuestViewerInTransaction(manager),
    );
  }

  /**
   * 获取观众列表（基于用户关联的观众）
   * @param query 查询参数
   * @param userId 用户ID
   */
  async getViewerList(
    query: GetViewerListDto,
    userId: string,
  ): Promise<ViewerListResponseDto> {
    const { page = 1, pageSize = 20, nickname, tagIds } = query;
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // 构建基础查询：从 ViewerToUser 表开始，关联 Viewer
    // 1) CONVERT/COLLATE：避免墨西哥库 utf8mb3 general/unicode 混用 500
    // 2) MapOne：entity JOIN 不会自动填 viewerToUser.viewer，JoinAndSelect(Entity)
    //    在有观众数据时会在 map 阶段 TypeError（空列表则提前返回，看起来像“已修好”）
    let queryBuilder = this.defaultDataSource.manager
      .createQueryBuilder(ViewerToUser, 'viewerToUser')
      .innerJoinAndMapOne(
        'viewerToUser.viewer',
        Viewer,
        'viewer',
        VIEWER_TO_USER_ID_JOIN,
      )
      .where('viewerToUser.userId = :userId', { userId })
      .andWhere('viewer.loginSource != :webGuest', {
        webGuest: ViewerLoginSource.WEB_GUEST,
      });

    // 按昵称 / 手机号 / 用户姓名过滤（D6）
    if (nickname && nickname.trim() !== '') {
      queryBuilder = queryBuilder.andWhere(
        '(viewer.nickname LIKE :nickname OR viewer.phone LIKE :nickname OR viewerToUser.real_name LIKE :nickname)',
        {
          nickname: `%${nickname}%`,
        },
      );
    }

    // 按标签过滤
    if (tagIds && tagIds.trim() !== '') {
      const tagIdArray = tagIds
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id !== '');

      if (tagIdArray.length > 0) {
        // 子查询：获取有这些标签的观众ID
        const subQuery = this.defaultDataSource.manager
          .createQueryBuilder(ViewerToTag, 'viewerToTag')
          .select('viewerToTag.viewerId')
          .where('viewerToTag.tagId IN (:...tagIds)', { tagIds: tagIdArray })
          .andWhere('viewerToTag.operatorId = :userId', { userId })
          .groupBy('viewerToTag.viewerId');

        queryBuilder = queryBuilder.andWhere(
          `viewer.id IN (${subQuery.getQuery()})`,
        );
        queryBuilder.setParameters(subQuery.getParameters());
      }
    }

    // 查询总数
    const totalItems = await queryBuilder.getCount();

    // 如果没有观众，直接返回空结果
    if (totalItems === 0) {
      return new ViewerListResponseDto({
        pageSize,
        page,
        totalItems: 0,
        contents: [],
      });
    }

    // 查询数据，同时查询标签关系和OAuth信息
    // 注意：需要在SELECT中包含viewerToUser.id，否则TypeORM的DISTINCT查询会失败
    const viewerToUsers = await queryBuilder
      .leftJoinAndSelect(
        'viewer.viewerToTags',
        'viewerToTag',
        'viewerToTag.operatorId = :userId',
        { userId },
      )
      .leftJoinAndSelect('viewerToTag.tag', 'tag')
      .leftJoinAndSelect('viewer.oauthAccounts', 'viewerOAuth')
      .select([
        'viewerToUser.id', // 必须包含这个字段，否则DISTINCT查询会失败
        'viewerToUser.createdAt',
        'viewerToUser.isBlocked', // 添加拉黑状态字段
        'viewerToUser.realName',
        'viewer.id',
        'viewer.nickname',
        'viewer.avatar',
        'viewer.email',
        'viewer.phone',
        'viewer.created_at',
        'viewer.updated_at',
        'viewerToTag.id',
        'tag.id',
        'tag.name',
        'viewerOAuth.id', // 用于判断是否存在OAuth记录
      ])
      .orderBy('viewerToUser.createdAt', 'DESC')
      .skip(skip)
      .take(take)
      .getMany();

    // 提取观众信息、拉黑状态和激活状态
    const contents = viewerToUsers.flatMap((viewerToUser) => {
      const viewer = viewerToUser.viewer;
      if (!viewer) {
        return [];
      }
      viewer.created_at = viewerToUser.createdAt;
      // 判断是否已激活：如果有对应的ViewerOAuth记录，则表示已激活
      const isActivated: boolean = Boolean(
        viewer.oauthAccounts && viewer.oauthAccounts.length > 0,
      );
      return {
        viewer,
        isBlocked: viewerToUser.isBlocked || false,
        isActivated: isActivated,
        realName: viewerToUser.realName || '',
      };
    });

    return new ViewerListResponseDto({
      pageSize,
      page,
      totalItems,
      contents,
    });
  }

  /**
   * 后台单个新增观众。
   * 规则：
   * 1. 先按手机号查找全局 viewer
   * 2. 不存在则创建一个新的 viewer，并标记来源为后台添加
   * 3. 再判断当前用户是否已关联该 viewer
   * 4. 已关联则返回“该用户已存在”，未关联则补一条 viewer_to_user 关联
   */

  async createViewer(
    dto: CreateViewerDto,
    userId: string,
  ): Promise<PortResultType<Viewer>> {
    // DTO @Transform 已 trim；可选字段缺省为 ''
    const realName = dto.realName ?? '';
    if (realName) {
      const badwordError = await checkRealNameBadwords(realName);
      if (badwordError) {
        return badwordError as unknown as PortResultType<Viewer>;
      }
    }

    const result: PortResultType<Viewer> =
      await this.defaultDataSource.transaction(
        async (manager): Promise<PortResultType<Viewer>> => {
          let viewer = await manager.findOne(Viewer, {
            where: { phone: dto.phone },
          });

          if (!viewer) {
            viewer = manager.create(Viewer, {
              nickname: '',
              avatar: '',
              email: '',
              phone: dto.phone,
              password: '',
              loginSource: ViewerLoginSource.ADMIN,
            });
            viewer = await manager.save(Viewer, viewer);
          }

          const existingAssociation = await manager.findOne(ViewerToUser, {
            where: { viewerId: viewer.id, userId },
          });

          if (existingAssociation) {
            return portResult.fail('该用户已存在');
          }

          // 重名自动加数字（D8 唯一性保留、不再报错）
          const finalRealName = realName
            ? await resolveUniqueRealName(manager, userId, realName, viewer.id)
            : '';

          const viewerToUser = manager.create(ViewerToUser, {
            viewerId: viewer.id,
            userId,
            realName: finalRealName,
          });
          await manager.save(ViewerToUser, viewerToUser);

          return portResult.success('添加用户成功', viewer);
        },
      );

    if (result.status === 'success' && result.data?.id) {
      await this.invalidateAntiRecordIdentityCache(result.data.id, userId);
    }
    return result;
  }

  /**
   * 更新当前主账号下观众的用户姓名（D2/D7/D8/D9/D12/D17/D18）
   * D8 仍要求账号内唯一，但重名不再报错——自动在后面加数字（如 momo → momo1）。
   */
  async updateViewerRealName(
    dto: UpdateViewerDto,
    userId: string,
  ): Promise<PortResultType<{ realName: string }>> {
    // DTO @Transform 已 trim
    const realName = dto.realName;
    if (realName) {
      const badwordError = await checkRealNameBadwords(realName);
      if (badwordError) {
        return badwordError as unknown as PortResultType<{ realName: string }>;
      }
    }

    const result: PortResultType<{ realName: string }> =
      await this.defaultDataSource.transaction(
        async (manager): Promise<PortResultType<{ realName: string }>> => {
          const viewerToUser = await manager.findOne(ViewerToUser, {
            where: { viewerId: dto.viewerId, userId },
          });
          if (!viewerToUser) {
            return portResult.fail('该用户不存在');
          }
          // 重名自动加数字：momo → momo1（D8 唯一性保留，不再报错）
          const finalRealName = realName
            ? await resolveUniqueRealName(
                manager,
                userId,
                realName,
                dto.viewerId,
              )
            : '';
          viewerToUser.realName = finalRealName;
          await manager.save(ViewerToUser, viewerToUser);
          return portResult.success('更新用户姓名成功', {
            realName: finalRealName,
          });
        },
      );

    if (result.status === 'success') {
      await this.invalidateAntiRecordIdentityCache(dto.viewerId, userId);
    }
    return result;
  }

  /**
   * 姓名变更后失效防录屏身份缓存。
   * 此时数据已提交，缓存失效失败只能告警，不能把已成功的写入报成接口失败。
   */
  private async invalidateAntiRecordIdentityCache(
    viewerId: string,
    userId: string,
  ): Promise<void> {
    try {
      await deleteRedisCache(ANTI_RECORD_IDENTITY_CACHE, [viewerId, userId]);
    } catch (error: unknown) {
      outputLogger.error({
        type: 'invalidateAntiRecordIdentityCache',
        viewerId,
        userId,
        error,
      });
    }
  }

  private csvCell(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return String(value);
    }
    return '';
  }

  private csvExportColumns() {
    return [
      { key: 'phone', header: 'Teléfono' },
      { key: 'nickname', header: 'Alias' },
      { key: 'realName', header: 'Nombre' },
      { key: 'tags', header: 'Etiquetas' },
    ] as const;
  }

  /** 墨西哥默认导出文件名，日期按服务器本地时间。 */
  getViewerListExportFilename(now = new Date()): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `QRVidea_usuarios_${y}${m}${d}.csv`;
  }

  /**
   * 与列表相同筛选的导出 QueryBuilder（不分页）。
   */
  private buildViewerListExportQuery(query: GetViewerListDto, userId: string) {
    const { nickname, tagIds } = query;
    let queryBuilder = this.defaultDataSource.manager
      .createQueryBuilder(ViewerToUser, 'viewerToUser')
      .innerJoin('viewerToUser.viewer', 'viewer')
      .where('viewerToUser.userId = :userId', { userId })
      .andWhere('viewer.loginSource != :webGuest', {
        webGuest: ViewerLoginSource.WEB_GUEST,
      });

    if (nickname && nickname.trim() !== '') {
      queryBuilder = queryBuilder.andWhere(
        '(viewer.nickname LIKE :nickname OR viewer.phone LIKE :nickname OR viewerToUser.real_name LIKE :nickname)',
        { nickname: `%${nickname}%` },
      );
    }

    if (tagIds && tagIds.trim() !== '') {
      const tagIdArray = tagIds
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id !== '');
      if (tagIdArray.length > 0) {
        const subQuery = this.defaultDataSource.manager
          .createQueryBuilder(ViewerToTag, 'viewerToTag')
          .select('viewerToTag.viewerId')
          .where('viewerToTag.tagId IN (:...tagIds)', { tagIds: tagIdArray })
          .andWhere('viewerToTag.operatorId = :userId', { userId })
          .groupBy('viewerToTag.viewerId');
        queryBuilder = queryBuilder.andWhere(
          `viewer.id IN (${subQuery.getQuery()})`,
        );
        queryBuilder.setParameters(subQuery.getParameters());
      }
    }

    return queryBuilder
      .leftJoin(
        ViewerToTag,
        'exportTagRel',
        'exportTagRel.viewerId = viewer.id AND exportTagRel.operatorId = :userId',
        { userId },
      )
      .leftJoin('exportTagRel.tag', 'exportTag')
      .select('viewer.phone', 'phone')
      .addSelect('viewer.nickname', 'nickname')
      .addSelect('viewerToUser.realName', 'realName')
      .addSelect('GROUP_CONCAT(DISTINCT exportTag.name)', 'tagNames')
      .groupBy('viewerToUser.id')
      .addGroupBy('viewer.id')
      .orderBy('viewerToUser.createdAt', 'DESC');
  }

  /**
   * 流式导出用户列表 CSV（D15/D16）：手机号,昵称,用户姓名,标签
   * pipeline 负责背压与销毁；onReady 在 DB stream 打开成功后、写入前调用（便于设响应头）。
   */
  async exportViewerListCsv(
    query: GetViewerListDto,
    userId: string,
    output: NodeJS.WritableStream,
    onReady?: () => void,
  ): Promise<void> {
    const queryBuilder = this.buildViewerListExportQuery(query, userId);
    const dbStream: Readable = await queryBuilder.stream();
    onReady?.();

    const mapRow = new Transform({
      objectMode: true,
      transform: (
        row: Record<string, unknown>,
        _encoding: BufferEncoding,
        callback: (error?: Error | null, data?: unknown) => void,
      ) => {
        try {
          callback(null, {
            phone: this.csvCell(row.phone ?? row.viewer_phone),
            nickname: this.csvCell(row.nickname ?? row.viewer_nickname),
            realName: this.csvCell(row.realName ?? row.viewerToUser_realName),
            tags: this.csvCell(row.tagNames),
          });
        } catch (err) {
          callback(err instanceof Error ? err : new Error(String(err)));
        }
      },
    });

    const stringifier = stringify({
      header: true,
      bom: true,
      escape_formulas: true,
      columns: [...this.csvExportColumns()],
    });

    await pipeline(dbStream, mapRow, stringifier, output);
  }

  async removeViewer(
    viewerId: string,
    userId: string,
  ): Promise<PortResultType<null>> {
    return await this.defaultDataSource.transaction(async (manager) => {
      const result = await manager.delete(ViewerToUser, {
        viewerId,
        userId,
      });

      if (!result.affected) {
        return portResult.fail('该用户不存在');
      }

      await manager.delete(ViewerToTag, {
        viewerId,
        operatorId: userId,
      });

      return portResult.success('移除用户成功', null);
    });
  }

  /**
   * 关联用户和观众
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 关联记录
   */
  async associateViewerToUser(
    viewerId: string,
    userId: string,
  ): Promise<ViewerToUser> {
    // 检查关联是否已存在
    const existingAssociation = await this.defaultDataSource.manager.findOne(
      ViewerToUser,
      {
        where: { viewerId, userId },
      },
    );

    if (existingAssociation) {
      return existingAssociation;
    }

    // 创建新的关联
    const viewerToUser = this.defaultDataSource.manager.create(ViewerToUser, {
      viewerId,
      userId,
    });

    return await this.defaultDataSource.manager.save(viewerToUser);
  }

  /**
   * 解除用户和观众的关联
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 是否成功解除
   */
  async disassociateViewerFromUser(
    viewerId: string,
    userId: string,
  ): Promise<boolean> {
    const result = await this.defaultDataSource.manager.delete(ViewerToUser, {
      viewerId,
      userId,
    });

    return !!(result.affected && result.affected > 0);
  }

  /**
   * 根据用户ID获取关联的观众列表
   * @param userId 用户ID
   * @returns 观众列表
   */
  async getViewersByUserId(userId: string): Promise<Viewer[]> {
    const viewerToUsers = await this.defaultDataSource.manager.find(
      ViewerToUser,
      {
        where: { userId },
        relations: ['viewer'],
      },
    );

    return viewerToUsers.map((viewerToUser) => viewerToUser.viewer);
  }

  /**
   * 根据观众ID获取关联的用户列表
   * @param viewerId 观众ID
   * @returns 用户列表
   */
  async getUsersByViewerId(viewerId: string): Promise<User[]> {
    const viewerToUsers = await this.defaultDataSource.manager.find(
      ViewerToUser,
      {
        where: { viewerId },
        relations: ['user'],
      },
    );

    return viewerToUsers.map((viewerToUser) => viewerToUser.user);
  }

  /**
   * 检查用户和观众是否已关联
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 是否已关联
   */
  async isViewerAssociatedWithUser(
    viewerId: string,
    userId: string,
  ): Promise<ViewerToUser | null> {
    return await this.defaultDataSource.manager.findOne(ViewerToUser, {
      where: { viewerId, userId },
    });
  }

  /**
   * 根据观众ID获取观众信息（管理员权限）
   * @param viewerId 观众ID
   * @param userId 用户ID（管理员ID）
   * @returns 观众信息
   */
  async getViewerById(
    viewerId: string,
    userId: string,
  ): Promise<ViewerResponseDto> {
    // 首先检查该观众是否与当前用户关联（管理员权限）
    const viewerToUser = await this.isViewerAssociatedWithUser(
      viewerId,
      userId,
    );

    if (!viewerToUser) {
      throw new NotFoundException('观众不存在或无权访问');
    }

    // 获取观众信息，包含关联的标签信息和 OAuth 账户信息
    const viewer = await this.defaultDataSource.manager.findOne(Viewer, {
      where: { id: viewerId },
      relations: ['viewerToTags', 'viewerToTags.tag', 'oauthAccounts'],
    });

    if (!viewer) {
      throw new NotFoundException('观众不存在');
    }

    // 排除密码字段
    const { password, ...viewerWithoutPassword } = viewer;

    const tags = await this.vtagService.getViewerTags(viewerId, userId);

    // 判断是否已激活：如果有对应的ViewerOAuth记录，则表示已激活
    const isActivated: boolean = Boolean(
      viewer.oauthAccounts && viewer.oauthAccounts.length > 0,
    );

    return new ViewerResponseDto(
      viewerWithoutPassword as Viewer,
      tags.map((tag) => tag.name),
      viewerToUser.isBlocked || false,
      isActivated,
      viewerToUser.realName || '',
    );
  }

  /**
   * 拉黑观众
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 是否成功
   */
  async blockViewer(viewerId: string, userId: string): Promise<boolean> {
    // 检查关联是否存在
    const viewerToUser = await this.isViewerAssociatedWithUser(
      viewerId,
      userId,
    );

    if (!viewerToUser) {
      throw new NotFoundException('观众不存在或未关联');
    }

    // 更新拉黑状态
    viewerToUser.isBlocked = true;
    await this.defaultDataSource.manager.save(ViewerToUser, viewerToUser);
    await this.deleteCheckIfBlockedCache({ userId, viewerId });

    return true;
  }

  /**
   * 取消拉黑观众
   * @param viewerId 观众ID
   * @param userId 用户ID
   * @returns 是否成功
   */
  async unblockViewer(viewerId: string, userId: string): Promise<boolean> {
    // 检查关联是否存在
    const viewerToUser = await this.isViewerAssociatedWithUser(
      viewerId,
      userId,
    );

    if (!viewerToUser) {
      throw new NotFoundException('观众不存在或未关联');
    }

    // 更新拉黑状态
    viewerToUser.isBlocked = false;
    await this.defaultDataSource.manager.save(ViewerToUser, viewerToUser);
    await this.deleteCheckIfBlockedCache({ userId, viewerId });

    return true;
  }

  /**
   * 批量拉黑观众
   * @param viewerIds 观众ID列表
   * @param userId 用户ID
   * @returns 成功和失败的数量
   */
  async blockViewers(
    viewerIds: string[],
    userId: string,
  ): Promise<{ success: number; failed: number; failedIds: string[] }> {
    const failedIds: string[] = [];
    let success = 0;

    // 批量查询关联关系，只查询未被拉黑的观众
    const viewerToUsers = await this.defaultDataSource.manager.find(
      ViewerToUser,
      {
        where: {
          viewerId: In(viewerIds),
          userId,
          isBlocked: false,
        },
      },
    );

    // 创建 viewerId 到 viewerToUser 的映射
    const viewerToUserMap = new Map<string, ViewerToUser>();
    viewerToUsers.forEach((vtu) => {
      viewerToUserMap.set(vtu.viewerId, vtu);
    });

    // 批量更新拉黑状态
    const toUpdate: ViewerToUser[] = [];
    for (const viewerId of viewerIds) {
      const viewerToUser = viewerToUserMap.get(viewerId);
      if (!viewerToUser) {
        failedIds.push(viewerId);
        continue;
      }
      viewerToUser.isBlocked = true;
      toUpdate.push(viewerToUser);
    }

    if (toUpdate.length > 0) {
      await this.defaultDataSource.manager.save(ViewerToUser, toUpdate);
      success = toUpdate.length;

      // 批量删除缓存
      for (const viewerToUser of toUpdate) {
        await this.deleteCheckIfBlockedCache({
          userId,
          viewerId: viewerToUser.viewerId,
        });
      }
    }

    return {
      success,
      failed: failedIds.length,
      failedIds,
    };
  }

  /**
   * 批量取消拉黑观众
   * @param viewerIds 观众ID列表
   * @param userId 用户ID
   * @returns 成功和失败的数量
   */
  async unblockViewers(
    viewerIds: string[],
    userId: string,
  ): Promise<{ success: number; failed: number; failedIds: string[] }> {
    const failedIds: string[] = [];
    let success = 0;

    // 批量查询关联关系，只查询已被拉黑的观众
    const viewerToUsers = await this.defaultDataSource.manager.find(
      ViewerToUser,
      {
        where: {
          viewerId: In(viewerIds),
          userId,
          isBlocked: true,
        },
      },
    );

    // 创建 viewerId 到 viewerToUser 的映射
    const viewerToUserMap = new Map<string, ViewerToUser>();
    viewerToUsers.forEach((vtu) => {
      viewerToUserMap.set(vtu.viewerId, vtu);
    });

    // 批量更新拉黑状态
    const toUpdate: ViewerToUser[] = [];
    for (const viewerId of viewerIds) {
      const viewerToUser = viewerToUserMap.get(viewerId);
      if (!viewerToUser) {
        failedIds.push(viewerId);
        continue;
      }
      viewerToUser.isBlocked = false;
      toUpdate.push(viewerToUser);
    }

    if (toUpdate.length > 0) {
      await this.defaultDataSource.manager.save(ViewerToUser, toUpdate);
      success = toUpdate.length;

      // 批量删除缓存
      for (const viewerToUser of toUpdate) {
        await this.deleteCheckIfBlockedCache({
          userId,
          viewerId: viewerToUser.viewerId,
        });
      }
    }

    return {
      success,
      failed: failedIds.length,
      failedIds,
    };
  }

  /**
   * 检查viewer是否被拉黑（含同商户同手机号的其它观众）
   */
  async isBlockedForUser(options: {
    userId: string;
    viewerId: string;
    phone?: string;
  }): Promise<boolean> {
    return isViewerBlockedForMerchant(this.defaultDataSource.manager, options);
  }

  /**
   * 检查viewer是否被拉黑
   * @param context 执行上下文
   * @param viewerId 观众ID
   * @returns 是否被拉黑
   */
  @RedisCache({ prefix: 'viewer_blocked' })
  async checkIfBlocked(options: {
    rid: string;
    viewerId: string;
    phone?: string;
  }): Promise<boolean> {
    const { rid, viewerId, phone } = options;
    try {
      // 如果没有rid参数，说明不是专栏相关接口，不做拉黑检查
      if (!rid || typeof rid !== 'string') {
        return false;
      }

      const column = await this.defaultDataSource.manager.findOne(VideoColumn, {
        where: { rid },
        select: { columnId: true, rid: true },
      });
      if (!column) {
        return false;
      }

      const classify = await this.defaultDataSource.manager.findOne(Classify, {
        where: { classifyId: column.columnId },
        relations: ['user'],
      });
      const userId = classify?.user?.userId;
      if (!userId) {
        return false;
      }

      return await isViewerBlockedForMerchant(this.defaultDataSource.manager, {
        userId,
        viewerId,
        phone,
      });
    } catch (error) {
      console.error('检查拉黑状态失败:', error);
      return false;
    }
  }

  async deleteCheckIfBlockedCache(options: {
    userId: string;
    viewerId: string;
  }): Promise<void> {
    const { userId, viewerId } = options;
    const videoColumns = await this.defaultDataSource.manager
      .createQueryBuilder(VideoColumn, 'videoColumn')
      .innerJoin('videoColumn.classify', 'classify')
      .innerJoin('classify.user', 'user')
      .where('user.userId = :userId', { userId })
      .select('videoColumn.rid', 'rid')
      .getRawMany<{ rid: string }>();
    for (const videoColumn of videoColumns) {
      await deleteRedisCache(
        'checkIfBlocked',
        [{ rid: videoColumn.rid, viewerId }],
        {
          prefix: 'viewer_blocked',
        },
      );
    }
  }

  /**
   * 获取全部观众列表（超级管理员用，不分用户）
   */
  async getAllViewerListForSuperAdmin(
    query: GetViewerListDto,
  ): Promise<ViewerListResponseDto> {
    const { page = 1, pageSize = 20, nickname, isActivated, userId } = query;
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    let queryBuilder = this.defaultDataSource.manager
      .createQueryBuilder(Viewer, 'viewer')
      .leftJoinAndSelect('viewer.oauthAccounts', 'viewerOAuth')
      .andWhere('viewer.loginSource != :webGuest', {
        webGuest: ViewerLoginSource.WEB_GUEST,
      });

    if (nickname && nickname.trim() !== '') {
      queryBuilder = queryBuilder.leftJoin(
        'viewer.viewerToUsers',
        'vtuNameSearch',
      );
      queryBuilder = queryBuilder.andWhere(
        '(viewer.nickname LIKE :nickname OR viewer.phone LIKE :nickname OR viewer.email LIKE :nickname OR vtuNameSearch.real_name LIKE :nickname)',
        { nickname: `%${nickname}%` },
      );
    }

    // 是否激活：Y-仅已激活，N-仅未激活；有 OAuth 绑定为已激活
    if (isActivated === 'Y') {
      queryBuilder = queryBuilder.andWhere('viewerOAuth.id IS NOT NULL');
    } else if (isActivated === 'N') {
      queryBuilder = queryBuilder.andWhere('viewerOAuth.id IS NULL');
    }

    if (userId?.trim()) {
      queryBuilder = queryBuilder
        .innerJoin('viewer.viewerToUsers', 'viewerToUsers')
        .andWhere('viewerToUsers.userId = :userId', { userId: userId.trim() });
    }

    // LEFT JOIN 可能使同一 viewer 多行，用 DISTINCT 计数
    const countResult = await queryBuilder
      .clone()
      .select('COUNT(DISTINCT viewer.id)', 'cnt')
      .getRawOne<{ cnt: string }>();
    const totalItems = parseInt(countResult?.cnt ?? '0', 10);

    if (totalItems === 0) {
      return new ViewerListResponseDto({
        pageSize,
        page,
        totalItems: 0,
        contents: [],
      });
    }

    const viewers = await queryBuilder
      .select([
        'viewer.id',
        'viewer.nickname',
        'viewer.avatar',
        'viewer.email',
        'viewer.phone',
        'viewer.created_at',
        'viewer.updated_at',
        'viewerOAuth.id',
      ])
      .orderBy('viewer.created_at', 'DESC')
      .skip(skip)
      .take(take)
      .getMany();

    const contents = viewers.map((viewer) => {
      const isActivated = Boolean(
        viewer.oauthAccounts && viewer.oauthAccounts.length > 0,
      );
      return {
        viewer,
        isBlocked: false,
        isActivated,
      };
    });

    return new ViewerListResponseDto({
      pageSize,
      page,
      totalItems,
      contents,
    });
  }

  /**
   * 更新观众手机号（超级管理员用）
   */
  async updateViewerPhone(options: {
    viewerId: string;
    phone: string;
  }): Promise<{ viewer: Viewer }> {
    const { viewerId, phone } = options;

    const viewer = await this.defaultDataSource.manager.findOne(Viewer, {
      where: { id: viewerId },
    });

    if (!viewer) {
      throw new NotFoundException('观众不存在');
    }

    await this.defaultDataSource.transaction(async (manager) => {
      await this.whitelistService.updateViewerPhone({
        viewerId,
        phone,
        manager,
        replace: true,
      });
    });

    const { password, ...viewerWithoutPassword } = viewer;
    return { viewer: viewerWithoutPassword as Viewer };
  }
}
