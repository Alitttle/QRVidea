/**
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/parse-wxh-resolution.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseWxHResolution,
  resolutionAspectPair
} from '../src/tools/parse-wxh-resolution.ts';

test('parseWxHResolution reads WxH', () => {
  assert.deepEqual(parseWxHResolution('1080x1920'), { w: 1080, h: 1920 });
  assert.deepEqual(parseWxHResolution('1920X1080'), { w: 1920, h: 1080 });
  assert.deepEqual(parseWxHResolution(' 720 × 1280 '), { w: 720, h: 1280 });
  assert.equal(parseWxHResolution(''), null);
  assert.equal(parseWxHResolution('abc'), null);
});

test('resolutionAspectPair falls back to 16/9', () => {
  assert.deepEqual(resolutionAspectPair('1080x1920'), { w: 1080, h: 1920 });
  assert.deepEqual(resolutionAspectPair(undefined), { w: 16, h: 9 });
});
