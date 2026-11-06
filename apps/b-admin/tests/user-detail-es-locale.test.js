/**
 * Spanish user detail page locale must not stay as English stubs.
 * Run: timeout 60s node --test --test-timeout=10000 tests/user-detail-es-locale.test.js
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
  join(__dirname, '../src/pages/user/user-detail.vue'),
  'utf8'
);

test('user_detail_page chrome strings are Spanish', () => {
  const ud = es.user_detail_page;
  assert.equal(ud.crumb_user_list, 'Lista de usuarios');
  assert.equal(ud.crumb_user_detail, 'Detalles del usuario');
  assert.equal(ud.no_tags, 'Sin etiquetas');
  assert.equal(ud.label_user_id, 'ID de usuario');
  assert.equal(ud.btn_copy, 'Copiar');
  assert.equal(ud.label_phone, 'Teléfono');
  assert.equal(ud.label_first_login, 'Primer inicio de sesión');
  assert.equal(ud.guest_nickname, 'Invitado');
  assert.equal(ud.empty, 'Sin datos');
  assert.equal(ud.tab_subscription, 'Suscripciones');
  assert.equal(ud.tab_collection, 'Registros de captación');
  assert.equal(ud.col_actions, 'Acciones');
});

test('user_detail_page has no English stub leftovers', () => {
  const ud = es.user_detail_page;
  for (const key of Object.keys(en.user_detail_page)) {
    assert.ok(key in ud, `missing es key ${key}`);
    assert.notEqual(ud[key], en.user_detail_page[key], key);
  }
});

test('user_detail_page keys exist in all locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
  const keys = Object.keys(en.user_detail_page);
  for (const loc of localeFiles) {
    const pack = JSON.parse(
      readFileSync(join(localesDir, `${loc}.json`), 'utf8')
    );
    for (const key of keys) {
      assert.equal(
        typeof pack.user_detail_page[key],
        'string',
        `${loc}.user_detail_page.${key}`
      );
    }
  }
});

test('user-detail.vue uses i18n and localized guest nickname', () => {
  assert.match(pageSrc, /user_detail_page\.crumb_user_list/);
  assert.match(pageSrc, /user_detail_page\.empty/);
  assert.match(pageSrc, /displayViewerNickname/);
  assert.match(pageSrc, /displayNickname/);
  assert.doesNotMatch(pageSrc, /User list/);
  assert.doesNotMatch(pageSrc, /User details/);
  assert.doesNotMatch(pageSrc, />\s*游客\s*</);
});
