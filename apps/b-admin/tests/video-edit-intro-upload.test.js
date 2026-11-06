/**
 * PQYO-22487: video intro editor uploads via /video/cover-upload (no vid),
 * not the China vod PlvImageUpload.imgUpload path.
 * Run: timeout 20s node --test --test-timeout=10000 tests/video-edit-intro-upload.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(
  join(root, 'src/pages/secure-video/video-edit.vue'),
  'utf8'
);
const es = JSON.parse(
  readFileSync(join(root, 'src/intl/locales/es_ES.json'), 'utf8')
);

test('intro editor uses uploadImageApi without vid and without videocc rewrite', () => {
  assert.match(src, /uploadImageApi/);
  assert.match(src, /data:\s*\{\s*\}/);
  assert.doesNotMatch(src, /PlvImageUpload\.imgUpload/);
  assert.doesNotMatch(src, /img\.videocc\.net/);
  assert.doesNotMatch(src, /autoFileSource/);
});

test('upload failure toast is localized and not leftover Chinese', () => {
  assert.match(src, /video_edit\.toast_upload_fail/);
  assert.equal(typeof es.video_edit.toast_upload_fail, 'string');
  assert.doesNotMatch(es.video_edit.toast_upload_fail, /[\u4e00-\u9fff]/);
});
