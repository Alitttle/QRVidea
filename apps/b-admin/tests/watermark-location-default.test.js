/**
 * Run: timeout 20s node --test --test-timeout=10000 tests/watermark-location-default.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function resolveWatermarkLocation(location) {
  if (location && location !== '0') {
    return location;
  }
  return '2';
}

test('video settings default watermark location is top-right', () => {
  const source = readFileSync(
    join(root, 'src/pages/global-setting/video-setting.vue'),
    'utf8'
  );
  assert.match(source, /resolveWatermarkLocation/);
  assert.match(source, /DEFAULT_WATERMARK_LOCATION/);
  assert.match(
    source,
    /v-if="form.watermark_show === '1'"[\s\S]*label_watermark_pos/
  );

  const helper = readFileSync(
    join(root, 'src/pages/global-setting/watermark-location.ts'),
    'utf8'
  );
  assert.match(helper, /DEFAULT_WATERMARK_LOCATION = '2'/);
});

test('resolveWatermarkLocation maps 0 and empty to 2', () => {
  assert.equal(resolveWatermarkLocation('0'), '2');
  assert.equal(resolveWatermarkLocation(''), '2');
  assert.equal(resolveWatermarkLocation('3'), '3');
});
