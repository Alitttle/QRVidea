const DEMO_PREFIX = '/solutions/demo';

/**
 * Maps a protected workspace route to its public, local-only demo equivalent.
 * This keeps guest navigation useful without exposing real account APIs.
 */
export function resolveGuestDemoPath(
  path: string,
  query?: Record<string, unknown>
): string | null {
  if (!path.startsWith('/secure') && !path.startsWith('/account')) {
    return null;
  }
  // Keep review and team collaboration on their own routes so the pages can
  // show an in-page login gate. This must run before the generic video prefix.
  if (
    path.startsWith('/secure/team-collaboration') ||
    path.startsWith('/secure/video-review')
  ) {
    return null;
  }
  if (path === '/secure/dashboard') {
    return `${DEMO_PREFIX}/dashboard`;
  }
  if (path === '/secure/overview' || path === '/secure/statistics') {
    return '/';
  }
  if (path.startsWith('/secure/video-column')) {
    return `${DEMO_PREFIX}/videos/columns`;
  }
  if (path.startsWith('/secure/column-album')) {
    return `${DEMO_PREFIX}/videos/columns`;
  }
  if (path.startsWith('/secure/album')) {
    return `${DEMO_PREFIX}/videos/albums`;
  }
  if (
    path.startsWith('/secure/user-video-category') ||
    path.startsWith('/secure/category')
  ) {
    return `${DEMO_PREFIX}/videos/categories`;
  }
  if (path.startsWith('/secure/video-recycle-bin')) {
    return `${DEMO_PREFIX}/videos/recycle-bin`;
  }
  if (
    path === '/secure' ||
    path.startsWith('/secure/video') ||
    path.startsWith('/secure/upload')
  ) {
    return `${DEMO_PREFIX}/videos/library`;
  }
  if (path.startsWith('/secure/custom-page')) {
    return path.includes('/create')
      ? `${DEMO_PREFIX}/pages/templates`
      : `${DEMO_PREFIX}/pages/manage`;
  }
  if (path.startsWith('/secure/user-messages')) {
    return `${DEMO_PREFIX}/users/messages`;
  }
  if (path.startsWith('/secure/user-tags')) {
    return `${DEMO_PREFIX}/users/tags`;
  }
  if (path.startsWith('/secure/user') || path.startsWith('/secure/viewer')) {
    return `${DEMO_PREFIX}/users/list`;
  }
  if (path.startsWith('/secure/material')) {
    return query?.view === 'categories'
      ? `${DEMO_PREFIX}/materials/categories`
      : `${DEMO_PREFIX}/materials/assets`;
  }
  if (path.startsWith('/secure/sub-accounts')) {
    return `${DEMO_PREFIX}/account/members`;
  }
  if (path.startsWith('/secure/change-password')) {
    return `${DEMO_PREFIX}/account/password`;
  }
  if (path.startsWith('/secure/upgrade')) {
    return '/solutions/plans';
  }
  if (
    path.startsWith('/secure/global-setting') ||
    path.startsWith('/secure/account') ||
    path.startsWith('/secure/custom-domain') ||
    path.startsWith('/account')
  ) {
    return `${DEMO_PREFIX}/account/profile`;
  }
  return `${DEMO_PREFIX}/overview`;
}
