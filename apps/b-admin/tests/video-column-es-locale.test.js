/**
 * Spanish video column list/create/detail chrome must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/video-column-es-locale.test.js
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
const createSrc = readFileSync(
  join(__dirname, '../src/pages/video-column/create.vue'),
  'utf8'
);

test('video_column_page list chrome is Spanish', () => {
  const p = es.video_column_page;
  assert.equal(p.title, 'Gestión de columnas');
  assert.equal(p.create, 'Crear columna');
  assert.equal(p.empty_tips_title, 'Sobre esta función:');
  assert.equal(p.search_placeholder, 'Buscar por nombre de columna');
  assert.notEqual(p.title, en.video_column_page.title);
  assert.notEqual(p.create, en.video_column_page.create);
});

test('video_column_create form chrome is Spanish', () => {
  const c = es.video_column_create;
  assert.equal(c.route_new, 'Nueva columna');
  assert.equal(c.section_info, 'Datos de la columna');
  assert.equal(c.field_name, 'Nombre');
  assert.equal(c.field_intro, 'Descripción corta');
  assert.equal(c.field_cover, 'Portada');
  assert.equal(c.field_desc, 'Descripción');
  assert.equal(c.btn_save, 'Guardar');
  for (const key of [
    'route_new',
    'section_info',
    'field_name',
    'field_intro',
    'field_cover',
    'field_desc',
    'btn_save'
  ]) {
    assert.notEqual(c[key], en.video_column_create[key], key);
  }
});

test('video_column_edit_page detail chrome is Spanish', () => {
  const e = es.video_column_edit_page;
  assert.equal(e.section_stats, 'Estadísticas');
  assert.equal(e.section_content, 'Contenido de la columna');
  assert.equal(e.tab_content, 'Contenido');
  assert.equal(e.btn_add_video, 'Añadir vídeo');
  assert.notEqual(e.section_stats, en.video_column_edit_page.section_stats);
});

test('create form label-width fits Spanish labels', () => {
  assert.match(createSrc, /label-width="160px"/);
});
