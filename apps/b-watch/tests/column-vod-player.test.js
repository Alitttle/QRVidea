/**
 * Column play pages should use kingsway VodPlayer instead of Polyv.
 *
 * Run: node --test --test-timeout=10000 tests/column-vod-player.test.js
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const classicPlayPath = fileURLToPath(
  new URL('../pages/column/[id]/play/[vid].vue', import.meta.url),
)
const swipePlayPath = fileURLToPath(
  new URL('../pages/column/[id]/play/index.vue', import.meta.url),
)

test('column classic play page uses kingsway VodPlayer', async () => {
  const content = await readFile(classicPlayPath, 'utf8')

  assert.match(content, /useColumnVodPlayer/)
  assert.doesNotMatch(content, /window\.polyvPlayer/)
  assert.doesNotMatch(content, /player\.polyv\.net/)
  assert.doesNotMatch(content, /\/images\/pre\.png/)
  assert.match(content, /control-btn__icon/)
  assert.match(content, /\.kwplayer-powered-by[\s\S]*display:\s*none/)
})

test('column swipe play page uses kingsway VodPlayer', async () => {
  const content = await readFile(swipePlayPath, 'utf8')

  assert.match(content, /useColumnVodPlayer/)
  assert.doesNotMatch(content, /window\.polyvPlayer/)
  assert.doesNotMatch(content, /player\.polyv\.net/)
  assert.match(content, /\.kwplayer-control/)
})

test('local dev proxies player marquee validate to the API', async () => {
  const config = await readFile(
    fileURLToPath(new URL('../nuxt.config.ts', import.meta.url)),
    'utf8',
  )
  assert.match(config, /\^\/video\/marquee/)
})

test('column player apiDomain uses NUXT_CLIENT_API_DOMAIN not page origin', async () => {
  const composablePath = fileURLToPath(
    new URL('../composables/useColumnVodPlayer.ts', import.meta.url),
  )
  const content = await readFile(composablePath, 'utf8')

  assert.match(content, /getProjectEnv\('NUXT_CLIENT_API_DOMAIN'\)/)
  assert.doesNotMatch(content, /window\.location\.origin/)
  assert.match(
    content,
    /\$\{apiDomain\}\/vod\/video-no-cache\/\$\{encodeURIComponent\(videoId\)\}\.json/,
  )
})
