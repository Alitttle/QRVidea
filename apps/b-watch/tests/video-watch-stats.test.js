/**
 * Run: node --test --test-timeout=10000 tests/video-watch-stats.test.js
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('QR watch layouts render video-watch-stats', () => {
  const pc = readFileSync(join(root, 'views/video-page/pc-layout.vue'), 'utf8')
  const mobile = readFileSync(
    join(root, 'views/video-page/mobile-layout.vue'),
    'utf8',
  )
  const iframe = readFileSync(
    join(root, 'views/video-page/iframe-layout.vue'),
    'utf8',
  )
  assert.match(pc, /video-watch-stats/)
  assert.match(mobile, /video-watch-stats overlay/)
  assert.match(iframe, /video-watch-stats overlay/)
})

test('watch stats component uses initial like/play flags from video detail', () => {
  const source = readFileSync(
    join(root, 'components/video/video-watch-stats.vue'),
    'utf8',
  )
  assert.match(source, /showViewersEnabled/)
  assert.match(source, /showLikesEnabled/)
  assert.match(source, /playCount/)
  assert.match(source, /likeCount/)
  assert.match(source, /viewCount/)
})

test('spanish likeCount copy exists for watch stats', () => {
  const source = readFileSync(join(root, 'composables/useAppI18n.ts'), 'utf8')
  assert.match(source, /likeCount: '\{count\} me gusta'/)
  assert.match(source, /likeCount: '\{count\} likes'/)
})
