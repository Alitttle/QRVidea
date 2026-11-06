import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { VIEWER_VIDEO_LIKE_QUEUE } from '../common/redisStaticVal';
import { parseJson } from '../common/utils';
import { v4 as uuidv4 } from 'uuid';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { workerLogger } from '../common/initLogger';

const BATCH_SIZE = 500;

interface LikeQueueItem {
  viewerId: string;
  videoPoolId: string;
  count?: number;
}

@Injectable()
export class ViewerVideoLikeQueueProcessor {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    @InjectDataSource('default') private dataSource: DataSource,
  ) {}

  /**
   * 消费点赞队列：按 (观众id, 视频id) 聚合后批量落库，每 5 分钟由 worker 定时调用
   */
  async processLikeQueue(): Promise<void> {
    let count = 0;
    do {
      const rawList = await this.redis.lrange(
        VIEWER_VIDEO_LIKE_QUEUE,
        0,
        BATCH_SIZE - 1,
      );
      count = rawList.length;
      if (count === 0) {
        return;
      }

      await this.redis.ltrim(VIEWER_VIDEO_LIKE_QUEUE, rawList.length, -1);

      const pairs: LikeQueueItem[] = [];
      for (const raw of rawList) {
        const item = parseJson(raw) as LikeQueueItem | null;
        if (item?.viewerId && item?.videoPoolId) {
          pairs.push(item);
        }
      }

      if (pairs.length === 0) {
        return;
      }

      const viewerVideoCount = new Map<string, number>();
      const videoTotalDelta = new Map<string, number>();
      const SEP = '\x01';

      for (const { viewerId, videoPoolId, count } of pairs) {
        const delta =
          Number.isFinite(count) && (count as number) > 0
            ? Math.floor(count as number)
            : 1;
        const key = `${viewerId}${SEP}${videoPoolId}`;
        viewerVideoCount.set(key, (viewerVideoCount.get(key) ?? 0) + delta);
        videoTotalDelta.set(
          videoPoolId,
          (videoTotalDelta.get(videoPoolId) ?? 0) + delta,
        );
      }

      const viewerVideoEntries = Array.from(viewerVideoCount.entries()).map(
        ([key, count]) => {
          const [viewerId, videoPoolId] = key.split(SEP);
          return { viewerId, videoPoolId, count };
        },
      );

      const uniqueVideoIds = Array.from(videoTotalDelta.keys());
      const existingVideos = await this.dataSource
        .getRepository(VideoSetting)
        .find({
          where: { video_pool_id: In(uniqueVideoIds) },
          select: ['video_pool_id'],
        });
      const existingVideoIdSet = new Set(
        existingVideos.map((v) => v.video_pool_id),
      );

      const viewerVideoEntriesFiltered = viewerVideoEntries.filter((e) =>
        existingVideoIdSet.has(e.videoPoolId),
      );

      if (viewerVideoEntriesFiltered.length === 0) {
        workerLogger.info({
          type: 'cron',
          msg: 'processLikeQueue',
          consumed: pairs.length,
          skipped: 'all video_pool_id not in video_setting',
        });
        return;
      }

      await this.dataSource.transaction(async (manager) => {
        const valuesPlaceholders: string[] = [];
        const params: (string | number)[] = [];
        viewerVideoEntriesFiltered.forEach(
          ({ viewerId, videoPoolId, count }) => {
            valuesPlaceholders.push(
              '(?, ?, ?, ?, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6))',
            );
            params.push(uuidv4(), viewerId, videoPoolId, count);
          },
        );

        // 使用 VALUES(like_count) 兼容 MySQL 5.7（AS new 语法需 MySQL 8.0.19+）
        const sql = `INSERT INTO viewer_video_like (id, viewer_id, video_pool_id, like_count, created_at, updated_at)
VALUES ${valuesPlaceholders.join(', ')}
ON DUPLICATE KEY UPDATE like_count = viewer_video_like.like_count + VALUES(like_count), updated_at = CURRENT_TIMESTAMP(6)`;
        await manager.query(sql, params);

        for (const videoPoolId of uniqueVideoIds) {
          if (!existingVideoIdSet.has(videoPoolId)) {
            continue;
          }
          const delta = videoTotalDelta.get(videoPoolId)!;
          await manager.increment(
            VideoSetting,
            { video_pool_id: videoPoolId },
            'total_like_count',
            delta,
          );
        }
      });

      workerLogger.info({
        type: 'cron',
        msg: 'processLikeQueue',
        consumed: pairs.length,
        viewerVideoRows: viewerVideoEntriesFiltered.length,
        videoIds: existingVideoIdSet.size,
      });
    } while (count > 0);
  }
}
