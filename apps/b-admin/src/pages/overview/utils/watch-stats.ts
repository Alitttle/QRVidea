import type {
  OverviewWatchConversionDetail,
  OverviewWatchFunnelStep,
  OverviewWatchKpi,
  OverviewWatchRankingItem,
  OverviewWatchStatsData
} from '@/apis/overview-watch';

export const emptyWatchKpi = (): OverviewWatchKpi => ({
  pv: 0,
  uv: 0,
  pvDelta: 0,
  uvDelta: 0,
  pvDeltaPercent: 0,
  uvDeltaPercent: 0
});

export const emptyWatchStats = (): OverviewWatchStatsData => ({
  today: {
    qrcodeVisit: emptyWatchKpi(),
    customPageConversion: {
      ...emptyWatchKpi(),
      pvRate: 0,
      uvRate: 0
    },
    columnSubscribe: emptyWatchKpi()
  },
  qrcodeTrend: [],
  conversionTrend: [],
  subscribeTrend: [],
  funnel: {
    overallUvRate: 0,
    steps: []
  },
  conversionDetails: [],
  qrcodeRanking: [],
  qrcodeHourlyToday: Array.from({ length: 24 }, () => 0),
  conversionHourlyToday: Array.from({ length: 24 }, () => 0),
  subscribeHourlyToday: Array.from({ length: 24 }, () => 0)
});

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

/** Merge partial API payloads with the empty dashboard shape. */
export function normalizeWatchStats(
  input: Partial<OverviewWatchStatsData> | null | undefined
): OverviewWatchStatsData {
  const fallback = emptyWatchStats();
  const source = asRecord(input);
  const today = asRecord(source.today);
  const qrcodeVisit = asRecord(today.qrcodeVisit);
  const customPageConversion = asRecord(today.customPageConversion);
  const columnSubscribe = asRecord(today.columnSubscribe);
  const funnel = asRecord(source.funnel);

  return {
    today: {
      qrcodeVisit: {
        ...fallback.today.qrcodeVisit,
        ...qrcodeVisit
      },
      customPageConversion: {
        ...fallback.today.customPageConversion,
        ...customPageConversion
      },
      columnSubscribe: {
        ...fallback.today.columnSubscribe,
        ...columnSubscribe
      }
    } as OverviewWatchStatsData['today'],
    qrcodeTrend: Array.isArray(source.qrcodeTrend)
      ? source.qrcodeTrend
      : [],
    conversionTrend: Array.isArray(source.conversionTrend)
      ? source.conversionTrend
      : [],
    subscribeTrend: Array.isArray(source.subscribeTrend)
      ? source.subscribeTrend
      : [],
    funnel: {
      overallUvRate: finiteNumber(funnel.overallUvRate),
      steps: Array.isArray(funnel.steps) ? funnel.steps : []
    },
    conversionDetails: Array.isArray(source.conversionDetails)
      ? source.conversionDetails
      : [],
    qrcodeRanking: Array.isArray(source.qrcodeRanking)
      ? source.qrcodeRanking
      : [],
    qrcodeHourlyToday: Array.isArray(source.qrcodeHourlyToday)
      ? source.qrcodeHourlyToday.map((value) => finiteNumber(value))
      : fallback.qrcodeHourlyToday,
    conversionHourlyToday: Array.isArray(source.conversionHourlyToday)
      ? source.conversionHourlyToday.map((value) => finiteNumber(value))
      : fallback.conversionHourlyToday,
    subscribeHourlyToday: Array.isArray(source.subscribeHourlyToday)
      ? source.subscribeHourlyToday.map((value) => finiteNumber(value))
      : fallback.subscribeHourlyToday
  } as OverviewWatchStatsData;
}

export function formatPercent(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `${Number(safeValue.toFixed(2))}%`;
}

export function formatSignedNumber(value: number): string {
  if (value > 0) return `+${value}`;
  return `${value}`;
}

export function formatKpiDelta(kpi: OverviewWatchKpi): string {
  return `PV ${formatSignedNumber(kpi.pvDelta)} (${formatPercent(
    kpi.pvDeltaPercent
  )}) / UV ${formatSignedNumber(kpi.uvDelta)} (${formatPercent(
    kpi.uvDeltaPercent
  )})`;
}

export function formatWatchKpiDeltaShort(kpi: OverviewWatchKpi): {
  absolute: string;
  percent: string;
  trend: 'up' | 'down' | 'flat';
} {
  const trend =
    kpi.pvDelta > 0 ? 'up' : kpi.pvDelta < 0 ? 'down' : ('flat' as const);
  return {
    absolute: formatSignedNumber(kpi.pvDelta),
    percent: formatPercent(Math.abs(kpi.pvDeltaPercent)),
    trend
  };
}

export function normalizeFunnelSteps(
  steps: OverviewWatchFunnelStep[]
): OverviewWatchFunnelStep[] {
  return steps.slice(0, 5);
}

/** Visual width (%) for each funnel layer; uses UV share when data exists. */
export function getFunnelLayerWidthPercent(
  steps: OverviewWatchFunnelStep[],
  index: number
): number {
  const fallback = [100, 72, 48, 28, 18];
  if (!steps.length) return fallback[index] ?? 28;
  const hasData = steps.some((step) => step.uv > 0);
  if (!hasData) return fallback[index] ?? 28;
  if (index === 0) return 100;
  return Math.max(22, steps[index]?.percent ?? 0);
}

export function normalizeConversionDetails(
  rows: OverviewWatchConversionDetail[]
): OverviewWatchConversionDetail[] {
  return rows.map((row) => ({
    ...row,
    title: row.title || row.resourceId
  }));
}

export type ConversionStatusTone = 'good' | 'ok' | 'warn' | 'bad';

export interface ConversionDetailViewModel
  extends OverviewWatchConversionDetail {
  visitCountText: string;
  submitCountText: string;
  rateText: string;
  statusClass: string;
  statusLabelKey: string;
}

export function formatOverviewCount(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return safeValue.toLocaleString();
}

export function resolveConversionStatus(rate: number): {
  tone: ConversionStatusTone;
  labelKey: string;
} {
  const safeRate = Number.isFinite(rate) ? rate : 0;

  if (safeRate >= 30) {
    return {
      tone: 'good',
      labelKey: 'page_overview.watch_conversion_status_good'
    };
  }

  if (safeRate >= 15) {
    return {
      tone: 'ok',
      labelKey: 'page_overview.watch_conversion_status_ok'
    };
  }

  if (safeRate >= 5) {
    return {
      tone: 'warn',
      labelKey: 'page_overview.watch_conversion_status_warn'
    };
  }

  return {
    tone: 'bad',
    labelKey: 'page_overview.watch_conversion_status_bad'
  };
}

export function buildConversionDetailViewModels(
  rows: OverviewWatchConversionDetail[]
): ConversionDetailViewModel[] {
  return normalizeConversionDetails(rows).map((row) => {
    const status = resolveConversionStatus(row.pvRate);

    return {
      ...row,
      visitCountText: formatOverviewCount(row.viewPv),
      submitCountText: formatOverviewCount(row.submitPv),
      rateText: formatPercent(row.pvRate),
      statusClass: `is-${status.tone}`,
      statusLabelKey: status.labelKey
    };
  });
}

export function normalizeQrcodeRanking(
  rows: OverviewWatchRankingItem[]
): OverviewWatchRankingItem[] {
  return rows.map((row) => ({
    ...row,
    title: row.title || row.resourceId
  }));
}
