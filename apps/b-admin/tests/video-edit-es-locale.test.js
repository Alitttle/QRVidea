/**
 * Spanish video edit content page must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/video-edit-es-locale.test.js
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
const pageSrc = readFileSync(
  join(__dirname, '../src/pages/secure-video/video-edit.vue'),
  'utf8'
);

test('video_edit chrome strings are Spanish', () => {
  const ve = es.video_edit;
  assert.equal(ve.page_title, 'Editar contenido');
  assert.equal(ve.field_title, 'Título del vídeo');
  assert.equal(ve.field_intro, 'Introducción del vídeo');
  assert.equal(ve.field_logo, 'Icono del vídeo');
  assert.equal(ve.field_initial_plays, 'Reproducciones iniciales');
  assert.equal(ve.field_initial_likes, 'Me gusta iniciales');
  assert.equal(ve.field_related_doc, 'Documento asociado');
  assert.equal(ve.btn_save, 'Guardar');
  assert.equal(ve.btn_clear, 'Borrar');
});

test('video_edit has no English stub leftovers for key labels', () => {
  const ve = es.video_edit;
  for (const key of [
    'page_title',
    'field_title',
    'field_intro',
    'field_logo',
    'field_initial_plays',
    'field_initial_likes',
    'btn_save',
    'field_related_doc'
  ]) {
    assert.notEqual(ve[key], en.video_edit[key], key);
  }
});

test('video-edit.vue uses i18n for related document (no hardcoded 关联文档)', () => {
  assert.match(pageSrc, /video_edit\.field_related_doc/);
  assert.match(pageSrc, /video_edit\.btn_clear/);
  assert.doesNotMatch(pageSrc, /关联文档/);
  assert.doesNotMatch(pageSrc, />\s*清除\s*</);
});
