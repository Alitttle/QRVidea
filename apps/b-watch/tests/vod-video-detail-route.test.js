/**
 * Run: node --test --test-timeout=10000 tests/vod-video-detail-route.test.js
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('normalizeVodRouteParam strips trailing .json from route params', () => {
  const source = readFileSync(
    join(root, 'server/utils/vod-video-detail.ts'),
    'utf8',
  )
  assert.match(source, /export function normalizeVodRouteParam/)
  assert.match(source, /\.json\$\/i/)

  const normalizeVodRouteParam = (param) => (param || '').replace(/\.json$/i, '')
  assert.equal(
    normalizeVodRouteParam('qf407d1e3547c79c070327eba8718be4.json'),
    'qf407d1e3547c79c070327eba8718be4',
  )
  assert.equal(
    normalizeVodRouteParam('qf407d1e3547c79c070327eba8718be4'),
    'qf407d1e3547c79c070327eba8718be4',
  )
  assert.equal(normalizeVodRouteParam('en.json'), 'en')
  assert.equal(normalizeVodRouteParam(''), '')
})

test('video-no-cache routes normalize videoId before upstream fetch', () => {
  for (const rel of [
    'server/routes/vod/video-no-cache/[videoId].get.ts',
    'server/routes/vod/video-no-cache/[videoId]/[lang].get.ts',
  ]) {
    const source = readFileSync(join(root, rel), 'utf8')
    assert.match(source, /normalizeVodRouteParam/, rel)
    assert.match(source, /Promise<VideoDetailResponse>/, rel)
  }
})

test('video-no-cache routes keep the upstream password flag', () => {
  for (const rel of [
    'server/routes/vod/video-no-cache/[videoId].get.ts',
    'server/routes/vod/video-no-cache/[videoId]/[lang].get.ts',
  ]) {
    const source = readFileSync(join(root, rel), 'utf8')
    assert.doesNotMatch(source, /sanitizeVerifiedVideoDetailResponse/, rel)
  }
})

test('vod player proxy answers cross-origin preflight', () => {
  const source = readFileSync(
    join(root, 'server/middleware/vod-cors.ts'),
    'utf8',
  )
  assert.match(source, /\/vod\/video\/verify-password/)
  assert.match(source, /\/vod\/video-no-cache\//)
  assert.match(source, /Access-Control-Allow-Origin/)
  assert.match(source, /event\.method === 'OPTIONS'/)
})

test('fetchRemoteVideoDetail builds single .json suffix after normalize', () => {
  const source = readFileSync(
    join(root, 'server/utils/vod-video-detail.ts'),
    'utf8',
  )
  assert.match(source, /normalizedVideoId/)
  assert.doesNotMatch(source, /\$\{videoId\}\$\{suffix\}/)
  assert.match(
    source,
    /\$\{serviceApiDomain\}\$\{basePath\}\/\$\{normalizedVideoId\}\.json/,
  )
  assert.match(source, /: Promise<VideoDetailResponse>/)
})
