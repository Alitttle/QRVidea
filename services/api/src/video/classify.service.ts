import {
  Injectable,
  HttpException,
  HttpStatus,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import {
  Classify,
  ClassifyVideo,
  VideoSetting,
} from './entity/video_setting.entity';
import { User } from '../user/entity/user.entity';
import { VideoService } from './video.service';
import { VideoBasicInfoDto } from './dto/video.dto';
import { RedisCache, deleteRedisCache } from '../common/decorators/redisCache';
import { RedisLockSimple } from '../common/redis-lock/redis-lock-advanced.decorator';
import { CHANGE_VIDEO_ORDER_LOCK } from '../common/redisStaticVal';
import { outputLogger } from '../common/initLogger';
import { portResult, PortResultType } from '../common/common';
import { MaterialService } from '../material/material.service';

const ORDER_INTERVAL = 1000; // 排序间隔

@Injectable()
export class ClassifyService {
  constructor(
    @InjectDataSource('default') private defaultDataSource: DataSource,
    @Inject(forwardRef(() => VideoService))
    private videoService: VideoService,
    @InjectRepository(Classify, 'default')
    private classifyRepository: Repository<Classify>,
    @InjectRepository(ClassifyVideo, 'default')
    private classifyVideoRepository: Repository<ClassifyVideo>,
    @Inject(forwardRef(() => MaterialService))
    private materialService: MaterialService,
  ) {}
  /**
   * 创建 Classify
   * @param manager 事务管理器
   * @param classifyId 分类ID
   * @param classifyName 分类名称
   * @param userId 用户ID
   * @returns 创建的 Classify 实体，如果已存在则返回 null
   */
  async createClassify(
    manager: EntityManager,
    classifyId: number,
    classifyName: string,
    userId: string,
  ): Promise<Classify | null> {
    // 检查是否存在对应的 Classify
    const existingClassify = await manager.findOne(Classify, {
      where: { classifyId },
    });

    if (existingClassify) {
      return null;
    }

    // 创建新的 Classify
    const classify = manager.create(Classify, {
      classifyId,
      classifyType: 'column',
      classifyName,
      user: { userId } as User,
    });

    await manager.save(Classify, classify);
    return classify;
  }

  /**
   * 将视频添加到指定分类
   * @param classifyId 分类ID
   * @param videoId 视频ID（video_pool_id）
   * @param userId 用户ID
   * @returns 创建的 ClassifyVideo 实体，如果已存在则返回 null
   */
  async addVideoToClassify(options: {
    classifyId: number;
    videoId: string;
    userId: string;
  }): Promise<ClassifyVideo | null> {
    const { classifyId, videoId, userId } = options;
    const videoPoolId = this.videoService.getVPoolIdFromVid(videoId);
    // 1. 使用 getVideoInfoByVid 判断视频是否存在
    const video = await this.videoService.getVideoPoolByPoolId(videoId);

    if (!video || video.userid !== userId) {
      throw new HttpException('视频不存在', HttpStatus.BAD_REQUEST);
    }

    const videoTitle = video.title || '';

    // 3. 在事务内执行所有数据库操作
    return await this.defaultDataSource.transaction(
      async (manager: EntityManager) => {
        // 3.1 判断分类是否存在
        const classifyExists = await manager.exists(Classify, {
          where: { classifyId },
        });

        if (!classifyExists) {
          throw new HttpException('分类不存在', HttpStatus.BAD_REQUEST);
        }

        // 3.2 保存或更新 VideoSetting
        let videoSetting = await manager.findOne(VideoSetting, {
          where: { video_pool_id: videoId },
        });

        if (!videoSetting) {
          // 创建新的 VideoSetting
          videoSetting = manager.create(VideoSetting, {
            video_pool_id: videoPoolId,
            userId,
            title: videoTitle,
            user: { userId } as User,
          });
          await manager.save(VideoSetting, videoSetting);
        }

        // 3.3 检查 ClassifyVideo 关系是否已存在
        const existingRelation = await manager.exists(ClassifyVideo, {
          where: {
            classify: { classifyId },
            videoSetting: { video_pool_id: videoId },
          },
          relations: ['classify', 'videoSetting'],
        });

        if (existingRelation) {
          return null; // 关系已存在
        }

        // 3.4 获取当前分类中视频的最大 order 值，新视频的 order 设为最大值 + 1
        const nextOrder = await this.getNextMaxOrder(manager, classifyId);

        // 3.5 创建 ClassifyVideo 关系
        const classifyVideo = manager.create(ClassifyVideo, {
          classify: { classifyId } as Classify,
          videoSetting: { video_pool_id: videoPoolId } as VideoSetting,
          order: nextOrder,
        });

        await manager.save(ClassifyVideo, classifyVideo);

        deleteRedisCache('getVideoCountByClassifyId', [classifyId], {
          prefix: 'video_count_by_classify_id',
        });
        return classifyVideo;
      },
    );
  }

  private async getNextMaxOrder(manager: EntityManager, classifyId: number) {
    // 3.4 获取当前分类中视频的最大 order 值，新视频的 order 设为最大值 + 1
    const maxOrderResult = await manager
      .createQueryBuilder(ClassifyVideo, 'cv')
      .select('MAX(cv.order)', 'maxOrder')
      .where('cv.classifyId = :classifyId', { classifyId })
      .getRawOne<{ maxOrder: number | null }>();

    const maxOrder = maxOrderResult?.maxOrder ?? 0;
    return maxOrder + ORDER_INTERVAL;
  }

  /**
   * 修改视频在分类中的排序
   * @param options 参数对象
   * @param options.classifyId 分类ID
   * @param options.videoId 视频ID（video_pool_id）
   * @param options.currentIndex 当前视频索引
   * @param options.newIndex 目标视频索引
   */
  @RedisLockSimple(`${CHANGE_VIDEO_ORDER_LOCK}:{classifyId}`, {
    ttl: 30,
    retryTimes: 0,
    errorMessage: '操作繁忙，请稍后重试',
  })
  async changeVideoOrder(options: {
    classifyId: number;
    currentIndex: number;
    newIndex: number;
  }): Promise<PortResultType<void>> {
    const { classifyId, currentIndex, newIndex } = options;
    if (currentIndex === newIndex) {
      return portResult.success('视频顺序未变化');
    }
    const videoDetail = await this.getVideoDetailByIndex({
      classifyId,
      index: currentIndex,
    });
    if (!videoDetail) {
      return portResult.info('当前视频不存在', HttpStatus.NOT_FOUND);
    }
    const currentOrder = videoDetail.order;
    const targetOrderDetail = await this.getVideoDetailByIndex({
      classifyId,
      index: newIndex,
    });
    let newOrder = currentOrder + 1;
    if (!targetOrderDetail) {
      return portResult.info('目标视频不存在', HttpStatus.NOT_FOUND);
    }
    const targetOrder = targetOrderDetail.order;
    const nextDetail =
      newIndex === 1
        ? null
        : await this.getVideoDetailByIndex({
            classifyId,
            index: newIndex > currentIndex ? newIndex + 1 : newIndex - 1,
          });
    if (nextDetail) {
      const nextOrder = nextDetail.order;
      const startOrder = newIndex > currentIndex ? targetOrder : nextOrder;
      const endOrder = newIndex > currentIndex ? nextOrder : targetOrder;
      newOrder = Math.ceil((startOrder + endOrder) / 2);
      if (newOrder === endOrder) {
        await this.moveOrder({ classifyId, targetOrder: endOrder });
        newOrder = Math.ceil((startOrder + endOrder + ORDER_INTERVAL) / 2);
      }
    } else {
      newOrder =
        newIndex > currentIndex
          ? targetOrder + ORDER_INTERVAL
          : Math.ceil(targetOrder / 2);
      if (newIndex < currentIndex && newOrder === targetOrder) {
        await this.moveOrder({ classifyId, targetOrder });
        newOrder = Math.ceil((targetOrder + ORDER_INTERVAL) / 2);
      }
    }
    console.log({
      newOrder,
      currentIndex,
      newIndex,
      currentId: videoDetail.videoPoolId,
    });
    const result = await this.classifyVideoRepository.update(
      {
        relationId: videoDetail.relationId,
      },
      {
        order: newOrder,
      },
    );
    outputLogger.info({ type: 'changeVideoOrder', result, options });
    return portResult.success('更新视频顺序成功');
  }

  private async moveOrder(options: {
    classifyId: number;
    targetOrder: number;
  }) {
    const { classifyId, targetOrder } = options;
    return await this.classifyVideoRepository.increment(
      {
        classify: { classifyId } as Classify,
        order: MoreThanOrEqual(targetOrder),
      },
      'order',
      ORDER_INTERVAL,
    );
  }

  private async getVideoDetailByIndex(options: {
    classifyId: number;
    index: number;
  }) {
    const { classifyId, index } = options;
    const { list } = await this.getVideosByClassifyId({
      classifyId,
      page: index,
      pageSize: 1,
    });
    return list[0];
  }

  async addMultipleVideosToClassify(options: {
    classifyId: number;
    vids: string[];
    userId: string;
  }): Promise<void> {
    const { classifyId, vids, userId } = options;
    for (const videoId of vids) {
      await this.addVideoToClassify({ classifyId, videoId, userId });
    }
  }

  /**
   * 从指定分类中移除视频
   * @param classifyId 分类ID
   * @param videoId 视频ID（video_pool_id）
   * @param userId 用户ID
   * @returns 删除的关系数量，如果关系不存在则返回 0
   */
  async removeVideoFromClassify(options: {
    classifyId: number;
    videoId: string;
    userId: string;
  }): Promise<number> {
    const { classifyId, videoId, userId } = options;
    const videoPoolId = this.videoService.getVPoolIdFromVid(videoId);

    // 在事务内执行所有数据库操作
    return await this.defaultDataSource.transaction(
      async (manager: EntityManager) => {
        // 1. 判断分类是否存在
        const classifyExists = await manager.exists(Classify, {
          where: { classifyId },
        });

        if (!classifyExists) {
          throw new HttpException('分类不存在', HttpStatus.NOT_FOUND);
        }

        // 2. 验证视频是否存在且属于该用户
        const video = await this.videoService.getVideoPoolByPoolId(videoId);
        if (!video || video.userid !== userId) {
          throw new HttpException('视频不存在', HttpStatus.NOT_FOUND);
        }

        // 3. 查找并删除 ClassifyVideo 关系
        const deleteResult = await manager.delete(ClassifyVideo, {
          classify: { classifyId },
          videoSetting: { video_pool_id: videoPoolId },
        });

        // 清除缓存
        deleteRedisCache('getVideoCountByClassifyId', [classifyId], {
          prefix: 'video_count_by_classify_id',
        });

        return deleteResult.affected || 0;
      },
    );
  }

  /**
   * 从指定分类中批量移除视频
   * @param classifyId 分类ID
   * @param vids 视频ID列表（video_pool_id）
   * @param userId 用户ID
   * @returns 删除的关系总数
   */
  async removeMultipleVideosFromClassify(options: {
    classifyId: number;
    vids: string[];
    userId: string;
  }): Promise<number> {
    const { classifyId, vids, userId } = options;
    let totalRemoved = 0;

    for (const videoId of vids) {
      const removed = await this.removeVideoFromClassify({
        classifyId,
        videoId,
        userId,
      });
      totalRemoved += removed;
    }

    return totalRemoved;
  }

  /**
   * 根据分类ID获取视频列表（分页）
   * @param classifyId 分类ID
   * @param options 分页参数
   */
  async getVideosByClassifyId(options: {
    classifyId: number;
    page?: number;
    pageSize?: number;
    keyword?: string;
    /** 是否返回 intro/describ；列表默认 false，避免超大 HTML 拖垮观看页 */
    includeIntro?: boolean;
  }): Promise<{
    list: (VideoBasicInfoDto & {
      updateTime: Date;
      order: number;
      relationId: number;
    })[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const {
      classifyId,
      page = 1,
      pageSize = 10,
      keyword,
      includeIntro = false,
    } = options;
    const skip = (page - 1) * pageSize;

    // 获取分类及其所属用户
    const classify = await this.classifyRepository.findOne({
      select: { classifyId: true, user: { userId: true } },
      where: { classifyId },
      relations: ['user'],
    });

    if (!classify || !classify.user) {
      throw new HttpException('分类不存在', HttpStatus.NOT_FOUND);
    }

    const userId = classify.user.userId;

    // 查询分类下的视频关系
    const queryBuilder = this.classifyVideoRepository
      .createQueryBuilder('cv')
      .leftJoinAndSelect('cv.videoSetting', 'videoSetting')
      .where('cv.classify.classifyId = :classifyId', { classifyId });

    // 如果有关键词，添加搜索条件
    if (keyword) {
      queryBuilder.andWhere('videoSetting.title LIKE :keyword', {
        keyword: `%${keyword}%`,
      });
    }

    queryBuilder
      .select([
        'cv.relationId',
        'cv.order',
        'cv.updateTime',
        'videoSetting.video_pool_id',
        'videoSetting.title',
        'videoSetting.total_like_count',
        'videoSetting.pdf_material_id',
      ])
      .orderBy('cv.order', 'ASC')
      .skip(skip)
      .take(pageSize);

    const [relations, total] = await queryBuilder.getManyAndCount();

    // leftJoin 时 videoSetting 可能缺失，需过滤避免空引用导致整页失败
    const validRelations = relations.filter(
      (relation) => !!relation.videoSetting?.video_pool_id,
    );

    const videoIds = validRelations.map(
      (relation) => relation.videoSetting.video_pool_id,
    );

    const list = await this.videoService.getVideosBasicInfo(userId, videoIds);
    const pdfMaterialIds = validRelations
      .map((relation) => relation.videoSetting.pdf_material_id)
      .filter((id): id is string => !!id);
    const pdfMaterialMap = await this.materialService.getPdfMaterialMapByIds(
      userId,
      pdfMaterialIds,
    );

    // 创建 videoPoolId 到 relation 的映射
    const relationMap = new Map<string, (typeof validRelations)[0]>();
    validRelations.forEach((relation) => {
      relationMap.set(relation.videoSetting.video_pool_id, relation);
    });

    // 根据 videoPoolId 匹配数据
    const matchedList = list
      .filter((video) => relationMap.has(video.videoPoolId))
      .map((video) => {
        const relation = relationMap.get(video.videoPoolId)!;
        const pdfMaterialId = relation.videoSetting.pdf_material_id;
        const pdfMaterial = pdfMaterialId
          ? pdfMaterialMap.get(pdfMaterialId)
          : undefined;
        const item = {
          ...video,
          updateTime: relation.updateTime,
          order: relation.order,
          relationId: relation.relationId,
          totalLikeCount: relation.videoSetting.total_like_count,
          pdfMaterialId,
          pdfUrl: pdfMaterial?.fileUrl || '',
          pdfTitle: pdfMaterial?.title || pdfMaterial?.originalFilename || '',
        };
        if (!includeIntro) {
          item.intro = '';
          item.describ = '';
        }
        return item;
      });

    return {
      list: matchedList,
      total,
      page,
      pageSize,
    };
  }

  /**
   * 获取指定分类下的视频数量
   * @param classifyId 分类ID
   * @returns 视频数量
   */
  @RedisCache({ prefix: 'video_count_by_classify_id' })
  async getVideoCountByClassifyId(classifyId: number): Promise<number> {
    return await this.classifyVideoRepository.count({
      where: {
        classify: { classifyId },
      },
    });
  }

  async getUserIdByClassifyId(classifyId: number): Promise<string> {
    const classify = await this.classifyRepository.findOne({
      select: { classifyId: true, user: { userId: true } },
      where: { classifyId },
      relations: ['user'],
    });
    return classify?.user?.userId || '';
  }
}
