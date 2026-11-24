import { Injectable, Optional } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { outputLogger } from '../common/initLogger';
import { parseJson } from '../common/utils';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { MaterialService } from '../material/material.service';
import { VideoPoolExtDto } from './dto/video-ext.dto';
import { DeleteVideoQueue } from './entity/delete-video-queue.entity';
import {
  VideoPoolAll,
  VideoPoolEntityFactory,
} from './entity/video_pool.entity';
import { VideoSetting } from './entity/video_setting.entity';
import { PermanentDeleteVideoRow } from './type';
import { TrialService } from '../trial/trial.service';

interface DeleteVideoQueueInsertRow {
  videoPoolId: string;
  seed: number;
  keepsource: string | null;
  level_group_1: string | null;
  level_group_2: string | null;
  level_group_3: string | null;
  swf_link1: string | null;
  swf_link2: string | null;
  swf_link3: string | null;
  mp4_link1: string | null;
  source_file: string | null;
  source_filesize: number;
  userid: string;
  fromLive: number;
  seed_const: number;
  storage_type: string;
  cate_id: number | null;
}

const QUEUE_INSERT_COLUMNS = `
  videoPoolId, seed, keepsource, level_group_1, level_group_2, level_group_3,
  swf_link1, swf_link2, swf_link3, mp4_link1, source_file, source_filesize,
  userid, fromLive, seed_const, storage_type, cate_id
`;

@Injectable()
export class TrashVideoQueueService {
  constructor(
    @InjectDataSource('polyv')
    private readonly polyvDataSource: DataSource,

    @InjectRepository(DeleteVideoQueue, 'polyv')
    private readonly deleteVideoQueueRepository: Repository<DeleteVideoQueue>,

    @InjectRepository(VideoSetting, 'default')
    private readonly videoSettingRepository: Repository<VideoSetting>,

    private readonly cacheManagerService: CacheManagerService,
    private readonly materialService: MaterialService,
    @Optional() private readonly trialService?: TrialService,
  ) {}

  /**
   * 写入本地清理队列并删除 video_pool 分表记录。
   * 关联行与缓存由 handleVideoQueue 继续清。
   */
  async truncateVideoBatch(
    userid: string,
    videos: PermanentDeleteVideoRow[],
  ): Promise<number> {
    if (videos.length === 0) {
      return 0;
    }

    const ids = videos.map((video) => video.video_pool_id);
    const queueRows = videos.map((video) => this.toDeleteVideoQueueRow(video));

    await this.polyvDataSource.transaction(async (manager) => {
      await this.insertDeleteQueue(manager, queueRows);
      const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
      await manager.getRepository(videoPoolRepository.target).delete({
        video_pool_id: In(ids),
      });
    });

    return ids.length;
  }

  /**
   * 异步清理视频关联数据与存储文件（对齐 Java deleteVideoReliatedData）
   */
  handleVideoQueueAsync(userId: string, videoPoolIds: string[]): void {
    if (videoPoolIds.length === 0) {
      return;
    }

    setImmediate(() => {
      this.handleVideoQueue(userId, videoPoolIds).catch((error) => {
        outputLogger.error(
          `handleVideoQueueAsync failed, userId=${userId}, vids=${videoPoolIds.join(',')}`,
          error instanceof Error ? error.message : String(error),
        );
      });
    });
  }

  async handleVideoQueue(
    userId: string,
    videoPoolIds: string[],
  ): Promise<void> {
    const queueItems = await this.deleteVideoQueueRepository.find({
      where: {
        userid: userId,
        videoPoolId: In(videoPoolIds),
      },
    });

    for (const item of queueItems) {
      try {
        await this.cleanVideoRelatedData(item);
      } catch (error) {
        outputLogger.error(
          `cleanVideoRelatedData failed, videoPoolId=${item.videoPoolId}`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }

  private async cleanVideoRelatedData(queue: DeleteVideoQueue): Promise<void> {
    const videoPoolId = queue.videoPoolId;
    const userId = queue.userid || '';

    await this.polyvDataSource.getRepository(VideoPoolAll).delete({
      video_pool_id: videoPoolId,
    });

    await this.videoSettingRepository.delete({
      video_pool_id: videoPoolId,
    });

    if (userId) {
      await this.materialService.deleteMaterialByVideoPoolId(userId, [
        videoPoolId,
      ]);
      // 只在彻底删除时回收；账本失败则保留队列项供幂等重试。
      await this.trialService?.releaseUpload(userId, videoPoolId);
    }

    await this.deleteVideoQueueRepository.delete({ videoPoolId });

    try {
      await this.cacheManagerService.cleanVideoCache(videoPoolId);
    } catch (error) {
      outputLogger.error(
        `cleanVideoCache failed, videoPoolId=${videoPoolId}`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private toDeleteVideoQueueRow(
    video: PermanentDeleteVideoRow,
  ): DeleteVideoQueueInsertRow {
    const ext = parseJson(video.ext) as VideoPoolExtDto | null;
    const seed = ext?.seed ?? 0;
    const seedConst = ext?.seed_const ?? 0;
    const sourceFileSize = Number(ext?.source_filesize) || 0;
    const fromLive = ext?.fromLive ?? 0;

    return {
      videoPoolId: video.video_pool_id,
      seed,
      keepsource: ext?.keepsource ?? null,
      level_group_1: ext?.level_group_1 ?? null,
      level_group_2: ext?.level_group_2 ?? null,
      level_group_3: ext?.level_group_3 ?? null,
      swf_link1: ext?.swf_link1 ?? null,
      swf_link2: ext?.swf_link2 ?? null,
      swf_link3: ext?.swf_link3 ?? null,
      mp4_link1: ext?.mp4_link1 ?? null,
      source_file: ext?.source_file ?? null,
      source_filesize: sourceFileSize,
      userid: video.userid,
      fromLive,
      seed_const: seedConst,
      storage_type: this.resolveStorageType(ext, video.storage_type),
      cate_id: video.cataid ? Number(video.cataid) : null,
    };
  }

  private resolveStorageType(
    ext: VideoPoolExtDto | null,
    poolStorageType?: string,
  ): string {
    if (ext?.storage_type?.trim()) {
      return ext.storage_type.trim();
    }
    return poolStorageType === 'ab' ? 'oss' : 'obs';
  }

  /**
   * 只写 delete_video_queue。delete_video_record 是已移除的 Java 归档表，
   * 本地库没有这张表，写入会让事务失败并回滚 video_pool 删除。
   */
  private async insertDeleteQueue(
    manager: EntityManager,
    rows: DeleteVideoQueueInsertRow[],
  ): Promise<void> {
    if (rows.length === 0) {
      return;
    }

    const valuePlaceholders = rows
      .map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .join(', ');
    const params = rows.flatMap((row) => [
      row.videoPoolId,
      row.seed,
      row.keepsource,
      row.level_group_1,
      row.level_group_2,
      row.level_group_3,
      row.swf_link1,
      row.swf_link2,
      row.swf_link3,
      row.mp4_link1,
      row.source_file,
      row.source_filesize,
      row.userid,
      row.fromLive,
      row.seed_const,
      row.storage_type,
      row.cate_id,
    ]);

    const queueSql = `REPLACE INTO delete_video_queue (${QUEUE_INSERT_COLUMNS}) VALUES ${valuePlaceholders}`;
    await manager.query(queueSql, params);
  }
}
