export type OverviewPlaybackPreset = '7d' | '30d';

export interface PlaybackTrendFilter {
  preset?: OverviewPlaybackPreset;
  startDate?: string;
  endDate?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const parseDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  const time = new Date(`${date}T00:00:00+08:00`).getTime();
  return Number.isNaN(time) ? null : time;
};

const trimNumber = (value: number) => {
  return Number(value.toFixed(2)).toString();
};

export const getPlaybackCompletionRate = (
  percent100: number,
  views: number
) => {
  return Number(((percent100 / Math.max(1, views)) * 100).toFixed(2));
};

export const formatPlaybackPercent = (value: number) => {
  return `${trimNumber(value)}%`;
};

export const formatPlaybackDeltaPercent = (value: number) => {
  if (value === 0) {
    return '0%';
  }
  return `${value > 0 ? '+' : ''}${formatPlaybackPercent(value)}`;
};

export const formatPlaybackDeltaAbsolute = (value: number) => {
  if (value === 0) {
    return '0';
  }
  return `${value > 0 ? '+' : ''}${value.toLocaleString()}`;
};

export const isPlaybackCustomRangeValid = (
  startDate?: string,
  endDate?: string
) => {
  if (!startDate || !endDate) {
    return false;
  }
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (start === null || end === null || start > end) {
    return false;
  }
  return Math.floor((end - start) / DAY_MS) + 1 <= 30;
};

export const buildPlaybackTrendRequest = (filter: PlaybackTrendFilter) => {
  if (filter.startDate && filter.endDate) {
    return {
      startDate: filter.startDate,
      endDate: filter.endDate
    };
  }

  return {
    preset: filter.preset ?? '7d'
  };
};
