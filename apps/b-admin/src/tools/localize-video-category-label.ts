import { t } from '@/intl/i18n';

/** Backend default folder name (zh), used as fallback when id is missing. */
export const DEFAULT_CATEGORY_CN = '默认分类';

/** System default video folder: cataid === 1 (or legacy zh name). */
export function isDefaultVideoCategory(
  id: string | number | undefined,
  label: string | undefined
): boolean {
  const name = label ?? '';
  return String(id) === '1' || name === DEFAULT_CATEGORY_CN;
}

/**
 * Localize the system default video folder label (cataid === 1).
 */
export function localizeVideoCategoryLabel(
  id: string | number | undefined,
  label: string | undefined
): string {
  const name = label ?? '';
  if (isDefaultVideoCategory(id, name)) {
    return t('video_page.default_category');
  }
  return name;
}
