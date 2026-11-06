/**
 * Watermark replace: 更换 must open the file picker; only PNG is accepted.
 * Run: timeout 20s node --test --test-timeout=10000 tests/watermark-replace.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const settingSrc = readFileSync(
  join(root, 'src/pages/global-setting/video-setting.vue'),
  'utf8'
);
const apiSrc = readFileSync(join(root, 'src/apis/secure-video.ts'), 'utf8');
const es = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/es_ES.json'), 'utf8')
);
const zh = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/zh_CN.json'), 'utf8')
);

test('watermark uploader wires replace click to file picker and PNG accept', () => {
  assert.match(settingSrc, /accept-type="image\/png"/);
  assert.match(settingSrc, /@click-local="openWatermarkFilePicker"/);
  assert.match(settingSrc, /function openWatermarkFilePicker/);
  assert.match(settingSrc, /uploadInput[\s\S]{0,80}\.click\(\)/);
});

test('uploadImageApi rejects non-png watermark before cover-upload', () => {
  assert.match(apiSrc, /imgType === 'watermark'/);
  assert.match(apiSrc, /toast_watermark_png_only/);
});

test('Spanish watermark PNG toast is not Chinese', () => {
  const esVal = es.global_video_setting.toast_watermark_png_only;
  const zhVal = zh.global_video_setting.toast_watermark_png_only;
  assert.equal(typeof esVal, 'string');
  assert.notEqual(esVal, zhVal);
  assert.doesNotMatch(esVal, /[\u4e00-\u9fff]/);
});
