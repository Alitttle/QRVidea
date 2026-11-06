import { request } from '@/request';

export interface OverviewWatchCount {
  pv: number;
  uv: number;
}

export interface OverviewWatchKpi extends OverviewWatchCount {
  pvDelta: number;
  uvDelta: number;
  pvDeltaPercent: number;
  uvDeltaPercent: number;
}

export interface OverviewWatchConversionKpi extends OverviewWatchKpi {
  pvRate: number;
  uvRate: number;
}

export interface OverviewWatchTrendItem extends OverviewWatchCount {
  date: string;
}

export interface OverviewWatchFunnelStep extends OverviewWatchCount {
  eventType:
    | 'page_view'
    | 'page_stay'
    | 'content_click'
    | 'form_submit'
    | 'viewer_auth';
  label: string;
  percent: number;
}

export interface OverviewWatchConversionDetail {
  resourceId: string;
  title: string;
  viewPv: number;
  viewUv: number;
  submitPv: number;
  submitUv: number;
  pvRate: number;
  uvRate: number;
}

export interface OverviewWatchRankingItem {
  resourceId: string;
  title: string;
  qrcodePv: number;
  qrcodeUv: number;
}

export interface OverviewWatchStatsData {
  today: {
    qrcodeVisit: OverviewWatchKpi;
    customPageConversion: OverviewWatchConversionKpi;
    columnSubscribe: OverviewWatchKpi;
  };
  qrcodeTrend: OverviewWatchTrendItem[];
  conversionTrend: OverviewWatchTrendItem[];
  subscribeTrend: OverviewWatchTrendItem[];
  funnel: {
    overallUvRate: number;
    steps: OverviewWatchFunnelStep[];
  };
  conversionDetails: OverviewWatchConversionDetail[];
  qrcodeRanking: OverviewWatchRankingItem[];
  qrcodeHourlyToday: number[];
  conversionHourlyToday: number[];
  subscribeHourlyToday: number[];
}

export interface OverviewWatchStatsParams {
  preset?: '7d' | '30d';
  startDate?: string;
  endDate?: string;
}

export const getOverviewWatchStatsApi = async (
  params: OverviewWatchStatsParams = {}
) => {
  return await request.get<OverviewWatchStatsData, OverviewWatchStatsParams>(
    '/overview/watch-stats',
    params
  );
};
