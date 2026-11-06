import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { VideoService } from '../video/video.service';
import { Repository } from 'typeorm';
import { Lock } from '../common/decorators/methodLock';
import { portResult, PortResultType } from '../common/common';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { User } from '../user/entity/user.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { UserCategoryItemType } from './enums/user-category-item-type.enum';
import {
  MAX_CATEGORY_LEVEL,
  UserVideoCategory,
} from './entities/user-video-category.entity';
import {
  AddColumnToUserCategoryDto,
  AddVideoToUserCategoryDto,
  CreateUserVideoCategoryDto,
  ListUserVideoCategoryItemsDetailedQueryDto,
  ListUserVideoCategoryItemsQueryDto,
  UpdateUserVideoCategoryDto,
} from './dto/user-video-category.dto';
import { ChangeVideoOrderDto } from '../video-column/dto/change-video-order.dto';
import { outputLogger } from '../common/initLogger';
import { RedisLockSimple } from '../common/redis-lock';
import { CHANGE_CATEGORY_ITEM_ORDER_LOCK } from '../common/redisStaticVal';
import { VideoColumnService } from '../video-column/video-column.service';
import { QueryVideoColumnDto } from '../video-column/dto/query-video-column.dto';
import { CataService } from '../cata/cata.service';
import { CataEntityFactory } from '../cata/entity/cata.entity';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import {
  CataContentItemService,
  CATA_CONTENT_ORDER_INTERVAL,
} from '../cata-content-item/cata-content-item.service';
import {
  buildCuplayerCategoryExtForCreate,
  extractCuplayerCategoryFromExt,
  mergeCuplayerCategoryExt,
} from './cata-category-ext.util';

/** 与 classify.service ClassifyVideo.order 相同的排序间隔 */
const ORDER_INTERVAL = CATA_CONTENT_ORDER_INTERVAL;

/** 懒加载分类列表项（不含 children，用 hasChildren 表示是否还有下级） */
export interface UserVideoCategoryListItem {
  categoryId: number;
  parentId: number | null;
  categoryName: string;
  coverImageUrl: string | null;
  description: string | null;
  sortOrder: number;
  level: number;
  hasChildren: boolean;
}

/** createCategory 入参（首参需为对象以配合 @Lock） */
export interface CreateUserVideoCategoryPayload {
  userId: string;
  polyvUserId: string;
  dto: CreateUserVideoCategoryDto;
}

export interface UserVideoCategoryDetailedItem {
  relationId: number;
  itemType: UserCategoryItemType;
  sortOrder: number;
  videoPoolId?: string;
  columnId?: number;
  detail: unknown;
}

export interface UserVideoCategoryDetailedListResponse {
  list: UserVideoCategoryDetailedItem[];
  total: number;
  page: number;
  pageSize: number;
}

/** GET .../items 分页项（含与视频/专栏详情接口一致的 detail） */
export interface UserVideoCategoryItemWithDetail {
  relationId: number;
  itemType: UserCategoryItemType;
  sortOrder: number;
  videoPoolId?: string;
  columnId?: number;
  detail: unknown;
}

