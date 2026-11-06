/**
 * Spanish user tags page locale must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/user-tags-es-locale.test.js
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

test('user_tags_page chrome strings are Spanish', () => {
  const ut = es.user_tags_page;
  assert.equal(ut.title, 'Etiquetas de usuario');
  assert.equal(ut.new_tag, 'Nueva etiqueta');
  assert.equal(ut.rename, 'Renombrar');
  assert.equal(ut.delete, 'Eliminar');
  assert.notEqual(ut.title, en.user_tags_page.title);
});

test('user_tags_page has no English stub leftovers for key labels', () => {
  const ut = es.user_tags_page;
  for (const key of [
    'title',
    'search_placeholder',
    'new_tag',
    'col_name',
    'col_viewer_count',
    'col_actions',
    'dialog_rename_title',
    'dialog_create_title',
    'placeholder_name',
    'confirm_delete_simple'
  ]) {
    assert.notEqual(ut[key], en.user_tags_page[key], key);
  }
});
