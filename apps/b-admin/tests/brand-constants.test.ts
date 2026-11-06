/**
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/brand-constants.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  BRAND_FOOTER_TEXT,
  BRAND_LOGO_URL,
  BRAND_NAME
} from '../src/constants/brand.ts';

test('brand constants expose QRVeo identity', () => {
  assert.equal(BRAND_NAME, 'QRVeo');
  assert.equal(BRAND_LOGO_URL, '/images/image.png');
  assert.equal(BRAND_FOOTER_TEXT, 'QRVeo 提供技术支持');
});
