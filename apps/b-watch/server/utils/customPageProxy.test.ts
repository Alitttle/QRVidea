import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))

function normalizeCustomPagePath(pathParam: string | string[] | undefined): string {
  if (Array.isArray(pathParam)) {
    return pathParam
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/')
  }
  if (typeof pathParam === 'string' && pathParam.length > 0) {
    return pathParam
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/')
  }
  return ''
}

test('normalizeCustomPagePath encodes path segments', () => {
  assert.equal(
    normalizeCustomPagePath(['a b', 'custom-page', 'index.html']),
    'a%20b/custom-page/index.html'
  )
})

test('customPageBridgeScript uses column redirect instead of wechat auth', () => {
  const source = readFileSync(join(dir, 'customPageBridgeScript.ts'), 'utf8')
  assert.match(source, /toColumnPage/)
  assert.match(source, /guest_viewer_id/)
  assert.doesNotMatch(source, /auth\/wechat/)
  assert.doesNotMatch(source, /watch-visit/)
})

test('customPageProxy injects bridge script before body close', () => {
  const source = readFileSync(join(dir, 'customPageProxy.ts'), 'utf8')
  assert.match(source, /injectBridgeScriptToHtml/)
  assert.match(source, /<\/body>/i)
})

test('published custom pages receive responsive width and mobile spacing styles', () => {
  const source = readFileSync(join(dir, 'customPageProxy.ts'), 'utf8')
  assert.match(source, /CUSTOM_PAGE_RESPONSIVE_STYLES/)
  assert.match(source, /width: min\(100%, 960px\)/)
  assert.match(source, /@media \(max-width: 640px\)/)
})

test('custom-page route proxies Mexico material CDN from runtime config', () => {
  const source = readFileSync(join(dir, '../routes/custom-page/[...path].ts'), 'utf8')
  assert.match(source, /resolveCustomPageProxyOrigin/)
  assert.match(source, /materialCdnBase/)
  assert.match(source, /shouldForwardCustomPageRequestHeader/)
  assert.match(source, /CUSTOM_PAGE_HTML_CACHE_CONTROL/)
  assert.match(source, /injectResponsiveStylesToHtml/)
  assert.doesNotMatch(source, /material\.cuplayer\.net/)
  assert.doesNotMatch(source, /test-material\.cuplayer\.net/)
})

test('html custom page drops cache validators so footer injection is not skipped', async () => {
  const {
    CUSTOM_PAGE_HTML_CACHE_CONTROL,
    isCustomPageHtmlDocument,
    shouldForwardCustomPageRequestHeader,
    shouldForwardCustomPageResponseHeader,
  } = await import('./customPageHtmlCache.ts')

  assert.equal(
    isCustomPageHtmlDocument(
      'sf472ab8b6/uploadmaterial/custom-page/473385f1-f2a5-4bca-b633-26cf1aaea311/index.html'
    ),
    true
  )
  assert.equal(isCustomPageHtmlDocument('sf472ab8b6/uploadmaterial/app.js'), false)
  assert.equal(shouldForwardCustomPageRequestHeader('if-none-match', true), false)
  assert.equal(shouldForwardCustomPageRequestHeader('if-modified-since', true), false)
  assert.equal(shouldForwardCustomPageRequestHeader('accept', true), true)
  assert.equal(shouldForwardCustomPageRequestHeader('if-none-match', false), true)
  assert.equal(shouldForwardCustomPageResponseHeader('etag', true), false)
  assert.equal(shouldForwardCustomPageResponseHeader('cache-control', true), false)
  assert.equal(shouldForwardCustomPageResponseHeader('content-type', true), true)
  assert.equal(shouldForwardCustomPageResponseHeader('etag', false), true)
  assert.equal(CUSTOM_PAGE_HTML_CACHE_CONTROL, 'no-store')
})
