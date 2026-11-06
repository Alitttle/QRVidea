/**
 * Nuxt `app.cdnURL` for watch-page static assets (`_nuxt/*`).
 * Private deploy must use same-origin `/` — never bake cloud CDN into HTML.
 */
export function resolveWatchCdnURL(options: {
  buildEnv?: string;
  envName?: string;
  deployMode?: string;
  /** From getAssetsOrigin(buildEnv); ignored when relative */
  assetsOrigin?: string;
}): string {
  const buildEnv = (options.buildEnv || '').trim();
  const envName = (options.envName || '').trim().toLowerCase();
  const deployMode = (options.deployMode || '').trim().toLowerCase();

  const forceRelative =
    deployMode === 'private' ||
    envName === 'private' ||
    buildEnv === 'private' ||
    buildEnv === '';

  if (forceRelative) {
    return '/';
  }

  const origin = (options.assetsOrigin || '').replace(/\/+$/, '');
  if (!origin) {
    return '/';
  }
  return `${origin}/cuplayer-mexico-watch/`;
}
