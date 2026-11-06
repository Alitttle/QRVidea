const HOP_BY_HOP_HEADERS = new Set([
  'host',
  'content-length',
  'connection',
  'content-encoding',
])

const CONDITIONAL_REQUEST_HEADERS = new Set([
  'if-none-match',
  'if-modified-since',
  'if-match',
  'if-unmodified-since',
  'if-range',
])

/** 改写后的 HTML 不能沿用素材对象的校验头，否则浏览器 304 会继续展示旧页脚 */
const REWRITTEN_HTML_RESPONSE_HEADERS = new Set([
  'etag',
  'last-modified',
  'age',
  'expires',
  'cache-control',
])

export const CUSTOM_PAGE_HTML_CACHE_CONTROL = 'no-store'

export function isCustomPageHtmlDocument(normalizedPath: string): boolean {
  return /\.html?$/i.test(normalizedPath)
}

export function shouldForwardCustomPageRequestHeader(
  name: string,
  htmlDocument: boolean
): boolean {
  const lower = name.toLowerCase()
  if (HOP_BY_HOP_HEADERS.has(lower)) {
    return false
  }
  if (htmlDocument && CONDITIONAL_REQUEST_HEADERS.has(lower)) {
    return false
  }
  return true
}

export function shouldForwardCustomPageResponseHeader(
  name: string,
  htmlDocument: boolean
): boolean {
  const lower = name.toLowerCase()
  if (HOP_BY_HOP_HEADERS.has(lower)) {
    return false
  }
  if (htmlDocument && REWRITTEN_HTML_RESPONSE_HEADERS.has(lower)) {
    return false
  }
  return true
}
