import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { User } from '../../user/entity/user.entity';
import { VideoService } from '../../video/video.service';
import { VideoPoolStatus } from '../../common/type';
import { SuperAdminTokenPayload } from '../auth/dto/auth.dto';
import { ViewUrlService } from '../../video/view-url.service';
import config from '../../config';
import { vidFromVideoPoolId } from '../../common/tools';
import { MediaAccessService } from '../../media/media-access.service';
import { VideoModerationService } from '../../moderation/video-moderation.service';
import {
  SuperVideoReviewActionDto,
  SuperVideoAuditLogQueryDto,
  SuperVideoReviewFilter,
  SuperVideoReviewQueryDto,
} from './dto/super-video-review.dto';

type ReviewStatusCountMap = Record<SuperVideoReviewFilter, number>;

type ShardVideoRow = {
  video_pool_id: string;
  userid: string;
  title?: string;
  ext?: string;
  ptime?: string | number;
  lmodify?: string | number;
  status?: number;
  field1?: string;
  field2?: string;
  size?: string | number;
  shard: string;
};

const REVIEW_STATUSES = [
  VideoPoolStatus.WAITING_REVIEW,
  VideoPoolStatus.REVIEW_FAIL,
  VideoPoolStatus.RE_REVIEW,
  VideoPoolStatus.FORBIDDEN,
  VideoPoolStatus.PUBLISHED,
  VideoPoolStatus.AUTO_PUBLISHED,
];

const FILTER_STATUSES: Record<
  Exclude<SuperVideoReviewFilter, 'all'>,
  VideoPoolStatus[]
> = {
  pending: [VideoPoolStatus.WAITING_REVIEW],
  reviewing: [VideoPoolStatus.RE_REVIEW],
  approved: [
    VideoPoolStatus.PUBLISHED,
    VideoPoolStatus.AUTO_PUBLISHED,
  ],
  rejected: [VideoPoolStatus.REVIEW_FAIL],
  forbidden: [VideoPoolStatus.FORBIDDEN],
};

@Injectable()
export class SuperVideoReviewService {
  constructor(
    @InjectDataSource('polyv') private readonly polyvDataSource: DataSource,
    @InjectDataSource('default')
    private readonly cuplayerDataSource: DataSource,
    private readonly videoService: VideoService,
    private readonly viewUrlService: ViewUrlService,
    private readonly mediaAccess: MediaAccessService,
    private readonly moderation: VideoModerationService,
  ) {}

  async list(query: SuperVideoReviewQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const status = query.status || 'pending';
    const tables = await this.getVideoShardTables();
    const union = this.buildUnionSql(tables);
    const { where, params } = this.buildFilters(status, query);

    const [countRow, statusRows, rows] = await Promise.all([
      this.polyvDataSource.query(
        `SELECT COUNT(1) AS total FROM (${union}) review_video WHERE ${where}`,
        params,
      ) as Promise<Array<{ total: string | number }>>,
      this.polyvDataSource.query(
        `SELECT status, COUNT(1) AS count
           FROM (${union}) review_video
          WHERE status IN (${REVIEW_STATUSES.join(',')})
            AND status NOT IN (${VideoPoolStatus.USER_DELETED}, ${VideoPoolStatus.ADMIN_DELETED})
          GROUP BY status`,
      ) as Promise<Array<{ status: string | number; count: string | number }>>,
      this.polyvDataSource.query(
        `SELECT video_pool_id, userid, title, ext, ptime, lmodify, status,
                field1, field2, size
           FROM (${union}) review_video
          WHERE ${where}
          ORDER BY ptime DESC
          LIMIT ? OFFSET ?`,
        [...params, pageSize, (page - 1) * pageSize],
      ) as Promise<ShardVideoRow[]>,
    ]);

    const accountMap = await this.loadAccountMap(
      rows.map((row) => row.userid).filter(Boolean),
    );
    const list = rows.map((row) => this.mapVideo(row, accountMap));
    return {
      page,
      pageSize,
      total: Number(countRow[0]?.total || 0),
      counts: this.buildStatusCounts(statusRows),
      list,
    };
  }

  async detail(videoPoolId: string) {
    const video = await this.findVideo(videoPoolId);
    if (!video) {
      throw new NotFoundException('视频不存在');
    }
    const accountMap = await this.loadAccountMap([video.userid]);
    const history = await this.loadReviewLog(video.video_pool_id);
    const watchOrigin =
      config.deployMode === 'private'
        ? String(config.watchDomain || '').replace(/\/+$/, '')
        : await this.viewUrlService.resolveWatchOriginByCcUserId(video.userid);
    const watchUrl = watchOrigin
      ? `${watchOrigin}/videos/${vidFromVideoPoolId(
          video.video_pool_id,
        )}`
      : '';
    return {
      ...this.mapVideo(video, accountMap),
      history,
      watchUrl,
      moderation: await this.moderation.latest(video.userid, video.video_pool_id),
    };
  }

