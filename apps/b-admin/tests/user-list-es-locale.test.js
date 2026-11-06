/**
 * Spanish user list page locale must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/user-list-es-locale.test.js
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

test('user_list chrome strings are Spanish', () => {
  const ul = es.user_list;
  assert.equal(ul.title, 'Lista de usuarios');
  assert.equal(ul.add_user, 'Añadir usuario');
  assert.equal(ul.batch_import, 'Importación masiva');
  assert.equal(ul.col_actions, 'Acciones');
  assert.equal(es.breadcrumb.users_short, 'Usuarios');
  assert.notEqual(ul.title, en.user_list.title);
});

test('user_list has no English stub leftovers for key labels', () => {
  const ul = es.user_list;
  for (const key of [
    'title',
    'label_nickname',
    'search_placeholder',
    'label_tags',
    'add_user',
    'batch_import',
    'col_user_info',
    'col_first_login',
    'col_phone',
    'col_activated',
    'col_access',
    'restrict_access',
    'add_user_dialog_title',
    'import_dialog_title'
  ]) {
    assert.notEqual(ul[key], en.user_list[key], key);
  }
});
