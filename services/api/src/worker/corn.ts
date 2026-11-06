import { InjectRedis } from '@nestjs-modules/ioredis';
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Interval } from '@nestjs/schedule';
import Redis from 'ioredis';
import { UPLOADING_VIDEO_LIST } from '../common/redisStaticVal';
import { parseJson } from '../common/utils';
import { InjectRepository } from '@nestjs/typeorm';
import { UploadVideoQueue } from '../video/entity/video_pool.entity';
import { Repository, LessThanOrEqual, Not, IsNull } from 'typeorm';
import { UploadVideoQueueStatus } from '../common/type';
import { workerLogger } from '../common/initLogger';
import { VideoColumnService } from '../video-column/video-column.service';
import { VIDEO_VIEW_COUNT_CRON_INTERVAL } from '../video-column/video-column.service';
import { MaterialService } from '../material/material.service';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { CosService } from '../cos/cos.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { ViewerVideoLikeQueueProcessor } from '../viewer/viewer-video-like-queue.processor';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { WangsuTrafficService } from '../wangsu/wangsu-traffic.service';
import config from '../config';
import { VideoService } from '../video/video.service';
import { PlatformAuditService } from '../super-manager/platform/services/platform-audit.service';
import { WatchVisitService } from '../overview/watch-visit.service';
import { CustomDomainService } from '../custom-domain/custom-domain.service';
import { NotificationService } from '../notification/notification.service';

const VIEWER_VIDEO_LIKE_CRON_INTERVAL_MINUTES = 5;

