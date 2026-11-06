import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import {
  Repository,
  DataSource,
  In,
  EntityManager,
  FindOptionsWhere,
} from 'typeorm';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import { AccessPermissionType } from './enums/access-permission-type.enum';
import { VideoColumn } from './entities/video-column.entity';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { VTag } from '../viewer/entity/vtag.entity';
import { ViewerToTag } from '../viewer/entity/viewer-to-tag.entity';
import {
  AddAccessPermissionDto,
  RemoveAccessPermissionDto,
  QueryAccessPermissionDto,
  SubscribeWithPhoneDto,
  AccessPermissionResponseDto,
  QueryAccessPermissionResponseDto,
  SubscriptionEligibilityResponseDto,
  AccessPermissionSettingDto,
} from './dto/whitelist.dto';
import { portResult, PortResultType } from '../common/common';
import { isInternationalPhone } from '../common/is-international-phone';
import { ViewerLoginSource } from '../viewer/viewer-login-source';
import {
  isViewerBlockedForMerchant,
  VIEWER_BLOCKED_MESSAGE,
} from '../viewer/is-viewer-blocked';
import { ANTI_RECORD_IDENTITY_CACHE } from '../common/redisStaticVal';
import {
  formatColumnAuthMessage,
  resolveColumnAuthNoPermissionCode,
  throwColumnAuthError,
  ColumnAuthErrorCode,
  type ColumnAuthErrorCodeType,
} from './column-auth-error';

async function selectRows<T extends Record<string, string>>(
  manager: EntityManager,
  sql: string,
  params: unknown[],
): Promise<T[]> {
  // manager.query is typed as any in this TypeORM version.

  const raw: unknown = await manager.query(sql, params);
  if (!Array.isArray(raw)) {
    return [];
  }
  const rows: T[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const record = item as Record<string, unknown>;
    const row = {} as T;
    for (const key of Object.keys(record)) {
      const cell = record[key];
      const text =
        typeof cell === 'string' || typeof cell === 'number'
          ? String(cell)
          : '';
      row[key as keyof T] = text as T[keyof T];
    }
    rows.push(row);
  }
  return rows;
}

@Injectable()
export class WhitelistService {
  constructor(
    @InjectRepository(VideoColumnAccessPermission, 'default')
    private accessPermissionRepository: Repository<VideoColumnAccessPermission>,
    @InjectRepository(Viewer, 'default')
    private viewerRepository: Repository<Viewer>,
    @InjectRepository(VTag, 'default')
    private vtagRepository: Repository<VTag>,
    @InjectDataSource('default')
    private defaultDataSource: DataSource,
  ) {}

  /**
   * 添加专栏观看权限
   */
  async addAccessPermission(
    dto: AddAccessPermissionDto,
    userId: string,
  ): Promise<PortResultType<{ successCount: number }>> {
    // 检查专栏是否属于该userId
    const column = await this.defaultDataSource
      .createQueryBuilder(VideoColumn, 'videoColumn')
      .leftJoinAndSelect('videoColumn.classify', 'classify')
      .leftJoin('classify.user', 'user')
      .where('videoColumn.columnId = :columnId', { columnId: dto.columnId })
      .andWhere('user.userId = :userId', { userId })
      .getOne();

    if (!column) {
      throw new HttpException(
        '专栏不存在或不属于当前用户',
        HttpStatus.FORBIDDEN,
      );
    }

    const settings = await this.filterPremissionSettings(dto.settings, userId);

    // 创建需要保存的权限对象
    const permissionsToSave = settings.map((setting) => ({
      columnId: dto.columnId,
      type: setting.type,
      value: setting.value,
      userId,
    }));

    // 批量插入，遇到唯一索引冲突时自动忽略（使用 INSERT IGNORE）
    const successCount = permissionsToSave.length;
    if (successCount > 0) {
      await this.defaultDataSource
        .createQueryBuilder()
        .insert()
        .into(VideoColumnAccessPermission)
        .values(permissionsToSave)
        .orIgnore()
        .execute();
    }

    return portResult.success('添加观看权限成功', { successCount });
  }

