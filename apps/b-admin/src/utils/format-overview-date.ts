/** Map admin UI language to Intl locale. */
export const OVERVIEW_DATE_LOCALE: Record<string, string> = {
  zh_CN: 'zh-CN',
  zh_TW: 'zh-TW',
  en_US: 'en-US',
  es_ES: 'es-ES',
  ko_KR: 'ko-KR',
  ja_JP: 'ja-JP'
};

function resolveTimeZone(): string | undefined {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

/**
 * Convert a backend timestamp to a browser-timezone, locale-readable date.
 * ISO / Date / epoch ms are supported; invalid input is returned as-is.
 */
export function formatOverviewDate(
  input: string | Date | number | null | undefined,
  locale = 'es-ES'
): string {
  if (input == null || input === '') {
    return '';
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return String(input);
  }
  const timeZone = resolveTimeZone();
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone
  });
}
