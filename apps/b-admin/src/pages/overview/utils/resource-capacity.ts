export interface ResourceUsageBase {
  total: number;
  used: number;
  totalFormat: string;
  usedFormat: string;
}

export interface ResourceCapacityViewModel {
  usedFormat: string;
  totalFormat: string;
  valueText: string;
  percent: number;
  percentText: string;
  progressWidth: string;
}

const PERCENT_PRECISION = 100;

const clamp = (value: number, min: number, max: number) => {
  return Math.min(Math.max(value, min), max);
};

const trimPercent = (value: number) => {
  return Number(value.toFixed(2)).toString();
};

export const getUsagePercent = (
  usage: Pick<ResourceUsageBase, 'used' | 'total'>
) => {
  const total = Number(usage.total);
  const used = Number(usage.used);

  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(used)) {
    return 0;
  }

  const percent = (used / total) * 100;
  return clamp(
    Math.round(percent * PERCENT_PRECISION) / PERCENT_PRECISION,
    0,
    100
  );
};

export const formatUsagePercent = (percent: number) => {
  return `${trimPercent(clamp(percent, 0, 100))}%`;
};

export const buildResourceCapacityViewModel = (
  usage: ResourceUsageBase
): ResourceCapacityViewModel => {
  const percent = getUsagePercent(usage);
  const percentText = formatUsagePercent(percent);

  return {
    usedFormat: usage.usedFormat,
    totalFormat: usage.totalFormat,
    valueText: `${usage.usedFormat} / ${usage.totalFormat}`,
    percent,
    percentText,
    progressWidth: percentText
  };
};
