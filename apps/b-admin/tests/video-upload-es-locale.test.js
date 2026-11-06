/**
 * Spanish video upload page locale must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/video-upload-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const localesDir = join(__dirname, '../src/intl/locales');
const es = JSON.parse(readFileSync(join(localesDir, 'es_ES.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(localesDir, 'en_US.json'), 'utf8'));

test('video_upload chrome strings are Spanish', () => {
  const vu = es.video_upload;
  assert.equal(vu.page_title, 'Subir vídeo');
  assert.equal(vu.section_upload_list, 'Cola de subida');
  assert.equal(vu.drag_hint, 'Arrastra archivos aquí o');
  assert.equal(vu.select_file, 'elige archivos');
  assert.equal(vu.col_name, 'Nombre');
  assert.notEqual(vu.page_title, en.video_upload.page_title);
});

test('video_upload has no English stub leftovers for key labels', () => {
  const vu = es.video_upload;
  for (const key of [
    'page_title',
    'label_video_directory',
    'warning_text',
    'section_upload_list',
    'default_category'
  ]) {
    assert.notEqual(vu[key], en.video_upload[key], key);
  }
});

test('video_upload Spanish labels stay compact for the options column', () => {
  const vu = es.video_upload;
  assert.ok(vu.label_courseware_opt.length <= 28, 'courseware label too long');
  assert.ok(vu.label_watermark.length <= 20, 'watermark label too long');
  assert.ok(vu.label_video_directory.length <= 16, 'directory label too long');
});

test('upload options use stacked label/controls layout', () => {
  const pageSrc = readFileSync(
    join(__dirname, '../src/pages/secure-video/upload-video/index.vue'),
    'utf8'
  );
  assert.match(pageSrc, /option-controls/);
  assert.match(pageSrc, /flex-direction:\s*column/);
  assert.match(pageSrc, /max-width:\s*220px/);
});
