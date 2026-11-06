/**
 * Watch page must overlay account watermark on all player wraps.
 * Run: node --test --test-timeout=10000 tests/watch-page-watermark.test.js
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('video-watermark is a non-interactive corner overlay', () => {
  const src = readFileSync(
    join(root, 'components/video/video-player/video-watermark.vue'),
    'utf8',
  )
  assert.match(src, /c-video-watermark/)
  assert.match(src, /pointer-events:\s*none/)
  assert.match(src, /c-video-watermark--2/)
})

test('pc iframe mobile and column players mount video-watermark', () => {
  const files = [
    'components/video/video-player/pc-player.vue',
    'components/video/video-player/iframe-player.vue',
    'components/video/video-player/mobile-item/mobile-player-item.vue',
    'pages/column/[id]/play/[vid].vue',
  ]
  for (const file of files) {
    const src = readFileSync(join(root, file), 'utf8')
    assert.match(src, /video-watermark\.vue/, `${file} should import overlay`)
    assert.match(src, /VideoWatermark/, `${file} should render overlay`)
  }
})
