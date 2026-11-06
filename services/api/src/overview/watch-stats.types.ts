export const WATCH_VISIT_EVENT_TYPES = [
  'page_view',
  'page_stay',
  'content_click',
  'form_submit',
  'column_subscribe',
] as const;

export const WATCH_PAGE_TYPES = ['column', 'custom_page', 'video'] as const;

export type WatchVisitEventType = (typeof WATCH_VISIT_EVENT_TYPES)[number];
export type WatchPageType = (typeof WATCH_PAGE_TYPES)[number];

/** 观看端上报入参（不含 userId，由 resourceId 反查页面所属账号） */
export interface WatchVisitRecordInput {
  pageType: WatchPageType;
  resourceId: string;
  eventType: WatchVisitEventType;
  fromQrcode: 0 | 1 | boolean;
  sessionId?: string;
  visitorKey: string;
  currentDay?: string;
  visitTime?: string | Date;
  dwellMs?: number;
  stayTick?: number;
  clickTarget?: string;
  visitPath?: string;
  userAgent?: string;
}

export interface WatchVisitEventInput extends WatchVisitRecordInput {
  userId: string;
}

export interface WatchStatsQuery {
  startDate?: string;
  endDate?: string;
  preset?: '7d' | '30d';
}

export interface WatchStatsCount {
  pv: number;
  uv: number;
}

export interface WatchStatsKpi extends WatchStatsCount {
  pvDelta: number;
  uvDelta: number;
  pvDeltaPercent: number;
  uvDeltaPercent: number;
}

export interface WatchStatsTrendItem extends WatchStatsCount {
  date: string;
}

/** 漏斗步骤事件：前四步来自 L2 埋点，viewer_auth 为表单授权转化（非上报 eventType） */
export type WatchStatsFunnelEventType =
  | Extract<
      WatchVisitEventType,
      'page_view' | 'page_stay' | 'content_click' | 'form_submit'
    >
  | 'viewer_auth';

export interface WatchStatsFunnelItem extends WatchStatsCount {
  eventType: WatchStatsFunnelEventType;
  label: string;
  percent: number;
}

export interface WatchStatsConversionDetail {
  resourceId: string;
  title: string;
  viewPv: number;
  viewUv: number;
  submitPv: number;
  submitUv: number;
  pvRate: number;
  uvRate: number;
}

export interface WatchStatsRankingItem {
  resourceId: string;
  title: string;
  qrcodePv: number;
  qrcodeUv: number;
}

export interface WatchStatsOverview {
  today: {
    qrcodeVisit: WatchStatsKpi;
    customPageConversion: WatchStatsKpi & {
      pvRate: number;
      uvRate: number;
    };
    columnSubscribe: WatchStatsKpi;
  };
  qrcodeTrend: WatchStatsTrendItem[];
  /** 每日图文页 PV 转化率（pv 字段为百分比） */
  conversionTrend: WatchStatsTrendItem[];
  /** 每日专栏订阅 PV */
  subscribeTrend: WatchStatsTrendItem[];
  funnel: {
    overallUvRate: number;
    steps: WatchStatsFunnelItem[];
  };
  conversionDetails: WatchStatsConversionDetail[];
  qrcodeRanking: WatchStatsRankingItem[];
  /** 当日 24 小时 PV（上海时区），用于 KPI 迷你曲线 */
  qrcodeHourlyToday: number[];
  /** 当日 24 小时图文页 PV 转化率（%） */
  conversionHourlyToday: number[];
  /** 当日 24 小时专栏订阅 PV */
  subscribeHourlyToday: number[];
}
