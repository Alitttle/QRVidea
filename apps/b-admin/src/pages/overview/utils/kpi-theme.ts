export type OverviewKpiIconVariant =
  | 'playback'
  | 'qrcode'
  | 'conversion'
  | 'subscribe';

export type OverviewKpiTheme = 'blue' | 'cyan' | 'orange' | 'violet';

export const KPI_ICON_THEME: Record<OverviewKpiIconVariant, OverviewKpiTheme> =
  {
    playback: 'blue',
    qrcode: 'cyan',
    conversion: 'orange',
    subscribe: 'violet'
  };
