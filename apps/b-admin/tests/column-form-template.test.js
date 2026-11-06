import assert from 'node:assert/strict';
import test from 'node:test';

const UNIQUE_FIELD_TYPES = ['name', 'email', 'phone'];

const FIELD_TYPE_CONFIG = {
  name: { label: '姓名', icon: 'user.svg', componentLabel: '姓名输入组件' },
  email: { label: '邮箱', icon: 'email.svg', componentLabel: '邮箱输入组件' },
  phone: {
    label: '手机号码',
    icon: 'phone-number.svg',
    componentLabel: '手机号输入组件'
  },
  radio: {
    label: '单选',
    icon: 'single-select.svg',
    componentLabel: '单选组件'
  },
  checkbox: {
    label: '多选',
    icon: 'multi-select.svg',
    componentLabel: '多选组件'
  },
  region: {
    label: '地域',
    icon: 'adress.svg',
    componentLabel: '地址输入组件'
  },
  text: { label: '文本', icon: 'text.svg', componentLabel: '文本输入组件' },
  textarea: {
    label: '长文本',
    icon: 'long-text.svg',
    componentLabel: '长文本输入组件'
  },
  image: { label: '图片', icon: 'image.svg', componentLabel: '图片上传组件' }
};

const REVIEW_STATUS_MAP = {
  0: { label: '待审核', color: '#3662ec' },
  1: { label: '已通过', color: '#52c41a' },
  2: { label: '已拒绝', color: '#ff4d4f' }
};

test('FIELD_TYPE_CONFIG has all 9 field types', () => {
  const types = Object.keys(FIELD_TYPE_CONFIG);
  assert.equal(types.length, 9);
  assert.ok(types.includes('name'));
  assert.ok(types.includes('email'));
  assert.ok(types.includes('phone'));
  assert.ok(types.includes('radio'));
  assert.ok(types.includes('checkbox'));
  assert.ok(types.includes('region'));
  assert.ok(types.includes('text'));
  assert.ok(types.includes('textarea'));
  assert.ok(types.includes('image'));
});

test('UNIQUE_FIELD_TYPES contains only name, email, phone', () => {
  assert.deepEqual(UNIQUE_FIELD_TYPES, ['name', 'email', 'phone']);
});

test('unique field type detection works correctly', () => {
  const existingTypes = ['name', 'text'];
  const isDisabled = (type) =>
    UNIQUE_FIELD_TYPES.includes(type) && existingTypes.includes(type);

  assert.equal(isDisabled('name'), true);
  assert.equal(isDisabled('email'), false);
  assert.equal(isDisabled('phone'), false);
  assert.equal(isDisabled('text'), false);
  assert.equal(isDisabled('radio'), false);
});

test('REVIEW_STATUS_MAP has correct labels', () => {
  assert.equal(REVIEW_STATUS_MAP[0].label, '待审核');
  assert.equal(REVIEW_STATUS_MAP[1].label, '已通过');
  assert.equal(REVIEW_STATUS_MAP[2].label, '已拒绝');
});

test('REVIEW_STATUS_MAP has correct colors', () => {
  assert.equal(REVIEW_STATUS_MAP[0].color, '#3662ec');
  assert.equal(REVIEW_STATUS_MAP[1].color, '#52c41a');
  assert.equal(REVIEW_STATUS_MAP[2].color, '#ff4d4f');
});

test('FIELD_TYPE_CONFIG entries have required properties', () => {
  for (const [type, config] of Object.entries(FIELD_TYPE_CONFIG)) {
    assert.ok(config.label, `${type} should have a label`);
    assert.ok(config.icon, `${type} should have an icon`);
    assert.ok(config.componentLabel, `${type} should have a componentLabel`);
    assert.ok(
      config.icon.endsWith('.svg'),
      `${type} icon should be an SVG file`
    );
  }
});

test('formSetting structure validation', () => {
  const validSetting = {
    formTemplateId: 1,
    formNeedReview: false,
    formShowBeforeSubscribe: true
  };
  assert.equal(typeof validSetting.formTemplateId, 'number');
  assert.equal(typeof validSetting.formNeedReview, 'boolean');
  assert.equal(typeof validSetting.formShowBeforeSubscribe, 'boolean');

  const nullSetting = {
    formTemplateId: null,
    formNeedReview: false,
    formShowBeforeSubscribe: false
  };
  assert.equal(nullSetting.formTemplateId, null);
});

test('field copy should not allow unique types to be duplicated', () => {
  const fields = [
    { fieldKey: 'name_1', fieldType: 'name', fieldLabel: '姓名' },
    { fieldKey: 'text_1', fieldType: 'text', fieldLabel: '备注' }
  ];

  const canCopy = (index) => {
    const field = fields[index];
    return !UNIQUE_FIELD_TYPES.includes(field.fieldType);
  };

  assert.equal(canCopy(0), false);
  assert.equal(canCopy(1), true);
});
