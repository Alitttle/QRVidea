import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isZhDefaultFieldLabel,
  isZhDefaultPlaceholder,
  localizeFormField,
  localizeFormFields
} from '../src/pages/user-messages/localize-form-field.ts';

const es = {
  'user_messages_create.field_type_text': 'Texto',
  'user_messages_create.field_type_textarea': 'Texto largo',
  'user_messages_create.field_type_phone': 'Teléfono',
  'user_messages_create.field_type_radio': 'Opción única',
  'user_messages_create.field_type_region': 'Región',
  'user_messages_create.preview_placeholder_input': 'Introduce {label}',
  'user_messages_create.preview_placeholder_region': 'Selecciona la región',
  'user_messages_create.default_option': 'Opción {index}'
};

function t(key: string, params?: Record<string, string | number>): string {
  let out = es[key as keyof typeof es] || key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      out = out.replace(`{${k}}`, String(v));
    }
  }
  return out;
}

test(
  'zh default text field label and placeholder map to locale',
  { timeout: 5000 },
  () => {
    const field = {
      fieldType: 'text',
      fieldLabel: '文本',
      placeholder: '请输入文本'
    };
    assert.equal(isZhDefaultFieldLabel(field), true);
    assert.equal(isZhDefaultPlaceholder(field), true);
    assert.deepEqual(localizeFormField(field, t), {
      fieldType: 'text',
      fieldLabel: 'Texto',
      placeholder: 'Introduce Texto'
    });
  }
);

test('custom labels are kept', { timeout: 5000 }, () => {
  const field = {
    fieldType: 'text',
    fieldLabel: 'Curso',
    placeholder: 'Escribe el curso'
  };
  assert.deepEqual(localizeFormField(field, t), field);
});

test(
  'zh radio options and empty placeholder localize',
  { timeout: 5000 },
  () => {
    const [radio] = localizeFormFields(
      [
        {
          fieldType: 'radio',
          fieldLabel: '单选',
          options: ['选项1', '选项2', 'Custom']
        }
      ],
      t
    );
    assert.equal(radio.fieldLabel, 'Opción única');
    assert.deepEqual(radio.options, ['Opción 1', 'Opción 2', 'Custom']);
  }
);

test('zh region placeholder variants localize', { timeout: 5000 }, () => {
  const a = localizeFormField(
    { fieldType: 'region', fieldLabel: '地域', placeholder: '请选择地址' },
    t
  );
  const b = localizeFormField(
    { fieldType: 'region', fieldLabel: '地域', placeholder: '请选择地区' },
    t
  );
  assert.equal(a.placeholder, 'Selecciona la región');
  assert.equal(b.placeholder, 'Selecciona la región');
});