  async review(
    videoPoolId: string,
    dto: SuperVideoReviewActionDto,
    reviewer: SuperAdminTokenPayload,
  ) {
    const video = await this.findVideo(videoPoolId);
    if (!video) {
      throw new NotFoundException('视频不存在');
    }
    const reason = (dto.reason || '').trim();
    if (dto.action === 'reject' && !reason) {
      throw new BadRequestException('请填写驳回原因');
    }

    const result = await this.videoService.reviewVideo(video.userid, {
      videoPoolId: video.video_pool_id,
      action: dto.action,
      reason,
    });
    const statusAfter = Number(result?.data?.status);
    await this.polyvDataSource.query(
      `INSERT INTO video_review_log
        (video_pool_id, userid, action, status_before, status_after, reason,
         reviewer_type, reviewer_id, reviewer_name)
       VALUES (?, ?, ?, ?, ?, ?, 'superAdmin', ?, ?)`,
      [
        video.video_pool_id,
        video.userid,
        dto.action,
        Number(video.status),
        statusAfter,
        reason || null,
        reviewer.adminId,
        reviewer.username,
      ],
    );

    return {
      videoPoolId: video.video_pool_id,
      status: statusAfter,
      action: dto.action,
      reason: reason || null,
      reviewedAt: Date.now(),
      reviewer: {
        adminId: reviewer.adminId,
        username: reviewer.username,
      },
    };
  }

  async listAuditLogs(query: SuperVideoAuditLogQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (query.action) {
      conditions.push('action = ?');
      params.push(query.action);
    }
    if (query.keyword?.trim()) {
      conditions.push('(video_pool_id LIKE ? OR userid LIKE ?)');
      const like = `%${query.keyword.trim()}%`;
      params.push(like, like);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows, rows] = await Promise.all([
      this.polyvDataSource.query(
        `SELECT COUNT(1) AS total FROM video_review_log ${where}`,
        params,
      ) as Promise<Array<{ total: string | number }>>,
      this.polyvDataSource.query(
        `SELECT id, video_pool_id AS videoPoolId, userid, action,
                status_before AS statusBefore, status_after AS statusAfter,
                reason, reviewer_type AS reviewerType,
                reviewer_id AS reviewerId, reviewer_name AS reviewerName,
                created_at AS createdAt
           FROM video_review_log
           ${where}
          ORDER BY created_at DESC, id DESC
          LIMIT ? OFFSET ?`,
        [...params, pageSize, (page - 1) * pageSize],
      ) as Promise<Array<Record<string, unknown>>>,
    ]);
    const accountMap = await this.loadAccountMap(
      rows.map((row) => String(row.userid || '')),
    );
    return {
      page,
      pageSize,
      total: Number(countRows[0]?.total || 0),
      list: rows.map((row) => {
        const userid = String(row.userid || '');
        const account = accountMap.get(userid);
        return {
          ...row,
          accountName: account?.company || account?.name || userid,
        };
      }),
    };
  }

  private async getVideoShardTables(): Promise<string[]> {
    const rows = (await this.polyvDataSource.query(
      `SELECT TABLE_NAME AS tableName
         FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME REGEXP '^video_pool_[0-9a-z]$'
        ORDER BY TABLE_NAME`,
    )) as Array<{ tableName?: string; TABLE_NAME?: string }>;
    return rows
      .map((row) => row.tableName || row.TABLE_NAME || '')
      .filter((name) => /^video_pool_[0-9a-z]$/.test(name));
  }

  private buildUnionSql(tables: string[]): string {
    if (tables.length === 0) {
      throw new NotFoundException('视频数据表未初始化');
    }
    return tables
      .map(
        (table) => `SELECT video_pool_id, userid, title, ext, ptime, lmodify,
                           status, field1, field2, size
                      FROM \`${table}\``,
      )
      .join(' UNION ALL ');
  }

  private buildFilters(
    status: SuperVideoReviewFilter,
    query: SuperVideoReviewQueryDto,
  ): { where: string; params: unknown[] } {
    const allowedStatuses =
      status === 'all'
        ? REVIEW_STATUSES
        : FILTER_STATUSES[status] || FILTER_STATUSES.pending;
    const conditions = [`status IN (${allowedStatuses.join(',')})`];
    const params: unknown[] = [];
    const keyword = query.keyword?.trim();
    if (keyword) {
      conditions.push(
        '(title LIKE ? OR video_pool_id LIKE ? OR userid LIKE ?)',
      );
      const like = `%${keyword}%`;
      params.push(like, like, like);
    }
    if (query.userid?.trim()) {
      conditions.push('userid = ?');
      params.push(query.userid.trim());
    }
    return { where: conditions.join(' AND '), params };
  }

