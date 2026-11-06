import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Relation, Repository } from 'typeorm';
import { CataContentItem } from './entities/cata-content-item.entity';
import { UserCategoryItemType } from '../user-video-category/enums/user-category-item-type.enum';
import { VideoSetting } from '../video/entity/video_setting.entity';

/** 与 UserVideoCategoryService / ClassifyService 一致 */
export const CATA_CONTENT_ORDER_INTERVAL = 1000;

@Injectable()
export class CataContentItemService {
  constructor(
    @InjectRepository(CataContentItem, 'default')
    private readonly repo: Repository<CataContentItem>,
    @InjectRepository(VideoSetting, 'default')
    private readonly videoSettingRepo: Repository<VideoSetting>,
  ) {}

  private cataidStr(cataid: number): string {
    return String(cataid);
  }

  async deleteByUserAndVideoPoolId(
    userId: string,
    videoPoolId: string,
  ): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .delete()
      .from(CataContentItem)
      .where('user_id = :userId', { userId })
      .andWhere('video_pool_id = :videoPoolId', { videoPoolId })
      .execute();
  }

  async deleteByCataids(userId: string, cataids: number[]): Promise<void> {
    if (cataids.length === 0) {
      return;
    }
    await this.repo
      .createQueryBuilder()
      .delete()
      .from(CataContentItem)
      .where('user_id = :userId', { userId })
      .andWhere('cataid IN (:...cataids)', {
        cataids: cataids.map((c) => String(c)),
      })
      .execute();
  }

  async findOneByRelationForUser(
    relationId: number,
    userId: string,
  ): Promise<CataContentItem | null> {
    return this.repo.findOne({
      where: { relationId, userId },
      relations: ['videoSetting', 'videoColumn'],
    });
  }

  async removeItem(item: CataContentItem): Promise<void> {
    await this.repo.remove(item);
  }

  async findVideoDuplicate(
    userId: string,
    cataid: number,
    videoPoolId: string,
  ): Promise<CataContentItem | null> {
    return this.repo.findOne({
      where: {
        userId,
        cataid: this.cataidStr(cataid),
        itemType: UserCategoryItemType.VIDEO,
        videoSetting: { video_pool_id: videoPoolId },
      },
      relations: ['videoSetting'],
    });
  }

  async findColumnDuplicate(
    userId: string,
    cataid: number,
    columnId: number,
  ): Promise<CataContentItem | null> {
    return this.repo.findOne({
      where: {
        userId,
        cataid: this.cataidStr(cataid),
        itemType: UserCategoryItemType.COLUMN,
        columnId,
      },
    });
  }

  async getNextSortOrderForCata(
    userId: string,
    cataid: number,
  ): Promise<number> {
    const maxSort = await this.repo.maximum('sortOrder', {
      userId,
      cataid: this.cataidStr(cataid),
    });
    return (maxSort ?? 0) + CATA_CONTENT_ORDER_INTERVAL;
  }

  async createVideoItem(
    userId: string,
    cataid: number,
    videoPoolId: string,
    sortOrder: number,
  ): Promise<CataContentItem> {
    const row = this.repo.create({
      userId,
      cataid: this.cataidStr(cataid),
      itemType: UserCategoryItemType.VIDEO,
      videoSetting: {
        video_pool_id: videoPoolId,
      } as Relation<VideoSetting>,
      columnId: null,
      videoColumn: null,
      sortOrder,
    });
    return this.repo.save(row);
  }

  async createColumnItem(
    userId: string,
    cataid: number,
    columnId: number,
    sortOrder: number,
  ): Promise<CataContentItem> {
    const row = this.repo.create({
      userId,
      cataid: this.cataidStr(cataid),
      itemType: UserCategoryItemType.COLUMN,
      videoSetting: null,
      columnId,
      sortOrder,
    });
    return this.repo.save(row);
  }

  async listByCataOrdered(
    userId: string,
    cataid: number,
  ): Promise<CataContentItem[]> {
    return this.repo.find({
      where: { userId, cataid: this.cataidStr(cataid) },
      relations: ['videoSetting', 'videoColumn'],
      order: { sortOrder: 'ASC', relationId: 'ASC' },
    });
  }

  async listByCataPaged(
    userId: string,
    cataid: number,
    skip: number,
    take: number,
  ): Promise<CataContentItem[]> {
    return this.repo.find({
      where: { userId, cataid: this.cataidStr(cataid) },
      relations: ['videoSetting', 'videoColumn'],
      order: { sortOrder: 'ASC', relationId: 'ASC' },
      skip,
      take,
    });
  }

  async countByCata(userId: string, cataid: number): Promise<number> {
    return this.repo.count({
      where: { userId, cataid: this.cataidStr(cataid) },
    });
  }

  async getItemDetailByIndex(
    userId: string,
    cataid: number,
    index: number,
  ): Promise<{ relationId: number; order: number } | null> {
    const skip = index - 1;
    const rows = await this.repo.find({
      where: { userId, cataid: this.cataidStr(cataid) },
      order: { sortOrder: 'ASC', relationId: 'ASC' },
      skip,
      take: 1,
    });
    const row = rows[0];
    if (!row) {
      return null;
    }
    return { relationId: row.relationId, order: row.sortOrder };
  }

  async updateSortOrder(relationId: number, sortOrder: number): Promise<void> {
    await this.repo.update({ relationId }, { sortOrder });
  }

  async moveOrderIncrementFrom(
    userId: string,
    cataid: number,
    targetOrder: number,
  ): Promise<void> {
    await this.repo.increment(
      {
        userId,
        cataid: this.cataidStr(cataid),
        sortOrder: MoreThanOrEqual(targetOrder),
      },
      'sortOrder',
      CATA_CONTENT_ORDER_INTERVAL,
    );
  }

  /**
   * 批量移动视频到目标分类后：删除旧关联并追加到目标分类末尾（DELETE + 单次多行 INSERT）。
   * 调用方单次 `videoPoolIds` 上限约 1000（与 moveVideosToCata 批大小一致），不再二次分包。
   */
  async syncVideosMovedToCata(
    cuplayerUserId: string,
    targetCataid: number,
    videoPoolIds: string[],
  ): Promise<void> {
    const ids = [...new Set(videoPoolIds.filter(Boolean))];
    if (ids.length === 0) {
      return;
    }

    const existingVideoSettings = await this.videoSettingRepo.find({
      where: {
        userId: cuplayerUserId,
        video_pool_id: In(ids),
      },
      select: ['video_pool_id'],
    });
    const existingIdSet = new Set(
      existingVideoSettings.map((item) => item.video_pool_id),
    );
    const missingIds = ids.filter((id) => !existingIdSet.has(id));
    if (missingIds.length > 0) {
      await this.videoSettingRepo
        .createQueryBuilder()
        .insert()
        .into(VideoSetting)
        .values(
          missingIds.map((videoPoolId) => ({
            video_pool_id: videoPoolId,
            userId: cuplayerUserId,
          })),
        )
        .orIgnore()
        .execute();
    }

    await this.repo
      .createQueryBuilder()
      .delete()
      .from(CataContentItem)
      .where('user_id = :userId', { userId: cuplayerUserId })
      .andWhere('video_pool_id IN (:...vpids)', { vpids: ids })
      .execute();

    let next =
      (await this.repo.maximum('sortOrder', {
        userId: cuplayerUserId,
        cataid: this.cataidStr(targetCataid),
      })) ?? 0;

    const table = this.repo.metadata.tableName;
    const cataidStr = this.cataidStr(targetCataid);
    const itemType = UserCategoryItemType.VIDEO;

    const placeholders = ids.map(() => '(?, ?, ?, ?, NULL, ?)').join(', ');
    const params: unknown[] = [];
    for (const vpid of ids) {
      next += CATA_CONTENT_ORDER_INTERVAL;
      params.push(cuplayerUserId, cataidStr, itemType, vpid, next);
    }
    await this.repo.manager.query(
      `INSERT INTO \`${table}\` (user_id, cataid, item_type, video_pool_id, column_id, sort_order) VALUES ${placeholders}`,
      params,
    );
  }
}