export interface UserVideoCategoryItemsListResponse {
  list: UserVideoCategoryItemWithDetail[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class UserVideoCategoryService {
  constructor(
    @InjectRepository(VideoSetting, 'default')
    private readonly videoSettingRepo: Repository<VideoSetting>,
    @InjectRepository(VideoColumn, 'default')
    private readonly videoColumnRepo: Repository<VideoColumn>,
    private readonly videoService: VideoService,
    private readonly videoColumnService: VideoColumnService,
    private readonly cataService: CataService,
    private readonly cataContentItemService: CataContentItemService,
  ) {}

  private levelFromCatatree(catatree?: string | null): number {
    if (!catatree) {
      return 1;
    }
    return catatree.split(',').filter(Boolean).length;
  }

  private categoryStubFromCata(c: {
    cataid: number;
    parentid?: number | null;
    cataname?: string | null;
    catatree?: string | null;
    catasort?: string | null;
    ext?: string | null;
  }): UserVideoCategory {
    const sortOrder = parseInt(String(c.catasort || '0'), 10) || 0;
    const level = Math.min(
      Math.max(this.levelFromCatatree(c.catatree), 1),
      MAX_CATEGORY_LEVEL,
    ) as 1 | 2 | 3 | 4;
    const { coverImageUrl, description } = extractCuplayerCategoryFromExt(
      c.ext,
    );
    return {
      categoryId: Number(c.cataid),
      parentId:
        c.parentid != null && Number(c.parentid) > 0
          ? Number(c.parentid)
          : null,
      categoryName: c.cataname || '',
      coverImageUrl,
      description,
      sortOrder,
      level,
    } as UserVideoCategory;
  }

  private async updateVideoPoolCata(
    videoOwnerUserId: string,
    videoPoolId: string,
    cataid: number,
    catatree: string,
  ): Promise<void> {
    const repo = VideoPoolEntityFactory.getRepository(videoOwnerUserId);
    await repo.update(
      { video_pool_id: videoPoolId },
      {
        cataid: String(cataid),
        catatree,
        lmodify: String(Date.now()),
      },
    );
  }

  @Lock({ ttl: 5, keys: ['userId'] })
  async createCategory(
    payload: CreateUserVideoCategoryPayload,
  ): Promise<PortResultType<{ category: UserVideoCategory }>> {
    const { polyvUserId, dto } = payload;
    const parentid = dto.parentId ?? 1;
    try {
      let parentCata = null;
      if (parentid !== 1) {
        parentCata = await this.cataService.getCata({
          userid: polyvUserId,
          cataid: parentid,
        });
        if (!parentCata || parentCata.userid !== polyvUserId) {
          return portResult.fail('父分类不存在');
        }
      }
      const parentDepth = this.levelFromCatatree(
        parentCata ? parentCata.catatree : null,
      );
      if (parentDepth >= MAX_CATEGORY_LEVEL) {
        return portResult.fail(
          `分类层级最多${MAX_CATEGORY_LEVEL}级，无法在目标分类下继续创建`,
        );
      }

      const ext = buildCuplayerCategoryExtForCreate(
        dto.coverImageUrl,
        dto.description,
      );
      const res = await this.cataService.addCata({
        userid: polyvUserId,
        parentid,
        cataname: dto.categoryName,
        ...(ext ? { ext } : {}),
      });
      if (!res.success || !res.data?.cataid) {
        return portResult.fail(res.message || '创建分类失败');
      }
      const cata = await this.cataService.getCata({
        userid: polyvUserId,
        cataid: res.data.cataid,
      });
      const fallbackMeta = extractCuplayerCategoryFromExt(ext);
      return portResult.success('创建成功', {
        category: cata
          ? this.categoryStubFromCata(cata)
          : ({
              categoryId: res.data.cataid,
              parentId: dto.parentId ?? null,
              categoryName: dto.categoryName,
              coverImageUrl: fallbackMeta.coverImageUrl,
              description: fallbackMeta.description,
              sortOrder: dto.sortOrder ?? 0,
              level: 1,
            } as UserVideoCategory),
      });
    } catch (e) {
      if (e instanceof BadRequestException) {
        return portResult.fail(e.message);
      }
      throw e;
    }
  }

  async updateCategory(
    userId: string,
    polyvUserId: string,
    dto: UpdateUserVideoCategoryDto,
  ): Promise<PortResultType<{ category: UserVideoCategory }>> {
    const cata = await this.cataService.getCata({
      userid: polyvUserId,
      cataid: dto.categoryId,
    });
    if (!cata || cata.userid !== polyvUserId) {
      return portResult.fail('分类不存在');
    }

    if (dto.categoryName != null) {
      const r = await this.cataService.updateCata(
        polyvUserId,
        dto.categoryId,
        dto.categoryName,
      );
      if (!r.success) {
        return portResult.fail(r.message || '修改失败');
      }
    }

    if (dto.parentId !== undefined) {
      const dest = dto.parentId === null ? 1 : dto.parentId;
      const r = await this.cataService.moveCata(
        polyvUserId,
        dto.categoryId,
        dest,
      );
      if (!r.success) {
        return portResult.fail(r.message || '移动分类失败');
      }
    }

    if (dto.coverImageUrl !== undefined || dto.description !== undefined) {
      const merged = mergeCuplayerCategoryExt(cata.ext, {
        ...(dto.coverImageUrl !== undefined
          ? { coverImageUrl: dto.coverImageUrl }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      });
      const rExt = await this.cataService.updateCataExt(
        polyvUserId,
        dto.categoryId,
        merged,
      );
      if (!rExt.success) {
        return portResult.fail(rExt.message || '更新分类扩展信息失败');
      }
    }

    const fresh = await this.cataService.getCata({
      userid: polyvUserId,
      cataid: dto.categoryId,
    });
    if (!fresh) {
      return portResult.fail('分类不存在');
    }
    return portResult.success('更新成功', {
      category: this.categoryStubFromCata(fresh),
    });
  }

  async deleteCategory(
    userId: string,
    polyvUserId: string,
    categoryId: number,
  ): Promise<PortResultType<Record<string, never>>> {
    const r = await this.cataService.deleteCata(
      polyvUserId,
      categoryId,
      userId,
    );
    if (!r.success) {
      return portResult.fail(r.message || '删除失败');
    }
    return portResult.success('删除成功');
  }

  /**
   * 按父节点懒加载分类列表（数据源：Polyv cata_*）。
   * - 不传 parentId：返回 parentid=1 的直接子分类（默认分类下的第一级）
   * - 传 parentId：返回该 cata 下的直接子分类
   */
  async listCategoriesByParent(
    polyvUserId: string,
    parentId?: number,
  ): Promise<PortResultType<UserVideoCategoryListItem[]>> {
    const effectiveParent = parentId === undefined ? 1 : parentId;
    const parentCata = await this.cataService.getCata({
      userid: polyvUserId,
      cataid: effectiveParent,
    });
    // 虚拟根「默认分类」cataid=1 在库中可能无行（与 addCata/getAllCata 一致）
    if (!parentCata && effectiveParent !== 1) {
      return portResult.fail('父分类不存在');
    }

    const repo = CataEntityFactory.getRepository(polyvUserId);
    const rows = await repo.find({
      where: {
        userid: polyvUserId,
        parentid: effectiveParent,
        isdel: 0,
      },
      order: { cataid: 'DESC' },
    });

    const data: UserVideoCategoryListItem[] = [];
    for (const c of rows) {
      const cid = Number(c.cataid);
      const childCount = await repo.count({
        where: { userid: polyvUserId, parentid: cid, isdel: 0 },
      });
      const { coverImageUrl, description } = extractCuplayerCategoryFromExt(
        c.ext,
      );
      data.push({
        categoryId: cid,
        parentId:
          c.parentid != null && Number(c.parentid) > 0
            ? Number(c.parentid)
            : null,
        categoryName: c.cataname || '',
        coverImageUrl,
        description,
        sortOrder: parseInt(String(c.catasort || '0'), 10) || 0,
        level: this.levelFromCatatree(c.catatree),
        hasChildren: childCount > 0,
      });
    }

    return portResult.success('ok', data);
  }

  async addVideo(
    userId: string,
    polyvUserId: string,
    dto: AddVideoToUserCategoryDto,
  ): Promise<
    PortResultType<{
      items: { relationId: number; videoPoolId: string }[];
      failed?: { videoPoolId: string; message: string }[];
    }>
  > {
    const targetCata = await this.cataService.getCata({
      userid: polyvUserId,
      cataid: dto.categoryId,
    });
    if (!targetCata || targetCata.userid !== polyvUserId) {
      return portResult.fail('分类不存在');
    }
    if (!targetCata.catatree) {
      return portResult.fail('分类数据异常');
    }

    const seen = new Set<string>();
    const rawIds: string[] = [];
    for (const id of dto.videoPoolIds) {
      const trimmed = id?.trim();
      if (!trimmed) {
        continue;
      }
      const videoPoolId = this.videoService.getVPoolIdFromVid(trimmed);
      if (seen.has(videoPoolId)) {
        continue;
      }
      seen.add(videoPoolId);
      rawIds.push(trimmed);
    }

    if (rawIds.length === 0) {
      return portResult.fail('请至少填写一个有效的视频池 id');
    }

    const items: { relationId: number; videoPoolId: string }[] = [];
    const failed: { videoPoolId: string; message: string }[] = [];

    for (const rawVid of rawIds) {
      const videoPoolId = this.videoService.getVPoolIdFromVid(rawVid);
      const video = await this.videoService.getVideoPoolByPoolId(rawVid);
      if (!video || video.userid !== userId) {
        failed.push({
          videoPoolId: rawVid,
          message: '视频不存在或不属于当前用户',
        });
        continue;
      }
      const videoTitle = video.title || '';

      let vs = await this.videoSettingRepo.findOne({
        where: { video_pool_id: videoPoolId, userId },
      });
      if (!vs) {
        vs = this.videoSettingRepo.create({
          video_pool_id: videoPoolId,
          userId,
          title: videoTitle,
          user: { userId } as User,
        });
        vs = await this.videoSettingRepo.save(vs);
      }

      const exists = await this.cataContentItemService.findVideoDuplicate(
        userId,
        dto.categoryId,
        videoPoolId,
      );
      if (exists) {
        failed.push({
          videoPoolId: rawVid,
          message: '该视频已在此分类下',
        });
        continue;
      }

      await this.updateVideoPoolCata(
        userId,
        videoPoolId,
        dto.categoryId,
        targetCata.catatree,
      );

      const sortOrder =
        await this.cataContentItemService.getNextSortOrderForCata(
          userId,
          dto.categoryId,
        );
      const saved = await this.cataContentItemService.createVideoItem(
        userId,
        dto.categoryId,
        videoPoolId,
        sortOrder,
      );
      items.push({ relationId: saved.relationId, videoPoolId });
    }

    if (items.length === 0) {
      return portResult.fail(
        failed.length
          ? failed.map((f) => `${f.videoPoolId}: ${f.message}`).join('；')
          : '未添加任何视频',
      );
    }

    return portResult.success('添加成功', {
      items,
      ...(failed.length ? { failed } : {}),
    });
  }

  async addColumn(
    userId: string,
    polyvUserId: string,
    dto: AddColumnToUserCategoryDto,
  ): Promise<
    PortResultType<{
      items: { relationId: number; columnId: number }[];
      failed?: { columnId: number; message: string }[];
    }>
  > {
    const targetCata = await this.cataService.getCata({
      userid: polyvUserId,
      cataid: dto.categoryId,
    });
    if (!targetCata || targetCata.userid !== polyvUserId) {
      return portResult.fail('分类不存在');
    }

    const uniqueColumnIds = [...new Set(dto.columnIds)];
    const items: { relationId: number; columnId: number }[] = [];
    const failed: { columnId: number; message: string }[] = [];

    for (const columnId of uniqueColumnIds) {
      const column = await this.videoColumnRepo.findOne({
        where: { columnId },
        relations: ['classify', 'classify.user'],
      });
      if (!column?.classify?.user || column.classify.user.userId !== userId) {
        failed.push({
          columnId,
          message: '专栏不存在或不属于当前用户',
        });
        continue;
      }

      const exists = await this.cataContentItemService.findColumnDuplicate(
        userId,
        dto.categoryId,
        columnId,
      );
      if (exists) {
        failed.push({
          columnId,
          message: '该专栏已在此分类下',
        });
        continue;
      }

      const sortOrder =
        await this.cataContentItemService.getNextSortOrderForCata(
          userId,
          dto.categoryId,
        );
      const saved = await this.cataContentItemService.createColumnItem(
        userId,
        dto.categoryId,
        columnId,
        sortOrder,
      );
      items.push({ relationId: saved.relationId, columnId });
    }

    if (items.length === 0) {
      return portResult.fail(
        failed.length
          ? failed.map((f) => `${f.columnId}: ${f.message}`).join('；')
          : '未添加任何专栏',
      );
    }

    return portResult.success('添加成功', {
      items,
      ...(failed.length ? { failed } : {}),
    });
  }

  async removeItem(
    userId: string,
    polyvUserId: string,
    relationId: number,
  ): Promise<PortResultType<Record<string, never>>> {
    const item = await this.cataContentItemService.findOneByRelationForUser(
      relationId,
      userId,
    );
    if (!item) {
      return portResult.fail('记录不存在');
    }

    if (item.itemType === UserCategoryItemType.VIDEO) {
      const vpid = item.videoSetting?.video_pool_id;
      await this.cataContentItemService.removeItem(item);
      if (vpid) {
        await this.updateVideoPoolCata(userId, vpid, 1, '1');
      }
    } else {
      await this.cataContentItemService.removeItem(item);
    }

    return portResult.success('移除成功');
  }

  async listItems(
    userId: string,
    categoryId: number,
    queryDto: ListUserVideoCategoryItemsQueryDto,
  ): Promise<PortResultType<UserVideoCategoryItemsListResponse>> {
    const cata = await this.cataService.getCata({
      userid: userId,
      cataid: categoryId,
    });
    if (!cata || cata.userid !== userId) {
      return portResult.fail('分类不存在');
    }

    const total = await this.cataContentItemService.countByCata(
      userId,
      categoryId,
    );
    const page = queryDto.page ?? 1;
    const pageSize = queryDto.pageSize ?? 10;
    const skip = (page - 1) * pageSize;
    const pagedItems = await this.cataContentItemService.listByCataPaged(
      userId,
      categoryId,
      skip,
      pageSize,
    );

    const list: UserVideoCategoryItemWithDetail[] = await Promise.all(
      pagedItems.map(async (i) => {
        if (i.itemType === UserCategoryItemType.VIDEO) {
          const videoPoolId = i.videoSetting?.video_pool_id;
          let detail: unknown = null;
          if (videoPoolId) {
            const vr = await this.videoService.getVideoInfo(
              videoPoolId,
              userId,
            );
            detail = vr.success ? (vr.data ?? null) : null;
          }
          return {
            relationId: i.relationId,
            itemType: i.itemType,
            sortOrder: i.sortOrder,
            videoPoolId,
            detail,
          };
        }

        const columnId = i.columnId ?? undefined;
        let detail: unknown = null;
        if (columnId != null) {
          try {
            const cr = await this.videoColumnService.findOne(String(columnId));
            detail = cr.success ? (cr.data ?? null) : null;
          } catch {
            detail = null;
          }
        }
        return {
          relationId: i.relationId,
          itemType: i.itemType,
          sortOrder: i.sortOrder,
          columnId,
          detail,
        };
      }),
    );

    return portResult.success('ok', { list, total, page, pageSize });
  }

  async listItemsDetailed(
    userId: string,
    categoryId: number,
    queryDto: ListUserVideoCategoryItemsDetailedQueryDto,
  ): Promise<PortResultType<UserVideoCategoryDetailedListResponse>> {
    const cata = await this.cataService.getCata({
      userid: userId,
      cataid: categoryId,
    });
    if (!cata || cata.userid !== userId) {
      return portResult.fail('分类不存在');
    }

    const total = await this.cataContentItemService.countByCata(
      userId,
      categoryId,
    );
    const page = queryDto.page ?? 1;
    const pageSize = queryDto.pageSize ?? 10;
    const skip = (page - 1) * pageSize;
    const pagedItems = await this.cataContentItemService.listByCataPaged(
      userId,
      categoryId,
      skip,
      pageSize,
    );

    const data: UserVideoCategoryDetailedItem[] = await Promise.all(
      pagedItems.map(async (item) => {
        if (item.itemType === UserCategoryItemType.VIDEO) {
          const videoPoolId = item.videoSetting?.video_pool_id ?? '';
          const basicInfo = videoPoolId
            ? await this.videoService.getVideosBasicInfo(userId, [videoPoolId])
            : [];
          const detail = basicInfo[0]
            ? {
                ...basicInfo[0],
                relationId: item.relationId,
                order: item.sortOrder,
                totalLikeCount: item.videoSetting?.total_like_count ?? 0,
                viewCount: 0,
                viewerCount: 0,
              }
            : null;
          return {
            relationId: item.relationId,
            itemType: item.itemType,
            sortOrder: item.sortOrder,
            videoPoolId: videoPoolId || undefined,
            detail,
          };
        }

        const columnId = item.columnId ?? 0;
        const colQuery: QueryVideoColumnDto = {
          page: 1,
          pageSize: 1000,
        };
        const detail = columnId
          ? await this.videoColumnService.getVideosByColumnIdWithViewerCount({
              columnId,
              queryDto: colQuery,
              checkShelfStatus: false,
            })
          : null;
        return {
          relationId: item.relationId,
          itemType: item.itemType,
          sortOrder: item.sortOrder,
          columnId: item.columnId ?? undefined,
          detail,
        };
      }),
    );

    return portResult.success('ok', {
      list: data,
      total,
      page,
      pageSize,
    });
  }

  @RedisLockSimple(`${CHANGE_CATEGORY_ITEM_ORDER_LOCK}:{categoryId}`, {
    ttl: 30,
    retryTimes: 0,
    errorMessage: '操作繁忙，请稍后重试',
  })
  async changeItemOrder(
    userId: string,
    polyvUserId: string,
    categoryId: number,
    dto: ChangeVideoOrderDto,
  ): Promise<PortResultType<Record<string, never>>> {
    const { currentIndex, newIndex } = dto;
    if (currentIndex === newIndex) {
      return portResult.success('顺序未变化');
    }

    const cata = await this.cataService.getCata({
      userid: polyvUserId,
      cataid: categoryId,
    });
    if (!cata || cata.userid !== polyvUserId) {
      return portResult.fail('分类不存在');
    }

    const itemCount = await this.cataContentItemService.countByCata(
      userId,
      categoryId,
    );
    if (itemCount === 0) {
      return portResult.fail('该分类下暂无内容');
    }

    const itemDetail = await this.cataContentItemService.getItemDetailByIndex(
      userId,
      categoryId,
      currentIndex,
    );
    if (!itemDetail) {
      return portResult.info('当前条目不存在', HttpStatus.NOT_FOUND);
    }

    const currentOrder = itemDetail.order;

    const targetOrderDetail =
      await this.cataContentItemService.getItemDetailByIndex(
        userId,
        categoryId,
        newIndex,
      );
    let newOrder = currentOrder + 1;
    if (!targetOrderDetail) {
      return portResult.info('目标位置不存在', HttpStatus.NOT_FOUND);
    }
    const targetOrder = targetOrderDetail.order;

    const nextDetail =
      newIndex === 1
        ? null
        : await this.cataContentItemService.getItemDetailByIndex(
            userId,
            categoryId,
            newIndex > currentIndex ? newIndex + 1 : newIndex - 1,
          );

    if (nextDetail) {
      const nextOrder = nextDetail.order;
      const startOrder = newIndex > currentIndex ? targetOrder : nextOrder;
      const endOrder = newIndex > currentIndex ? nextOrder : targetOrder;
      newOrder = Math.ceil((startOrder + endOrder) / 2);
      if (newOrder === endOrder) {
        await this.cataContentItemService.moveOrderIncrementFrom(
          userId,
          categoryId,
          endOrder,
        );
        newOrder = Math.ceil((startOrder + endOrder + ORDER_INTERVAL) / 2);
      }
    } else {
      newOrder =
        newIndex > currentIndex
          ? targetOrder + ORDER_INTERVAL
          : Math.ceil(targetOrder / 2);
      if (newIndex < currentIndex && newOrder === targetOrder) {
        await this.cataContentItemService.moveOrderIncrementFrom(
          userId,
          categoryId,
          targetOrder,
        );
        newOrder = Math.ceil((targetOrder + ORDER_INTERVAL) / 2);
      }
    }

    const result = await this.cataContentItemService.updateSortOrder(
      itemDetail.relationId,
      newOrder,
    );
    outputLogger.info({
      type: 'changeUserCategoryItemOrder',
      result,
      categoryId,
      dto,
    });

    return portResult.success('调整顺序成功');
  }
}
