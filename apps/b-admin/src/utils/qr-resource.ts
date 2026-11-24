export function qrResource(url: string): { host: string; pageType: string; resourceId: string } | null {
  let target: URL;
  try { target = new URL(url, 'https://qrveo.invalid'); } catch { return null; }
  if (!['http:', 'https:'].includes(target.protocol)) return null;
  let path: string;
  try { path = decodeURIComponent(target.pathname); } catch { return null; }
  let pageType = '';
  let resourceId = '';
  if (/\/front\/video\/(view|preview)$/.test(path)) {
    pageType = 'video'; resourceId = target.searchParams.get('vid') || '';
  } else if (/\/videos\/[^/]+$/.test(path)) {
    pageType = 'video'; resourceId = path.split('/').pop() || '';
  } else if (path.includes('/custom-page/')) {
    pageType = 'custom_page';
    resourceId = target.searchParams.get('customPageId') || target.searchParams.get('pageId') || path.match(/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i)?.[0] || '';
  } else if (/\/album\//.test(path)) {
    pageType = 'album'; resourceId = target.searchParams.get('albumId') || '';
  } else {
    const match = path.match(/\/(material|column)\/([^/]+)/);
    if (match) { pageType = match[1]; resourceId = match[2]; }
  }
  if (pageType === 'video') resourceId = resourceId.split('_')[0];
  return pageType && resourceId ? { host: target.host, pageType, resourceId } : null;
}
