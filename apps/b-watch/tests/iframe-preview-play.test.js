/**
 * Admin phone preview embeds the watch page in a small iframe.
 * Play overlay must exist; phone-sized iframe should use mobile layout.
 * Run: node --test --test-timeout=10000 tests/iframe-preview-play.test.js
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('phone-sized iframe uses mobile watch layout instead of iframe-layout', () => {
  const src = readFileSync(join(root, 'views/video-page/index.vue'), 'utf8')
  assert.match(src, /iframe-layout v-if="useIframeWatchLayout"/)
  assert.match(src, /v-else-if="useMobileWatchLayout"/)
  assert.match(
    src,
    /isWebsiteEmbed\.value \|\|\s*\(isIframe\.value && !useMobileWatchLayout\.value\)/,
  )
  assert.match(src, /query\.embed/)
})

test('iframe-player exposes a clickable play overlay', () => {
  const src = readFileSync(
    join(root, 'components/video/video-player/iframe-player.vue'),
    'utf8',
  )
  assert.match(src, /c-iframe-player__play-btn/)
  assert.match(src, /handlePlayClick/)
  assert.match(src, /isMobile\.value/)
  assert.doesNotMatch(src, /if \(isMobile\) \{/)
})
