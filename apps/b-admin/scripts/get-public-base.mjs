/** Publish object-storage directory; keep separate from kingsway-admin (`/`). */
export const OS_DIRNAME = 'cuplayer-admin';

/** dev（墨西哥）管理端 publicPath：test-mexico-admin.kingswayvideo.com */
export const MEXICO_ADMIN_PUBLIC_BASE =
  process.env.ADMIN_PUBLIC_BASE ||
  'https://test-mexico-admin.kingswayvideo.com/';

/**
 * Align with kingsway-admin console CDN hosts, under OS_DIRNAME:
 * - test: https://test-console.kingswayvideo.com
 * - pre: https://pre-console-assets.kingswayvideo.com
 * - prod: https://console-assets.kingswayvideo.com
 * - pages: Cloudflare Pages same-origin (预发等)
 */
const KSW_CONSOLE_ORIGIN = {
  'ksw-console-test': 'https://test-console.kingswayvideo.com',
  'ksw-console-pre': 'https://pre-console-assets.kingswayvideo.com',
  'ksw-console-prod': 'https://console-assets.kingswayvideo.com'
};

/**
 * Resolve webpack/rspack publicPath (assets base) for a given assets env.
 * @param {string} env ASSETS_ENV value
 * @returns {string}
 */
export function getPublicBase(env) {
  if (env === 'private' || env === 'pages') {
    return '/';
  }
  if (Object.hasOwn(KSW_CONSOLE_ORIGIN, env)) {
    return `${KSW_CONSOLE_ORIGIN[env]}/${OS_DIRNAME}/`;
  }
  if (env === 'dev') {
    return MEXICO_ADMIN_PUBLIC_BASE;
  }
  if (env === 'pre') {
    return 'https://pre-v.cuplayer.com/v4/';
  }
  if (env === 'prod') {
    return 'https://v.cuplayer.com/v4/';
  }
  return 'https://test-v.cuplayer.com/v4/';
}
