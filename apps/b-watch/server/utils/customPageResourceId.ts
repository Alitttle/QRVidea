/** custom_page 表主键 UUID（与路径中页面 id 段一致） */
const CUSTOM_PAGE_UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i

const INDEX_HTML_RE = /^index\.html?$/i

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/**
 * 从自定义页 URL 解析 custom_page.id。
 * 示例：/custom-page/{userId}/uploadmaterial/custom-page/{uuid}/index.html?entry=qrcode
 */
export function resolveCustomPageResourceId(
  pathname: string,
  search = ''
): string {
  const params = new URLSearchParams(search)
  const fromQuery =
    params.get('customPageId')?.trim() || params.get('pageId')?.trim()
  if (fromQuery) {
    return fromQuery
  }

  const segments = pathname.split('/').filter(Boolean)
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const segment = decodePathSegment(segments[i] || '')
    if (INDEX_HTML_RE.test(segment)) {
      continue
    }
    const match = segment.match(CUSTOM_PAGE_UUID_RE)
    if (match) {
      return match[0]
    }
  }

  return ''
}

/**
 * 从自定义页 URL 解析所属用户 ID。
 * 示例：/custom-page/{userId}/uploadmaterial/custom-page/{uuid}/index.html
 */
export function resolveCustomPageUserId(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean)
  const customPageIndex = segments.findIndex((segment) => segment === 'custom-page')
  if (customPageIndex === -1) {
    return ''
  }
  return decodePathSegment(segments[customPageIndex + 1] || '').trim()
}

/** 注入到低代码页桥接脚本中的同名解析函数（保持与 TS 逻辑一致） */
export function buildResolveCustomPageResourceIdJs(): string {
  return `function resolveCustomPageResourceId(pathname,search){
  var params=new URLSearchParams(search||'');
  var fromQuery=params.get('customPageId')||params.get('pageId');
  if(fromQuery&&String(fromQuery).trim())return String(fromQuery).trim();
  var uuidRe=/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;
  var indexHtmlRe=/^index\\.html?$/i;
  var parts=(pathname||'').split('/').filter(Boolean);
  for(var i=parts.length-1;i>=0;i--){
    var seg=parts[i]||'';
    try{seg=decodeURIComponent(seg)}catch(e){}
    if(indexHtmlRe.test(seg))continue;
    var m=seg.match(uuidRe);
    if(m)return m[0];
  }
  return '';
}`
}
