import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ViewerVideoLike } from './entity/viewer-video-like.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';
import {
  VIDEO_LIKE_COUNT_PREFIX,
  VIEWER_VIDEO_LIKE_QUEUE,
} from '../common/redisStaticVal';
import Redis from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';

export interface LikeVideoResult {
  videoPoolId: string;
  totalLikeCount: number;
}

export interface LikedVideoItem {
  video_pool_id: string;
  title?: string;
  like_count: number;
  updated_at: Date;
}

export interface GetLikedVideosResult {
  list: LikedVideoItem[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class ViewerVideoLikeService {
  constructor(
    @InjectRepository(ViewerVideoLike, 'default')
    private viewerVideoLikeRepository: Repository<ViewerVideoLike>,
    @InjectRepository(VideoSetting, 'default')
    private videoSettingRepository: Repository<VideoSetting>,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  /**
   * 观众点赞视频：写入队列，由定时任务每 5 分钟按 (观众id, 视频id) 批量落库
   * 立即返回使用 Redis 缓存的点赞数（近似值，落库后与 DB 一致）
   * 不校验视频是否存在，追求性能，无效 video_pool_id 由消费端落库时处理
   */
  async like(
    viewerId: string,
    videoPoolId: string,
    count: number = 1,
  ): Promise<LikeVideoResult> {
    const safeCount =
      Number.isFinite(count) && count > 0 ? Math.floor(count) : 1;

    await this.getTotalLikeCount(videoPoolId);
    const redisResult = await this.redis
      .pipeline()
      .incrby(VIDEO_LIKE_COUNT_PREFIX + videoPoolId, safeCount)
      .rpush(
        VIEWER_VIDEO_LIKE_QUEUE,
        JSON.stringify({ viewerId, videoPoolId, count: safeCount }),
      )
      .exec();

    const [[, total]] = redisResult || [[]];

    return {
      videoPoolId,
      totalLikeCount: parseInt(String(total), 10) || 0,
    };
  }

  async getTotalLikeCount(videoPoolId: string): Promise<number> {
    const cacheKey = VIDEO_LIKE_COUNT_PREFIX + videoPoolId;
    const cached = parseInt(String(await this.redis.get(cacheKey)), 10);
    if (!isNaN(cached)) {
      return cached;
    }
    const videoSetting = await this.videoSettingRepository.findOne({
      where: { video_pool_id: videoPoolId },
      select: ['video_pool_id', 'total_like_count'],
    });
    const count = videoSetting?.total_like_count ?? 0;
    await this.redis.setex(cacheKey, 60 * 60 * 24, count);
    return count;
  }

  /**
   * 查询观众点赞过的视频列表（分页）
   */
  async getLikedVideos(
    viewerId: string,
    page: number = 1,
    pageSize: number = 10,
  ): Promise<GetLikedVideosResult> {
    const [list, total] = await this.viewerVideoLikeRepository.findAndCount({
      where: { viewer_id: viewerId },
      relations: ['videoSetting'],
      order: { updated_at: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    const items: LikedVideoItem[] = list.map((item) => ({
      video_pool_id: item.video_pool_id,
      title: item.videoSetting?.title,
      like_count: item.like_count,
      updated_at: item.updated_at,
    }));

    return {
      list: items,
      total,
      page,
      pageSize,
    };
  }
}
