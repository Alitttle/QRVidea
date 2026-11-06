import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';
import { parseJson } from '../common/utils';
import { VideoPoolExtDto } from '../video/dto/video-ext.dto';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { UserDailyStats } from './entities/user-daily-stats.entity';
import { UserHourlyStats } from './entities/user-hourly-stats.entity';
import { VideoWeeklyStatsEntityFactory } from './entities/video-weekly-stats.entity';
import {
  TrendRangeQuery,
  addShanghaiDays,
  getBusinessWeekKey,
  getShanghaiDay,
  getTrendDateRange,
} from './overview-date.util';

export interface OverviewPlaybackToday {
  todayViews: number;
  yesterdayViews: number;
  deltaAbsolute: number;
  deltaPercent: number;
  hourlyToday: number[];
}

export interface OverviewPlaybackTrend {
  dates: string[];
  views: number[];
  completionRates: number[];
}

export interface OverviewPlaybackTopVideo {
  videoId: string;
  title: string;
  coverUrl?: string;
  viewsInWeek: number;
  completionRate: number;
}

interface WeeklyRawRow {
  videoId: string;
  viewsInWeek: string | number | null;
  percent100: string | number | null;
}

const toNumber = (value: unknown) => {
  const numberValue = Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const getViews = (row?: {
  pcVideoView?: number | string | null;
  mobileVideoView?: number | string | null;
}) => {
  return toNumber(row?.pcVideoView) + toNumber(row?.mobileVideoView);
};

const getCompletionRate = (percent100: unknown, views: number) => {
  const denominator = Math.max(1, views);
  return Number(((toNumber(percent100) / denominator) * 100).toFixed(2));
};

const getDeltaPercent = (todayViews: number, yesterdayViews: number) => {
  if (yesterdayViews === 0) {
    return todayViews === 0 ? 0 : 100;
  }
  return Number(
    (((todayViews - yesterdayViews) / yesterdayViews) * 100).toFixed(2),
  );
};

const getVideoPoolId = (videoId: string) => {
  return videoId.split('_')[0] || videoId;
};

const getCoverUrl = (videoPoolId: string, extText?: string | null) => {
  const ext = plainToInstance(VideoPoolExtDto, parseJson(extText));
  let coverUrl = ext?.first_image;
  if (coverUrl && !coverUrl.startsWith('http')) {
    coverUrl = `https://img.videocc.net/uimage/${videoPoolId.slice(0, 1)}/${coverUrl}`;
  }
  return coverUrl || undefined;
};

@Injectable()
export class OverviewPlaybackService {
  constructor(
    @InjectRepository(UserDailyStats, 'analytics')
    private readonly dailyRepository: Repository<UserDailyStats>,
    @InjectRepository(UserHourlyStats, 'analytics')
    private readonly hourlyRepository: Repository<UserHourlyStats>,
  ) {}

  async getTodayKpi(
    userId: string,
    now = new Date(),
  ): Promise<OverviewPlaybackToday> {
    const currentDay = getShanghaiDay(now);
    const yesterday = addShanghaiDays(currentDay, -1);

    const [todayRow, yesterdayRow, hourlyRows] = await Promise.all([
      this.dailyRepository.findOne({ where: { userId, currentDay } }),
      this.dailyRepository.findOne({
        where: { userId, currentDay: yesterday },
      }),
      this.hourlyRepository.find({
        where: { userId, currentDay },
        order: { currentHour: 'ASC' },
      }),
    ]);

    const todayViews = getViews(todayRow ?? undefined);
    const yesterdayViews = getViews(yesterdayRow ?? undefined);
    const hourlyToday = Array.from({ length: 24 }, () => 0);
    for (const row of hourlyRows) {
      if (row.currentHour >= 0 && row.currentHour < 24) {
        hourlyToday[row.currentHour] = getViews(row);
      }
    }

    return {
      todayViews,
      yesterdayViews,
      deltaAbsolute: todayViews - yesterdayViews,
      deltaPercent: getDeltaPercent(todayViews, yesterdayViews),
      hourlyToday,
    };
  }

  async getTrend(
    userId: string,
    query: TrendRangeQuery,
    now = new Date(),
  ): Promise<OverviewPlaybackTrend> {
    const range = getTrendDateRange(query, now);
    const rows = await this.dailyRepository.find({
      where: {
        userId,
        currentDay: Between(range.startDate, range.endDate),
      },
      order: { currentDay: 'ASC' },
    });
    const rowByDay = new Map(rows.map((row) => [row.currentDay, row]));

    return {
      dates: range.dates,
      views: range.dates.map((day) => getViews(rowByDay.get(day))),
      completionRates: range.dates.map((day) => {
        const row = rowByDay.get(day);
        return getCompletionRate(row?.percent100, getViews(row));
      }),
    };
  }

  async getTopVideos(
    userId: string,
    limit = 5,
    now = new Date(),
  ): Promise<OverviewPlaybackTopVideo[]> {
    const normalizedLimit = Math.min(Math.max(Number(limit) || 5, 1), 5);
    const currentWeek = getBusinessWeekKey(now);
    const weeklyRepository =
      VideoWeeklyStatsEntityFactory.getRepository(userId);
    const rows = await weeklyRepository
      .createQueryBuilder('weekly')
      .select([
        'weekly.videoId AS videoId',
        'SUM(weekly.pcVideoView + weekly.mobileVideoView) AS viewsInWeek',
        'SUM(weekly.percent100) AS percent100',
      ])
      .where('weekly.userId = :userId', { userId })
      .andWhere('weekly.currentWeek = :currentWeek', { currentWeek })
      .groupBy('weekly.videoId')
      .orderBy('viewsInWeek', 'DESC')
      .limit(normalizedLimit)
      .getRawMany<WeeklyRawRow>();

    if (rows.length === 0) {
      return [];
    }

    const videoPoolIds = rows.map((row) => getVideoPoolId(row.videoId));
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userId);
    const videoRows = await videoPoolRepository.find({
      where: {
        video_pool_id: In(videoPoolIds),
        userid: userId,
      },
      select: ['video_pool_id', 'title', 'ext'],
    });
    const videoByPoolId = new Map(
      videoRows.map((row) => [row.video_pool_id, row]),
    );

    return rows.map((row) => {
      const videoPoolId = getVideoPoolId(row.videoId);
      const video = videoByPoolId.get(videoPoolId);
      const viewsInWeek = toNumber(row.viewsInWeek);
      return {
        videoId: row.videoId,
        title: video?.title || row.videoId,
        coverUrl: getCoverUrl(videoPoolId, video?.ext),
        viewsInWeek,
        completionRate: getCompletionRate(row.percent100, viewsInWeek),
      };
    });
  }
}
