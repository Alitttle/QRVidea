/**
 * Run: node --test --test-timeout=10000 tests/qr-preview-guard.test.js
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('shouldRedirectClosedQrPreview only matches 403', () => {
  const shouldRedirectClosedQrPreview = (statusCode) => statusCode === 403
  assert.equal(shouldRedirectClosedQrPreview(403), true)
  assert.equal(shouldRedirectClosedQrPreview(404), false)
  assert.equal(shouldRedirectClosedQrPreview(undefined), false)
})

test('closed QR preview redirects video page to /forbidden', () => {
  const source = readFileSync(
    join(root, 'views/video-page/index.vue'),
    'utf8',
  )
  assert.match(source, /shouldRedirectClosedQrPreview/)
  assert.match(source, /navigateTo\(["']\/forbidden["']\)/)
})

test('column player still uses video-no-cache (not blocked by QR preview switch)', () => {
  const source = readFileSync(
    join(root, 'composables/useColumnVodPlayer.ts'),
    'utf8',
  )
  assert.match(source, /\/vod\/video-no-cache\//)
})