  private buildStatusCounts(
    rows: Array<{ status: string | number; count: string | number }>,
  ): ReviewStatusCountMap {
    const counts: ReviewStatusCountMap = {
      pending: 0,
      reviewing: 0,
      approved: 0,
      rejected: 0,
      forbidden: 0,
      all: 0,
    };
    for (const row of rows) {
      const count = Number(row.count) || 0;
      const value = Number(row.status);
      counts.all += count;
      if (value === VideoPoolStatus.WAITING_REVIEW) counts.pending += count;
      if (value === VideoPoolStatus.RE_REVIEW) counts.reviewing += count;
      if (
        value === VideoPoolStatus.PUBLISHED ||
        value === VideoPoolStatus.AUTO_PUBLISHED
      ) {
        counts.approved += count;
      }
      if (value === VideoPoolStatus.REVIEW_FAIL) counts.rejected += count;
      if (value === VideoPoolStatus.FORBIDDEN) counts.forbidden += count;
    }
    return counts;
  }

  private async loadAccountMap(userIds: string[]) {
    const ids = Array.from(new Set(userIds.filter(Boolean)));
    if (ids.length === 0) {
      return new Map<string, User>();
    }
    const users = await this.cuplayerDataSource.getRepository(User).find({
      where: { userId: In(ids) },
      select: {
        userId: true,
        company: true,
        name: true,
      },
    });
    return new Map(users.map((user) => [user.userId, user]));
  }

  private mapVideo(row: ShardVideoRow, accountMap: Map<string, User>) {
    const ext =
      (this.videoService.extToJson(
        row.ext,
        row.video_pool_id,
      ) as Record<string, unknown> | null) || {};
    const review = this.parseReview(row.field2);
    const account = accountMap.get(row.userid);
    const preview = (url: unknown) => this.mediaAccess.protectUrl(String(url || ''), {
      kind: 'asset-preview', owner: row.userid, id: row.video_pool_id,
    });
    return {
      videoPoolId: row.video_pool_id,
      userid: row.userid,
      accountName:
        account?.company || account?.name || row.userid || '未命名账号',
      uploader:
        String(ext.childusername || row.field1 || '主账号').trim() ||
        '主账号',
      title: row.title || '未命名视频',
      status: Number(row.status),
      submittedAt: Number(row.ptime) || null,
      lastModifiedAt: Number(row.lmodify) || null,
      reviewedAt: review.reviewedAt || null,
      reviewAction: review.action || null,
      reviewReason: review.reason || null,
      duration: String(ext.duration || '--:--'),
      size: Number(row.size || ext.source_filesize || 0),
      coverUrl: preview(
        ext.first_image_b || ext.first_image || ext.coverimage || '',
      ),
      playbackUrl: preview(
        ext.default_videolink ||
          ext.mp4_link3 ||
          ext.mp4_link2 ||
          ext.mp4_link1 ||
          ext.default_hls_videolink ||
          '',
      ),
    };
  }

  private parseReview(field2?: string) {
    if (!field2) return {} as {
      action?: 'approve' | 'reject';
      reason?: string;
      reviewedAt?: number;
    };
    try {
      const parsed = JSON.parse(field2) as {
        review?: {
          action?: 'approve' | 'reject';
          reason?: string | null;
          reviewedAt?: number;
        };
      };
      return {
        action: parsed.review?.action,
        reason: parsed.review?.reason || undefined,
        reviewedAt: Number(parsed.review?.reviewedAt) || undefined,
      };
    } catch {
      return {};
    }
  }

  private async findVideo(videoPoolId: string): Promise<ShardVideoRow | null> {
    const normalizedId = String(videoPoolId || '')
      .trim()
      .replace(/_[0-9a-z]$/i, '');
    if (!/^[0-9a-z]{32}$/i.test(normalizedId)) {
      throw new BadRequestException('视频ID格式不正确');
    }
    const tables = await this.getVideoShardTables();
    const union = this.buildUnionSql(tables);
    const rows = (await this.polyvDataSource.query(
      `SELECT video_pool_id, userid, title, ext, ptime, lmodify, status,
              field1, field2, size
         FROM (${union}) review_video
        WHERE video_pool_id = ?
        LIMIT 1`,
      [normalizedId],
    )) as ShardVideoRow[];
    return rows[0] || null;
  }

  private async loadReviewLog(videoPoolId: string) {
    return (await this.polyvDataSource.query(
      `SELECT action, status_before AS statusBefore,
              status_after AS statusAfter, reason, reviewer_name AS reviewerName,
              created_at AS createdAt
         FROM video_review_log
        WHERE video_pool_id = ?
        ORDER BY created_at DESC, id DESC
        LIMIT 50`,
      [videoPoolId],
    )) as Array<Record<string, unknown>>;
  }
}