@Injectable()
export class TasksService {
  constructor(
    @InjectRedis() private readonly redis: Redis,

    @InjectRepository(UploadVideoQueue, 'polyv')
    private uploadVideoQueueRepository: Repository<UploadVideoQueue>,
    @InjectRepository(CustomPage, 'default')
    private customPageRepository: Repository<CustomPage>,
    private videoColumnService: VideoColumnService,
    private materialService: MaterialService,
    private cosService: CosService,
    private materialCdnService: MaterialCdnService,
    private watchCdnPurgeService: WatchCdnPurgeService,
    private viewerVideoLikeQueueProcessor: ViewerVideoLikeQueueProcessor,
    private userResourceAvailableService: UserResourceAvailableService,
    private readonly wangsuTrafficService: WangsuTrafficService,
    private videoService: VideoService,
    private platformAuditService: PlatformAuditService,
    private watchVisitService: WatchVisitService,
    private customDomainService: CustomDomainService,
    private notificationService: NotificationService,
  ) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async uploadingVideo() {
    const list = await this.redis.zrangebyscore(
      UPLOADING_VIDEO_LIST,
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
            videoPoolId: string;
          } | null;
          if (data) {
            const { userId, videoPoolId } = data;
            const detail = await this.uploadVideoQueueRepository.findOne({
              select: {
                videoPoolId: true,
                status: true,
              },
              where: {
                videoPoolId,
                userid: userId,
              },
            });
            if (
              detail &&
              detail.status === UploadVideoQueueStatus.PRE_UPLOADING
            ) {
              await this.uploadVideoQueueRepository.update(
                { videoPoolId },
                { status: UploadVideoQueueStatus.ERROR },
              );
            }
          }
          await this.redis.zrem(UPLOADING_VIDEO_LIST, item);
        }),
      );
    } catch (error: unknown) {
      workerLogger.error({ type: 'cron', msg: 'uploadingVideo', error });
    }
  }

  @Cron(`*/${VIDEO_VIEW_COUNT_CRON_INTERVAL} * * * *`)
  async processVideoViewCountPending() {
    try {
      await this.videoColumnService.processVideoViewCountPending();
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'processVideoViewCountPending',
        error,
      });
    }
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async checkUploadingMaterialHeartbeat() {
    await this.materialService.checkUploadingHeartbeat();
  }

  /** PDF 线性化队列：前端直传成功后异步执行 qpdf，并覆盖 OSS + 刷新 CDN */
  // @Cron(CronExpression.EVERY_10_SECONDS)
  // async processPdfLinearizeQueue() {
  //   try {
  //     await this.materialService.processPdfLinearizeQueue();
  //   } catch (error: unknown) {
  //     workerLogger.error({
  //       type: 'cron',
  //       msg: 'processPdfLinearizeQueue',
  //       error,
  //     });
  //   }
  // }

  /** 素材库 CDN 刷新队列：每秒消费，最多 2000 URL，20 批每批 100（火山云 QPS 限制） */
  @Interval(1000)
  async flushMaterialCdnRefreshQueue() {
    try {
      await this.materialCdnService.flush();
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'flushMaterialCdnRefreshQueue',
        error,
      });
    }
  }

  /** EO 观看页缓存清除队列：每秒消费，每请求 10 个 Targets、最多 20 次请求 */
  @Interval(1000)
  async flushEoWatchPurgeQueue() {
    try {
      await this.watchCdnPurgeService.flushEoPurgeQueue();
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'flushEoWatchPurgeQueue',
        error,
      });
    }
  }

  /** 清理已过期的自定义页面预览页 OSS 文件（保存草稿约一天后删除） */
  @Cron(CronExpression.EVERY_HOUR)
  async cleanupExpiredCustomPagePreviewUrls() {
    try {
      const now = new Date();
      const rows = await this.customPageRepository.find({
        where: {
          previewUrl: Not(IsNull()),
          previewUrlDeleteAt: LessThanOrEqual(now),
        },
        select: { id: true, previewUrl: true },
      });
      for (const row of rows) {
        if (row.previewUrl) {
          await this.cosService.deleteMaterialPreviewObject(row.previewUrl);
        }
        await this.customPageRepository.update(
          { id: row.id },
          {
            previewUrl: null as unknown as string,
            previewUrlDeleteAt: null as unknown as Date,
          },
        );
      }
      if (rows.length > 0) {
        workerLogger.info(
          `cleanupExpiredCustomPagePreviewUrls: deleted ${rows.length} preview file(s)`,
        );
      }
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'cleanupExpiredCustomPagePreviewUrls',
        error,
      });
    }
  }

  /** 每 5 分钟消费观众点赞队列，按 (观众id, 视频id) 批量落库 */
  @Cron(`*/${VIEWER_VIDEO_LIKE_CRON_INTERVAL_MINUTES} * * * *`)
  async processViewerVideoLikeQueue() {
    try {
      await this.viewerVideoLikeQueueProcessor.processLikeQueue();
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'processViewerVideoLikeQueue',
        error,
      });
    }
  }

  /** 每 20 分钟从网宿拉取点播访问日志并累加流量（需 WANGSU_ACCESS_KEY / WANGSU_SECRET_KEY） */
  @Cron('0 */20 * * * *', { timeZone: 'Asia/Shanghai' })
  async syncWangsuVodTraffic() {
    // 私有化且未启用 CDN：跳过网宿流量同步，保持云端行为不变
    if (config.deployMode === 'private' && !config.cdnEnabled) {
      return;
    }
    try {
      workerLogger.info('Start Wangsu VOD traffic sync');
      const mp4 =
        await this.wangsuTrafficService.syncTrafficFromAccessLogs('mp4');
      const m3u8 =
        await this.wangsuTrafficService.syncTrafficFromAccessLogs('m3u8');
      workerLogger.info({
        type: 'cron',
        msg: 'syncWangsuVodTraffic',
        mp4UserCount: mp4.userCount,
        m3u8UserCount: m3u8.userCount,
      });
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'syncWangsuVodTraffic',
        error,
      });
    }
  }

  /** 每天凌晨 0 点（中国时区）：遍历用户检查流量，流量为 0 的用户刷新素材 CDN 目录缓存 */
  @Cron('0 0 * * *', { timeZone: 'Asia/Shanghai' })
  async refreshZeroTrafficUserCdn() {
    if (config.deployMode === 'private' && !config.cdnEnabled) {
      return;
    }
    try {
      workerLogger.info('Start checking zero traffic users for CDN refresh');
      const zeroTrafficUserIds =
        await this.userResourceAvailableService.delZeroTrafficUserCdnCache();
      workerLogger.info(
        `Found ${zeroTrafficUserIds.length} zero traffic user(s)`,
      );

      if (zeroTrafficUserIds.length > 0) {
        await this.materialCdnService.refreshUserDirectories(
          zeroTrafficUserIds,
        );
        workerLogger.info(
          `CDN directory refresh completed for ${zeroTrafficUserIds.length} user(s)`,
        );
      }
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'refreshZeroTrafficUserCdn',
        error,
      });
    }
  }

  /** 每天凌晨 0 点（中国时区）同步审计告警快照 */
  @Cron('0 0 * * *', { timeZone: 'Asia/Shanghai' })
  async syncPlatformAuditAlerts() {
    try {
      await this.platformAuditService.syncDailyAlerts();
      workerLogger.info('syncPlatformAuditAlerts completed');
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'syncPlatformAuditAlerts',
        error,
      });
    }
  }

  /** 每晚 23:00（中国时区）检查是否月末；若次日为 1 号则预建下月 watch_visit_event 分表 */
  @Cron('0 23 * * *', { timeZone: 'Asia/Shanghai' })
  async ensureNextMonthWatchVisitTable() {
    try {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (tomorrow.getDate() !== 1) {
        return;
      }
      const tableName =
        await this.watchVisitService.ensureNextMonthVisitTable(now);
      workerLogger.info({
        type: 'cron',
        msg: 'ensureNextMonthWatchVisitTable',
        tableName,
      });
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'ensureNextMonthWatchVisitTable',
        error,
      });
    }
  }

  /** 每 5 分钟同步自定义域名 EO 状态 */
  @Cron('*/5 * * * *')
  async syncCustomDomainStatuses() {
    try {
      await this.customDomainService.cronSyncPendingDomains();
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'syncCustomDomainStatuses',
        error,
      });
    }
  }

  /**
   * 每天凌晨 03:00（中国时区，系统低峰）**扫描 + 发送一次完成**（D20 单阶段，取代 D15 的
   * 03:30 扫描 / 09:00 发送两个 cron）：套餐到期（30/15/7 天）、流量预警（80%/95%）与空间预警（80%/95%）。
   *
   * 流程：分页取集合（cuplayer `user` 表 `status='NORMAL'` 且 `openId` 非空，D19）
   *      → 每批 ≤100 批量调 PCS `item-state-detail`（SPACE / TRAFFIC 各一轮，缺失回退 legacy）
   *      → 精判（+1 天整天差口径、总口径流量、pendingPackage 只挡到期）
   *      → 批内按 `expire_7 > expire_15 > expire_30 > flow_95 > space_95 > flow_80 > space_80` 排序后**命中即发**
   *      → 写 `notification_log` 终态（sent / failed_no_quota(43101，不重试) / failed_other / skipped_*）。
   *
   * 凌晨送达不影响休息：微信服务通知默认不响铃，早上起床看也一样（Operator 定案）。
   * 幂等靠 `notification_log` 的唯一键 `(userid, type, trigger_date)`；
   * 模板未配置（Apollo `notification.applet.templateId` 为空）时只扫描判定并记录，不调微信、不报错刷屏。
   * 只能跑在 worker（3011）：主服务（3010）与 worker 是两个独立部署。
   */
  @Cron('0 3 * * *', { timeZone: 'Asia/Shanghai' })
  async scanAndSendUsageAndExpireNotifications() {
    try {
      const summary =
        await this.notificationService.scanAndSendDailyNotifications();
      workerLogger.info({
        type: 'cron',
        msg: 'scanAndSendUsageAndExpireNotifications',
        ...summary,
      });
    } catch (error: unknown) {
      workerLogger.error({
        type: 'cron',
        msg: 'scanAndSendUsageAndExpireNotifications',
        error,
      });
    }
  }

  /** 每 5 秒消费一批 watch visit 队列 */
  @Cron('*/5 * * * * *', { timeZone: 'Asia/Shanghai' })
  async consumeWatchVisitQueueOnInterval() {
    try {
      const result = await this.watchVisitService.consumeQueuedVisitsWithLock();
      if (result.skippedByLock) {
        workerLogger.info({
          type: 'cron',
          msg: 'consumeWatchVisitQueueSkippedByLock',
          triggerType: 'interval',
        });
        return;
      }
      if (result.consumed > 0) {
        workerLogger.info({
          type: 'cron',
          msg: 'consumeWatchVisitQueue',
          triggerType: 'interval',
          consumed: result.consumed,
        });
      }
    } catch (error: unknown) {
      workerLogger.info({
        type: 'cron',
        msg: 'consumeWatchVisitQueue',
        triggerType: 'interval',
        error,
      });
    }
  }
}