  private async filterPremissionSettings(
    settings: AccessPermissionSettingDto[],
    userId: string,
  ) {
    const result: AccessPermissionSettingDto[] = [];
    for (const setting of settings) {
      const { type, value } = setting;
      switch (type) {
        case AccessPermissionType.TAG: {
          const tag = await this.vtagRepository.findOne({
            where: { id: value, userId },
          });
          if (tag) {
            result.push(setting);
          }
          break;
        }
        case AccessPermissionType.VIEWER_ID: {
          const viewer = await this.viewerRepository.findOne({
            where: { id: value },
          });
          if (viewer) {
            result.push(setting);
          }
          break;
        }
        case AccessPermissionType.PHONE: {
          if (isInternationalPhone(value)) {
            result.push(setting);
          }
          break;
        }
      }
    }
    return result;
  }
  /**
   * 删除专栏观看权限
   */
  async removeAccessPermission(
    dto: RemoveAccessPermissionDto,
    userId: string,
  ): Promise<PortResultType<{ deletedCount: number }>> {
    const where: FindOptionsWhere<VideoColumnAccessPermission> = {
      columnId: dto.columnId,
      userId,
    };

    if (dto.type) {
      where.type = dto.type;
    }

    if (dto.values && dto.values.length > 0) {
      where.value = In(dto.values);
    }

    const result = await this.accessPermissionRepository.delete(where);
    const deletedCount = result.affected || 0;

    return portResult.success('删除观看权限成功', { deletedCount });
  }

