/**
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/vod-video-detail-normalize.test.js
 */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { normalizeVodPathSegment } from '../server/utils/vod-video-detail.ts'

describe('normalizeVodPathSegment', () => {
  test('strips trailing .json (case-insensitive)', () => {
    assert.equal(
      normalizeVodPathSegment('ubc91695679a3ec1ee37b8251667460f.json'),
      'ubc91695679a3ec1ee37b8251667460f',
    )
    assert.equal(normalizeVodPathSegment('vid.JSON'), 'vid')
  })

  test('leaves bare video id unchanged', () => {
    assert.equal(
      normalizeVodPathSegment('ubc91695679a3ec1ee37b8251667460f'),
      'ubc91695679a3ec1ee37b8251667460f',
    )
  })
})
