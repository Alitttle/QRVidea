import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import config from '../config';
import {
  VideoPoolAll,
  VideoPoolEntityFactory,
  Video_Pool,
} from '../video/entity/video_pool.entity';
import { VideoPoolStatus } from '../common/type';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { RustfsProvider } from '../storage/rustfs.provider';
import { ScfJob } from '../encoder/scf.protocol';
import {
  moderationConfig,
  moderationDecision,
  ModerationResult,
  TencentVideoModerationClient,
} from './tencent-video-moderation.client';

type Job = {
  job_id: string;
  video_pool_id: string;
  userid: string;
  biz_type: string;
  state: string;
  source_url: string;
  provider_task_id: string | null;
  created_at: number;
  deadline: number;
  lease_token: string;
  lease_until: number;
};
const TIMEOUT_MS = 10 * 60 * 1000;

@Injectable()
export class VideoModerationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VideoModerationService.name);
  private timer?: NodeJS.Timeout;
  private polling = false;

  constructor(
    @InjectDataSource('polyv') private readonly db: DataSource,
    private readonly client: TencentVideoModerationClient,
    private readonly storage: StorageProviderFactory,
    private readonly cache: CacheManagerService,
  ) {}

  onModuleInit(): void {
    if (process.env.QRVIDEA_MODERATION_ENABLED !== 'true') return;
    try {
      if (config.deployMode !== 'private') throw Error();
      moderationConfig();
    } catch {
      this.logger.warn(
        'Content detection unavailable; videos require manual review',
      );
      return;
    }
    this.timer = setInterval(() => {
      void this.tick().catch(() =>
        this.logger.error(
          'Content detection queue unavailable; manual review remains required',
        ),
      );
    }, 30000);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async latest(owner: string, videoId: string) {
    if (process.env.QRVIDEA_MODERATION_ENABLED !== 'true')
      return { state: 'disabled' };
    try {
      const [job] = await this.db.query(
        `SELECT state, reason, provider_task_id AS taskId, updated_at AS updatedAt
        FROM video_content_moderation WHERE userid = ? AND video_pool_id = ? ORDER BY created_at DESC LIMIT 1`,
        [owner, videoId],
      );
      return job || { state: 'not_submitted' };
    } catch {
      return { state: 'unavailable' };
    }
  }

  async enqueue(
    job: Pick<ScfJob, 'jobId' | 'owner' | 'videoId'>,
  ): Promise<void> {
    if (process.env.QRVIDEA_MODERATION_ENABLED !== 'true') return;
    try {
      const options = moderationConfig();
      if (!options || config.deployMode !== 'private') return;
      const video = await VideoPoolEntityFactory.getRepository(
        job.owner,
      ).findOne({
        where: { video_pool_id: job.videoId, userid: job.owner },
      });
      const ext = JSON.parse(video?.ext || '{}');
      if (
        Number(video?.status) !== VideoPoolStatus.WAITING_REVIEW ||
        ext.scf_job_id !== job.jobId ||
        typeof ext.default_videolink !== 'string' ||
        !ext.default_videolink
      )
        return;
      const now = Date.now();
      await this.db.query(
        `INSERT IGNORE INTO video_content_moderation
        (job_id, video_pool_id, userid, biz_type, state, source_url, created_at, deadline, updated_at)
        VALUES (?, ?, ?, ?, 'queued', ?, ?, ?, ?)`,
        [
          job.jobId,
          job.videoId,
          job.owner,
          options.bizType,
          ext.default_videolink,
          now,
          now + TIMEOUT_MS,
          now,
        ],
      );
    } catch {
      // Detection failures must not fail a completed transcode or make it publicly playable.
      this.logger.error(
        'Content detection not queued; video retained for manual review',
      );
    }
  }

  async tick(): Promise<void> {
    if (this.polling || process.env.QRVIDEA_MODERATION_ENABLED !== 'true')
      return;
    this.polling = true;
    try {
      const jobs = (await this.db.query(
        `SELECT * FROM video_content_moderation
        WHERE state IN ('queued', 'submitting', 'checking', 'publishing') AND lease_until < ?
        ORDER BY updated_at ASC LIMIT 5`,
        [Date.now()],
      )) as Job[];
      for (const job of jobs) {
        const token = randomUUID(),
          now = Date.now();
        const claimed = await this.db.query(
          `UPDATE video_content_moderation
          SET lease_until = ?, lease_token = ? WHERE job_id = ? AND lease_until < ?
          AND state IN ('queued', 'submitting', 'checking', 'publishing')`,
          [now + 90000, token, job.job_id, now],
        );
        if (claimed.affectedRows !== 1) continue;
        job.lease_token = token;
        try {
          await this.process(job);
        } catch {
          // An uncertain create result is never automatically resubmitted (avoids duplicate provider billing).
          if (job.state !== 'publishing') {
            await this.finish(job, 'manual', 'detection_failed');
            this.logger.warn(
              'Content detection failed; video retained for manual review',
            );
          } else {
            this.logger.warn(
              'Automatic approval cache refresh will be retried',
            );
          }
        } finally {
          await this.db.query(
            `UPDATE video_content_moderation SET lease_until = 0, lease_token = NULL
            WHERE job_id = ? AND lease_token = ?`,
            [job.job_id, token],
          );
        }
      }
    } finally {
      this.polling = false;
    }
  }

  private async finish(
    job: Job,
    state: string,
    reason: string,
    evidence?: string,
  ): Promise<void> {
    await this.db.query(
      `UPDATE video_content_moderation SET state = ?, reason = ?, evidence = COALESCE(?, evidence), updated_at = ?
      WHERE job_id = ? AND lease_token = ? AND (state NOT IN ('publishing', 'published') OR ? = 'published')`,
      [
        state,
        reason,
        evidence || null,
        Date.now(),
        job.job_id,
        job.lease_token,
        state,
      ],
    );
  }

  private async process(job: Job): Promise<void> {
    if (job.state === 'publishing') {
      // Cache invalidation is retried after a crash without publishing or writing the audit log again.
      await this.cache.cleanVideoCache(job.video_pool_id);
      await this.finish(job, 'published', 'pass');
      return;
    }
    if (Number(job.deadline) <= Date.now())
      return this.finish(job, 'manual', 'detection_timeout');
    const options = moderationConfig();
    if (!options || options.bizType !== job.biz_type)
      return this.finish(job, 'manual', 'configuration_changed');
    const repo = VideoPoolEntityFactory.getRepository(job.userid);
    const video = await repo.findOne({
      where: { video_pool_id: job.video_pool_id, userid: job.userid },
    });
    if (!this.matchesVideo(video, job))
      return this.finish(job, 'superseded', 'video_changed_or_reviewed');

    if (job.state === 'submitting')
      return this.finish(job, 'manual', 'submission_interrupted');
    if (job.state === 'queued') {
      const provider = this.storage.getProvider();
      if (!(provider instanceof RustfsProvider))
        throw Error('MODERATION_STORAGE_UNSUPPORTED');
      const ref = provider.parseObjectRef(job.source_url);
      if (
        !ref ||
        ref.bucket !== 'mp4' ||
        !ref.key.startsWith(`${job.userid}/${job.video_pool_id}/`)
      )
        throw Error('MODERATION_SOURCE_INVALID');
      const url = await provider.presignGet({
        ...ref,
        publicEndpoint: true,
        expiresIn: 900,
      });
      const submitted = await this.db.query(
        `UPDATE video_content_moderation SET state = 'submitting', updated_at = ?
        WHERE job_id = ? AND state = 'queued' AND lease_token = ? AND lease_until > ?`,
        [Date.now(), job.job_id, job.lease_token, Date.now()],
      );
      if (submitted.affectedRows !== 1) return;
      const taskId = await this.client.create(job.job_id, url, job.biz_type);
      await this.db.query(
        `UPDATE video_content_moderation SET state = 'checking', provider_task_id = ?, updated_at = ?
        WHERE job_id = ? AND state = 'submitting' AND lease_token = ?`,
        [taskId, Date.now(), job.job_id, job.lease_token],
      );
      return;
    }
    if (!job.provider_task_id)
      return this.finish(job, 'manual', 'missing_provider_task');
    const result = await this.client.describe(job.provider_task_id);
    if (
      result.TaskId !== job.provider_task_id ||
      result.DataId !== job.job_id ||
      result.BizType !== job.biz_type
    ) {
      return this.finish(job, 'manual', 'provider_result_mismatch');
    }
    const decision = moderationDecision(result);
    if (decision === 'pending') {
      await this.finish(job, 'checking', 'detecting');
    } else if (decision === 'manual') {
      await this.finish(
        job,
        'manual',
        result.Suggestion === 'Block'
          ? 'provider_block'
          : 'needs_manual_review',
        this.evidence(result),
      );
    } else {
      await this.publish(job, result);
    }
  }

  private matchesVideo(video: Video_Pool | null, job: Job): boolean {
    if (!video || Number(video.status) !== VideoPoolStatus.WAITING_REVIEW)
      return false;
    try {
      const ext = JSON.parse(video.ext || '{}');
      return (
        ext.scf_job_id === job.job_id &&
        ext.default_videolink === job.source_url
      );
    } catch {
      return false;
    }
  }

  private evidence(result: ModerationResult): string {
    // Exclude media URLs, transcripts and provider transport data from stored/logged evidence.
    return JSON.stringify({
      taskId: result.TaskId,
      dataId: result.DataId,
      bizType: result.BizType,
      status: result.Status,
      suggestion: result.Suggestion,
      requestId: result.RequestId,
      labels: result.Labels?.slice(0, 30).map((label) => ({
        label: String(label.Label || '').slice(0, 60),
        suggestion: label.Suggestion,
        score: label.Score,
      })),
    });
  }

  private async publish(job: Job, result: ModerationResult): Promise<void> {
    if (
      moderationDecision(result) !== 'pass' ||
      process.env.QRVIDEA_MODERATION_ENABLED !== 'true'
    )
      return;
    const entity = VideoPoolEntityFactory.getEntity(job.userid);
    if (!entity) return this.finish(job, 'manual', 'invalid_video_owner');
    const applied = await this.db.transaction(async (manager) => {
      const [current] = (await manager.query(
        `SELECT * FROM video_content_moderation WHERE job_id = ? FOR UPDATE`,
        [job.job_id],
      )) as Job[];
      if (
        !current ||
        current.state !== 'checking' ||
        current.lease_token !== job.lease_token ||
        Number(current.lease_until) <= Date.now() ||
        Number(current.deadline) <= Date.now()
      )
        return false;
      const repository = manager.getRepository(entity);
      const video = await repository.findOne({
        where: { video_pool_id: job.video_pool_id, userid: job.userid },
        lock: { mode: 'pessimistic_write' },
      });
      if (!this.matchesVideo(video, job)) {
        await manager.query(
          `UPDATE video_content_moderation SET state = 'superseded', reason = 'video_changed_or_reviewed', updated_at = ? WHERE job_id = ?`,
          [Date.now(), job.job_id],
        );
        return false;
      }
      const metadata = JSON.parse(video!.field2 || '{}');
      if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))
        throw Error('INVALID_REVIEW_METADATA');
      const now = Date.now();
      metadata.review = {
        action: 'approve',
        reason: '内容检测通过',
        reviewedAt: now,
      };
      const field2 = JSON.stringify(metadata);
      if (field2.length > 200) throw Error('REVIEW_METADATA_TOO_LARGE');
      const update = {
        status: VideoPoolStatus.AUTO_PUBLISHED,
        field2,
        lmodify: String(now),
      };
      const changed = await repository.update(
        {
          video_pool_id: job.video_pool_id,
          userid: job.userid,
          status: VideoPoolStatus.WAITING_REVIEW,
        },
        update,
      );
      if (changed.affected !== 1) throw Error('CONCURRENT_REVIEW');
      await manager
        .getRepository(VideoPoolAll)
        .update(
          { video_pool_id: job.video_pool_id, userid: job.userid },
          update,
        );
      await manager.query(
        `INSERT INTO video_review_log (video_pool_id, userid, action, status_before, status_after, reason,
        reviewer_type, reviewer_id, reviewer_name) VALUES (?, ?, 'approve', ?, ?, ?, 'system', 'tencent-vm', '内容自动检测')`,
        [
          job.video_pool_id,
          job.userid,
          VideoPoolStatus.WAITING_REVIEW,
          VideoPoolStatus.AUTO_PUBLISHED,
          `腾讯云内容检测通过；任务 ${job.provider_task_id}`,
        ],
      );
      await manager.query(
        `UPDATE video_content_moderation SET state = 'publishing', reason = 'pass', evidence = ?, updated_at = ? WHERE job_id = ?`,
        [this.evidence(result), now, job.job_id],
      );
      return true;
    });
    if (applied) {
      // A cache failure leaves a durable publishing state for the next timer tick.
      job.state = 'publishing';
      try {
        await this.cache.cleanVideoCache(job.video_pool_id);
        await this.finish(job, 'published', 'pass');
      } catch {
        this.logger.warn('Automatic approval saved; cache refresh pending');
      }
    }
  }
}
