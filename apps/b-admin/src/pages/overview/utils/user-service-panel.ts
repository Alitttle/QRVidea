export type OverviewServiceTone = 'active' | 'inactive' | 'unknown';

export interface OverviewServiceStatusViewModel {
  tone: OverviewServiceTone;
  labelKey: string;
}

export type OverviewRemainingDaysKind = 'available' | 'expired' | 'unknown';

export interface OverviewRemainingDaysViewModel {
  kind: OverviewRemainingDaysKind;
  days?: number;
  labelKey: string;
}

export type OverviewLanguage = 'zh_CN' | 'zh_TW' | 'en_US' | 'ko_KR' | 'ja_JP';

const ACTIVE_STATUS_VALUES = new Set([
  '1',
  'active',
  'enabled',
  'enable',
  'normal',
  'success',
  'valid',
  'y',
  'yes'
]);

const INACTIVE_STATUS_VALUES = new Set([
  '0',
  'blocked',
  'disabled',
  'disable',
  'expired',
  'frozen',
  'inactive',
  'invalid',
  'n',
  'no',
  'stop',
  'stopped'
]);

const DATE_LOCALE_BY_LANGUAGE: Record<OverviewLanguage, string> = {
  zh_CN: 'zh-CN',
  zh_TW: 'zh-TW',
  en_US: 'en-US',
  ko_KR: 'ko-KR',
  ja_JP: 'ja-JP'
};

const normalizeStatus = (status?: string | null) => {
  return String(status ?? '')
    .trim()
    .toLowerCase();
};

export const resolveOverviewServiceStatus = (
  status?: string | null,
  hasPackage = false
): OverviewServiceStatusViewModel => {
  const normalizedStatus = normalizeStatus(status);

  if (ACTIVE_STATUS_VALUES.has(normalizedStatus)) {
    return {
      tone: 'active',
      labelKey: 'page_overview.service_status_active'
    };
  }

  if (INACTIVE_STATUS_VALUES.has(normalizedStatus)) {
    return {
      tone: 'inactive',
      labelKey: 'page_overview.service_status_inactive'
    };
  }

  if (hasPackage && !normalizedStatus) {
    return {
      tone: 'active',
      labelKey: 'page_overview.service_status_active'
    };
  }

  return {
    tone: 'unknown',
    labelKey: 'page_overview.service_status_unknown'
  };
};

export const formatOverviewServiceDate = (
  date: string | Date | null | undefined,
  language: string
) => {
  if (!date) return null;

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return null;

  const locale =
    DATE_LOCALE_BY_LANGUAGE[language as OverviewLanguage] ??
    DATE_LOCALE_BY_LANGUAGE.zh_CN;

  return parsedDate.toLocaleDateString(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
};

export const resolveOverviewRemainingDays = (
  remainingDays?: number | null
): OverviewRemainingDaysViewModel => {
  if (typeof remainingDays !== 'number' || !Number.isFinite(remainingDays)) {
    return {
      kind: 'unknown',
      days: undefined,
      labelKey: 'page_overview.unknown'
    };
  }

  if (remainingDays < 0) {
    return {
      kind: 'expired',
      days: 0,
      labelKey: 'page_overview.remaining_days_expired'
    };
  }

  return {
    kind: 'available',
    days: remainingDays,
    labelKey: 'page_overview.remaining_days'
  };
};
