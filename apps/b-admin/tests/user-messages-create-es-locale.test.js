/**
 * Spanish lead-capture form editor chrome must not stay English/Chinese.
 * Run: timeout 45s node --test --test-timeout=10000 tests/user-messages-create-es-locale.test.js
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
  join(__dirname, '../src/pages/user-messages/create.vue'),
  'utf8'
);
const fieldItemSrc = readFileSync(
  join(__dirname, '../src/pages/user-messages/components/form-field-item.vue'),
  'utf8'
);

test('user_messages_create chrome is Spanish, not English stub', () => {
  const c = es.user_messages_create;
  assert.equal(c.section_basic, 'Información básica');
  assert.equal(c.btn_add_field, 'Añadir campo');
  assert.equal(c.btn_save, 'Guardar');
  assert.equal(c.btn_cancel, 'Cancelar');
  assert.equal(c.checkbox_required, 'Obligatorio');
  assert.equal(c.field_type_text, 'Texto');
  assert.equal(c.field_type_textarea, 'Texto largo');
  assert.equal(c.field_type_phone, 'Teléfono');
  assert.equal(c.preview_submit, 'Enviar');
  assert.equal(es.user_messages.route_edit, 'Editar formulario');
  assert.equal(es.user_messages.route_create, 'Nuevo formulario');
  for (const key of [
    'section_basic',
    'btn_add_field',
    'btn_save',
    'field_type_text',
    'preview_submit'
  ]) {
    assert.notEqual(c[key], en.user_messages_create[key]);
  }
});

test('create page localizes stored zh defaults; field item uses i18n placeholders', () => {
  assert.match(createSrc, /localizeFormFields\(tpl\.fields/);
  assert.match(fieldItemSrc, /user_messages_create\.preview_placeholder_input/);
  const previewSrc = readFileSync(
    join(__dirname, '../src/pages/user-messages/components/mobile-preview.vue'),
    'utf8'
  );
  assert.match(
    previewSrc,
    /:text="t\('user_messages_create\.preview_submit'\)"/
  );
  assert.equal(fieldItemSrc.includes('defaultPlaceholder'), true);
  assert.equal(fieldItemSrc.includes('FIELD_TYPE_CONFIG'), false);
});
