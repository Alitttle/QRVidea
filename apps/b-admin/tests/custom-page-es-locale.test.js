/**
 * Spanish custom-page chrome must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/custom-page-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const localesDir = join(__dirname, '../src/intl/locales');

const esES = JSON.parse(readFileSync(join(localesDir, 'es_ES.json'), 'utf8'));
const enUS = JSON.parse(readFileSync(join(localesDir, 'en_US.json'), 'utf8'));
const esPresets = JSON.parse(
  readFileSync(join(localesDir, 'custom_page_presets/packs/es_ES.json'), 'utf8')
);

test('custom_page_editor chrome is Spanish (not English stub)', () => {
  assert.equal(
    esES.custom_page_editor.page_name_placeholder,
    'Nombre de la página'
  );
  assert.equal(esES.custom_page_editor.btn_save, 'Guardar');
  assert.equal(esES.custom_page_editor.btn_publish, 'Publicar');
  assert.equal(
    esES.custom_page_editor.btn_preview_share,
    'Vista previa / Compartir'
  );
  assert.notEqual(
    esES.custom_page_editor.btn_save,
    enUS.custom_page_editor.btn_save
  );
});

test('custom_page_list action labels are Spanish', () => {
  assert.equal(esES.custom_page_list.col_status, 'Estado');
  assert.equal(esES.custom_page_list.edit, 'Editar');
  assert.equal(esES.custom_page_list.delete, 'Eliminar');
});

test('preset sidebar tabs are Spanish', () => {
  const tabs = esPresets.custom_page_presets.tabs;
  assert.equal(tabs.content, 'Cuerpo');
  assert.equal(tabs.title, 'Título');
  assert.equal(tabs.qrcode, 'Código QR');
});

test('common Body preset titles are Spanish', () => {
  const items = esPresets.custom_page_presets.items;
  assert.equal(items.content_01.name, 'Resumen del curso');
  assert.match(
    items.content_02.name,
    /[Tt]emas destacados|[Aa]spectos destacados/
  );
  assert.doesNotMatch(items.content_02.name, /^Topic highlights$/);
});

test('preset HTML body content is Spanish (not English stub)', () => {
  const html = esPresets.custom_page_presets.items.content_01.html;
  assert.match(html, /Resumen del curso/);
  assert.doesNotMatch(html, />\s*Course overview\s*</);
  const videoHtml = esPresets.custom_page_presets.items.video_01.html;
  assert.match(videoHtml, /[Ll]anzamiento|[Nn]uevos productos|primavera/i);
  assert.doesNotMatch(videoHtml, />\s*Spring 2026 new product launch\s*</);
});
