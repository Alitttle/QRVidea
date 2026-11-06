/**
 * Spanish content-category / pick-link dialog must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/user-video-category-es-locale.test.js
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
const zh = JSON.parse(readFileSync(join(localesDir, 'zh_CN.json'), 'utf8'));

test('pick-link dialog chrome is Spanish, not English stub', () => {
  const cat = es.user_video_category;
  assert.equal(cat.pick_link_title, 'Seleccionar destino del enlace');
  assert.equal(cat.add_video, 'Añadir video');
  assert.equal(cat.search_video_placeholder, 'Buscar título de video');
  assert.equal(cat.cancel, 'Cancelar');
  assert.equal(cat.btn_clear, 'Borrar');
  assert.equal(cat.confirm, 'Aceptar');
  assert.notEqual(cat.pick_link_title, en.user_video_category.pick_link_title);
  assert.notEqual(cat.pick_link_title, zh.user_video_category.pick_link_title);
});

test('material pick-link hint is Spanish', () => {
  const hint = es.user_video_category.pick_link_hint_material_with_form;
  assert.match(hint, /Selecciona un video/);
  assert.match(hint, /destino del enlace/);
  assert.notEqual(
    hint,
    en.user_video_category.pick_link_hint_material_with_form
  );
  assert.doesNotMatch(hint, /^Select a video/);
});

test('content category page chrome is Spanish', () => {
  assert.equal(es.user_video_category.page_title, 'Clasificación de contenido');
  assert.equal(es.user_video_category.add_content, 'Añadir contenido');
  assert.notEqual(
    es.user_video_category.page_title,
    en.user_video_category.page_title
  );
});