  /**
   * 查询专栏观看权限列表
   */
  async queryAccessPermissions(
    dto: QueryAccessPermissionDto,
    userId: string,
  ): Promise<PortResultType<QueryAccessPermissionResponseDto>> {
    const { columnId, page = 1, pageSize = 20, type } = dto;
    const skip = (page - 1) * pageSize;

    const queryBuilder = this.accessPermissionRepository
      .createQueryBuilder('permission')
      .where('permission.columnId = :columnId', { columnId })
      .andWhere('permission.userId = :userId', { userId });

    if (type) {
      queryBuilder.andWhere('permission.type = :type', { type });
    }

    const [permissions, total] = await queryBuilder
      .orderBy('permission.created_at', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    // 填充displayValue
    const list = await Promise.all(
      permissions.map(async (p) => {
        let displayValue = p.value;

        if (p.type === AccessPermissionType.TAG) {
          const tag = await this.vtagRepository.findOne({
            where: { id: p.value },
          });
          displayValue = tag ? tag.name : p.value;
        } else if (p.type === AccessPermissionType.VIEWER_ID) {
          const viewer = await this.viewerRepository.findOne({
            where: { id: p.value },
          });
          displayValue = viewer
            ? `${viewer.nickname}(${viewer.phone})`
            : p.value;
        }

        return {
          id: p.id,
          columnId: p.columnId,
          type: p.type,
          value: p.value,
          displayValue,
          userId: p.userId,
          created_at: p.created_at,
        };
      }),
    );

    return portResult.success('查询观看权限成功', {
      list,
      total,
      page,
      pageSize,
    });
  }

  /**
   * 检查观众是否有资格订阅专栏
   * 流程：
   * 1. 获取微信用户信息
   * 2. 检查是否有手机号码
   * 3. 如果没有手机号码，返回需要填写手机号码
   * 4. 如果有手机号码，检查手机号码、用户ID、标签是否在权限列表中
   */
  async checkSubscriptionEligibility(options: {
    columnId: number;
    viewerId: string;
    userId: string;
    manager?: EntityManager;
  }): Promise<SubscriptionEligibilityResponseDto> {
    const { columnId, viewerId, userId } = options;
    const manager = options.manager || this.defaultDataSource.manager;
    // 1. 获取观众信息
    const viewer = await manager.findOne(Viewer, {
      where: { id: viewerId },
    });

    if (!viewer) {
      throw new HttpException('观众不存在', HttpStatus.NOT_FOUND);
    }

    // 3. 检查观众是否有手机号码
    if (!viewer.phone || viewer.phone.trim() === '') {
      return {
        eligible: false,
        requirePhone: true,
        reason: '请填写手机号码以验证订阅资格',
      };
    }

    // 4. 检查手机号码是否在权限列表中
    const phonePermission = await manager.findOne(VideoColumnAccessPermission, {
      where: {
        columnId,
        type: AccessPermissionType.PHONE,
        value: viewer.phone,
        userId,
      },
    });

    if (phonePermission) {
      return { eligible: true };
    }

    // 5. 检查观众ID是否在权限列表中
    const viewerIdPermission = await manager.findOne(
      VideoColumnAccessPermission,
      {
        where: {
          columnId,
          type: AccessPermissionType.VIEWER_ID,
          value: viewerId,
          userId,
        },
      },
    );

    if (viewerIdPermission) {
      return { eligible: true };
    }

    // 6. 检查观众的标签是否在权限列表中
    const viewerTags = await manager.find(ViewerToTag, {
      where: { viewerId, operatorId: userId },
    });

    if (viewerTags.length > 0) {
      const tagIds = viewerTags.map((vt) => vt.tagId);
      const tagPermission = await manager.findOne(VideoColumnAccessPermission, {
        where: {
          columnId,
          type: AccessPermissionType.TAG,
          value: In(tagIds),
          userId,
        },
      });

      if (tagPermission) {
        return { eligible: true };
      }
    }

    // 仅对专栏已配置的权限类型归因
    const configuredPermissions = await manager.find(
      VideoColumnAccessPermission,
      {
        where: { columnId, userId },
        select: ['type'],
      },
    );
    const code = resolveColumnAuthNoPermissionCode(
      (configuredPermissions ?? []).map((p) => p.type),
    );

    return {
      eligible: false,
      code,
      reason: formatColumnAuthMessage(code),
    };
  }

  /**
   * 使用手机号码订阅专栏
   * 流程：
   * 1. 检查当前微信用户是否已经有手机号码
   * 2. 如果有，返回错误
   * 3. 检查viewer表中是否已经有该手机号码的用户
   * 4. 如果有，检查该用户是否已经有auth验证（即是否关联了oauth账号）
   * 5. 如果有auth验证，返回手机号码已被使用
   * 6. 如果没有auth验证，同步数据（昵称、手机号码、标签）到当前微信用户，删除未验证的用户
   * 7. 更新手机号码到当前微信用户
   * 8. 验证订阅资格
   */
  async subscribeWithPhone(options: {
    dto: SubscribeWithPhoneDto;
    viewerId: string;
    userId: string;
  }): Promise<
    PortResultType<{ success: boolean; message: string; eligible?: boolean }>
  > {
    const { dto, viewerId, userId } = options;
    return await this.defaultDataSource.transaction(async (manager) => {
      await this.updateViewerPhone({
        viewerId,
        phone: dto.phone,
        userId,
        manager,
      });

      // 8. 获取专栏ID
      const { VideoColumn } = await import('./entities/video-column.entity');
      const column = await manager.findOne(VideoColumn, {
        where: { rid: dto.rid },
      });

      if (!column) {
        throw new HttpException('专栏不存在', HttpStatus.NOT_FOUND);
      }

      // 9. 验证订阅资格
      const eligibility = await this.checkSubscriptionEligibility({
        columnId: column.columnId,
        viewerId,
        userId,
        manager,
      });

      if (!eligibility.eligible) {
        if (eligibility.requirePhone) {
          throw new HttpException(
            eligibility.reason || '请填写手机号码以验证订阅资格',
            HttpStatus.BAD_REQUEST,
          );
        }
        throwColumnAuthError(
          (eligibility.code as ColumnAuthErrorCodeType) ||
            ColumnAuthErrorCode.Z005,
        );
      }

      return portResult.success('手机号码绑定成功，可以开始订阅', {
        success: true,
        message: '手机号码绑定成功',
        eligible: true,
      });
    });
  }

  async updateViewerPhone(options: {
    viewerId: string;
    phone: string;
    manager?: EntityManager;
    replace?: boolean;
    userId?: string;
  }) {
    const { viewerId, phone, replace = false, userId } = options;
    const manager = options.manager || this.defaultDataSource.manager;
    // 1. 获取当前观众信息
    const currentViewer = await manager.findOne(Viewer, {
      where: { id: viewerId },
    });

    if (!currentViewer) {
      throw new HttpException('观众不存在', HttpStatus.NOT_FOUND);
    }

    if (userId) {
      const blocked = await isViewerBlockedForMerchant(manager, {
        userId,
        viewerId,
        phone,
      });
      if (blocked) {
        throw new HttpException(VIEWER_BLOCKED_MESSAGE, HttpStatus.FORBIDDEN);
      }
    }

    // 2. 检查当前观众是否已经有手机号码
    if (!replace && currentViewer.phone && currentViewer.phone.trim() !== '') {
      throwColumnAuthError(ColumnAuthErrorCode.Z008, HttpStatus.BAD_REQUEST);
    } else if (
      replace &&
      currentViewer.phone &&
      currentViewer.phone === phone
    ) {
      throwColumnAuthError(ColumnAuthErrorCode.Z009, HttpStatus.BAD_REQUEST);
    }

    // 3. 检查该手机号码是否已被其他观众使用
    const existingViewer = await manager.findOne(Viewer, {
      where: { phone: phone },
    });

    if (existingViewer && existingViewer.id !== viewerId) {
      // 4. 检查该观众是否有auth验证
      const hasOAuth = await manager.exists(ViewerOAuth, {
        where: { viewer_id: existingViewer.id },
      });

      if (hasOAuth) {
        throwColumnAuthError(ColumnAuthErrorCode.Z010, HttpStatus.BAD_REQUEST);
      }

      // 5. 同步数据：昵称、标签
      if (existingViewer.nickname && existingViewer.nickname.trim() !== '') {
        currentViewer.nickname = existingViewer.nickname;
      }

      if (userId) {
        // 同步标签
        const existingTags = await manager.find(ViewerToTag, {
          where: { viewerId: existingViewer.id, operatorId: userId },
        });

        for (const tag of existingTags) {
          const existingCurrentTag = await manager.findOne(ViewerToTag, {
            where: {
              viewerId: currentViewer.id,
              tagId: tag.tagId,
              operatorId: tag.operatorId,
            },
          });

          if (!existingCurrentTag) {
            const newTag = manager.create(ViewerToTag, {
              viewerId: currentViewer.id,
              tagId: tag.tagId,
              operatorId: tag.operatorId,
            });
            await manager.save(ViewerToTag, newTag);
          }
        }
      }

      // 6. 迁移旧观众的账号关联到当前观众（PQYO-23196 Bug：授权登录后姓名被游客昵称覆盖）。
      //    viewer_to_user.real_name 是「用户姓名」的唯一存储，随旧观众被删会丢失。
      const migratedUserIds = await this.migrateViewerLinks(
        manager,
        existingViewer.id,
        currentViewer.id,
      );

      // 7. 将指定观看（viewer_id 类型权限）从旧观众更新为当前观众 ID。
      //    旧观众可能已经订过专栏，video_column_to_viewer.viewerId 外键会拦住删除。
      //    先把订阅改挂到当前观众，再删未验证的旧观众。
      await manager.update(
        VideoColumnAccessPermission,
        { type: AccessPermissionType.VIEWER_ID, value: existingViewer.id },
        { value: currentViewer.id },
      );
      await this.moveViewerRowsBeforeDelete(
        manager,
        existingViewer.id,
        currentViewer.id,
      );
      await manager.delete(Viewer, { id: existingViewer.id });

      // 8. 姓名已随关联迁移到当前观众，失效防录屏身份缓存（失败不阻断订阅）
      // deleteRedisCache 延迟引入，避免本模块被其它 spec 静态引入时触发 redis 初始化副作用
      const { deleteRedisCache } = await import(
        '../common/decorators/redisCache'
      );
      for (const migratedUserId of migratedUserIds) {
        try {
          await deleteRedisCache(ANTI_RECORD_IDENTITY_CACHE, [
            currentViewer.id,
            migratedUserId,
          ]);
        } catch (cacheError) {
          console.error(
            `清除防录屏身份缓存失败: viewerId=${currentViewer.id}, userId=${migratedUserId}`,
            cacheError,
          );
        }
      }
    }

    // 9. 更新手机号码到当前观众
    currentViewer.phone = phone;

    // 更新登录来源
    currentViewer.loginSource = ViewerLoginSource.ADMIN;

    await manager.save(Viewer, currentViewer);
  }

  /**
   * 删除未验证的旧观众前，挪走仍引用 viewer.id 的行。
   * 同一专栏两边都订过时保留当前观众的订阅，删掉旧的。
   */
  private async moveViewerRowsBeforeDelete(
    manager: EntityManager,
    fromViewerId: string,
    toViewerId: string,
  ) {
    const relations = await selectRows<{
      relationId: string;
      videoColumnColumnId: string;
    }>(
      manager,
      'SELECT `relationId`, `videoColumnColumnId` FROM `video_column_to_viewer` WHERE `viewerId` = ?',
      [fromViewerId],
    );

    for (const relation of relations) {
      const occupied = await selectRows<{ relationId: string }>(
        manager,
        'SELECT `relationId` FROM `video_column_to_viewer` WHERE `videoColumnColumnId` = ? AND `viewerId` = ? LIMIT 1',
        [relation.videoColumnColumnId, toViewerId],
      );

      if (occupied.length > 0) {
        await manager.query(
          'DELETE FROM `video_column_viewer_stat` WHERE `videoColumnToViewerRelationId` = ?',
          [relation.relationId],
        );
        await manager.query(
          'DELETE FROM `video_column_to_viewer` WHERE `relationId` = ?',
          [relation.relationId],
        );
        continue;
      }

      await manager.query(
        'DELETE s FROM `video_column_viewer_stat` s INNER JOIN `video_column_viewer_stat` c ON c.`columnId` = s.`columnId` AND c.`videoId` = s.`videoId` AND c.`viewerId` = ? WHERE s.`videoColumnToViewerRelationId` = ?',
        [toViewerId, relation.relationId],
      );
      await manager.query(
        'UPDATE `video_column_viewer_stat` SET `viewerId` = ? WHERE `videoColumnToViewerRelationId` = ?',
        [toViewerId, relation.relationId],
      );
      await manager.query(
        'UPDATE `video_column_to_viewer` SET `viewerId` = ? WHERE `relationId` = ?',
        [toViewerId, relation.relationId],
      );
    }

    await manager.query(
      'DELETE t FROM `viewer_to_tag` t INNER JOIN `viewer_to_tag` c ON c.`viewerId` = ? AND c.`tagId` = t.`tagId` AND c.`operatorId` = t.`operatorId` WHERE t.`viewerId` = ?',
      [toViewerId, fromViewerId],
    );
    await manager.query(
      'UPDATE `viewer_to_tag` SET `viewerId` = ? WHERE `viewerId` = ?',
      [toViewerId, fromViewerId],
    );
  }

  /**
   * 手机号合并时把旧观众的 viewer_to_user 关联迁移到当前观众，返回涉及的 userId。
   * real_name（用户姓名）存在 viewer_to_user，必须迁移，否则管理员设置的姓名随旧观众被删而丢失。
   * 同一 userId 当前观众已有行时合并 real_name（保留已有非空值），再删旧行。
   */
  private async migrateViewerLinks(
    manager: EntityManager,
    fromViewerId: string,
    toViewerId: string,
  ): Promise<string[]> {
    const migratedUserIds: string[] = [];
    const links = await manager.find(ViewerToUser, {
      where: { viewerId: fromViewerId },
    });

    for (const link of links) {
      const currentLink = await manager.findOne(ViewerToUser, {
        where: { viewerId: toViewerId, userId: link.userId },
      });

      if (currentLink && currentLink.id !== link.id) {
        const currentRealName = (currentLink.realName || '').trim();
        const oldRealName = (link.realName || '').trim();
        if (currentRealName === '' && oldRealName !== '') {
          currentLink.realName = oldRealName;
          await manager.save(ViewerToUser, currentLink);
        }
        await manager.delete(ViewerToUser, { id: link.id });
      } else if (!currentLink) {
        link.viewerId = toViewerId;
        await manager.save(ViewerToUser, link);
      }
      migratedUserIds.push(link.userId);
    }

    return migratedUserIds;
  }
}
