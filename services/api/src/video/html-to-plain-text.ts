/**
 * video_pool.describ is VARCHAR(1000). Full intro stays in ext.intro.
 */
export const VIDEO_POOL_DESCRIB_MAX_LENGTH = 1000;

/**
 * Strip editor HTML to plain text for pool.describ / empty-intro checks.
 */
export function htmlToPlainText(html?: string | null): string {
  if (!html) {
    return '';
  }
  return html
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\s*\/\s*p\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** Plain-text describ that fits video_pool.describ VARCHAR(1000). */
export function toVideoPoolDescrib(html?: string | null): string {
  return Array.from(htmlToPlainText(html))
    .slice(0, VIDEO_POOL_DESCRIB_MAX_LENGTH)
    .join('');
}

/**
 * Watch JSON description prefers video-edit intro (ext.intro) over pool.describ.
 * Empty editor HTML such as `<p></p>` falls back to describ.
 */
export function resolveWatchDescription(options: {
  intro?: string | null;
  describ?: string | null;
}): string {
  const intro = options.intro?.trim() || '';
  if (htmlToPlainText(intro)) {
    return intro;
  }
  return (options.describ || '').trim();
}
