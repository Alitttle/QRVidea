import { request } from '@/request';
import type {
  OverviewPlaybackPreset,
  PlaybackTrendFilter
} from '@/pages/overview/utils/playback-stats';

export interface OverviewPlaybackTodayData {
  todayViews: number;
  yesterdayViews: number;
  deltaAbsolute: number;
  deltaPercent: number;
  hourlyToday: number[];
}

export interface OverviewPlaybackTrendData {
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

export interface OverviewPlaybackTrendQuery {
  preset?: OverviewPlaybackPreset;
  startDate?: string;
  endDate?: string;
}

export const getOverviewPlaybackTodayApi = async () => {
  return await request.get<OverviewPlaybackTodayData, undefined>(
    '/overview/playback/today',
    undefined
  );
};

export const getOverviewPlaybackTrendApi = async (
  query: PlaybackTrendFilter
) => {
  return await request.get<
    OverviewPlaybackTrendData,
    OverviewPlaybackTrendQuery
  >('/overview/playback/trend', query);
};

export const getOverviewPlaybackTopVideosApi = async (limit = 5) => {
  return await request.get<OverviewPlaybackTopVideo[], { limit: number }>(
    '/overview/playback/top-videos',
    { limit }
  );
};
