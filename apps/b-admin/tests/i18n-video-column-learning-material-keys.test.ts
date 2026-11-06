/**
 * PQYO-23574：后台「专栏学习资料」i18n 词条验收测试（5 语言齐全，node:test）。
 *
 * 契约来源：docs/execution-plan.md §5.5（词条清单与中文基准文案）+ §7.2 必写用例
 * + 根 CONTEXT.md D6（tab 规格）/ D11（删除引用弹层）。
 *
 * 计划把 `col_learning_material_*` / `learning_material_sort_*` /
 * `learning_material_remove_confirm_*` 写成通配前缀（未钉死全名），故：
 * - 显式点名的 key 逐个断言存在且非空 + zh_CN 精确值；
 * - 通配前缀断言「至少存在一个该前缀 key（zh_CN 语义可用）」。
 * 模式沿用 tests/i18n-video-column-anti-record-keys.test.ts。
 * 实现落地前为红。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALES = ['zh_CN', 'en_US', 'zh_TW', 'ja_JP', 'ko_KR'] as const;
type Locale = (typeof LOCALES)[number];

/** 计划 §5.5 显式点名的 key（跨块全局查找，避免块归属误判） */
const EXPLICIT_KEYS = [
  'tab_learning_material',
  'learning_material_enabled_label',
  'learning_material_empty',
  'btn_add_learning_material',
  'learning_material_save_failed',
  'delete_referenced_title',
  'delete_referenced_desc',
  'delete_referenced_force',
  'delete_referenced_cancel',
  'delete_referenced_more'
] as const;

/** 计划写成通配的前缀（至少一个 key） */
const PREFIX_KEYS = [
  'col_learning_material_',
  'learning_material_sort_',
  'learning_material_remove_confirm_'
] as const;

const ZH_EXPECTED: Record<string, string> = {
  tab_learning_material: '学习资料',
  learning_material_enabled_label: '在观看页展示学习资料',
  learning_material_empty: '暂未添加学习资料',
  btn_add_learning_material: '添加学习资料',
  delete_referenced_title: '该素材已被专栏引用',
  delete_referenced_force: '强制删除'
};

function loadLocale(locale: Locale): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

/** 收集某个语言包里所有块下的 key → 值（key 名唯一，跨块查找即可） */
function flattenStrings(
  node: unknown,
  out: Record<string, string> = {}
): Record<string, string> {
  if (!node || typeof node !== 'object') return out;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (typeof value === 'string') {
      if (!(key in out)) out[key] = value;
    } else if (value && typeof value === 'object') {
      flattenStrings(value, out);
    }
  }
  return out;
}

function allStringKeys(locale: Locale): Record<string, string> {
  return flattenStrings(loadLocale(locale));
}

test('§5.5 显式点名 key 在 5 个语言包中都存在且非空', () => {
  for (const locale of LOCALES) {
    const strings = allStringKeys(locale);
    for (const key of EXPLICIT_KEYS) {
      const value = strings[key];
      assert.equal(typeof value, 'string', `${locale} 缺少词条 ${key}`);
      assert.ok((value as string).trim().length > 0, `${locale}.${key} 为空串`);
    }
  }
});

test('§5.5 通配前缀 key 在 5 个语言包中至少各有一个', () => {
  for (const locale of LOCALES) {
    const keys = Object.keys(allStringKeys(locale));
    for (const prefix of PREFIX_KEYS) {
      assert.ok(
        keys.some((k) => k.startsWith(prefix)),
        `${locale} 缺少 ${prefix}* 词条`
      );
    }
  }
});

test('zh_CN 显式 key 文案与计划基准一致', () => {
  const strings = allStringKeys('zh_CN');
  for (const [key, expected] of Object.entries(ZH_EXPECTED)) {
    assert.equal(strings[key], expected, `zh_CN.${key}`);
  }
});

test('zh_CN 失效标签语义 = 已失效（D11）', () => {
  const strings = allStringKeys('zh_CN');
  const invalidKey = Object.keys(strings).find(
    (k) => k.startsWith('col_learning_material_') && /invalid/i.test(k)
  );
  assert.ok(invalidKey, '应有 col_learning_material_*invalid* 词条');
  assert.match(String(strings[invalidKey]), /已失效/);
});

test('zh_CN 删除引用弹层语义含「专栏」与「学习资料」', () => {
  const strings = allStringKeys('zh_CN');
  assert.match(String(strings.delete_referenced_desc), /专栏/);
  assert.match(String(strings.delete_referenced_desc), /学习资料/);
  assert.match(String(strings.delete_referenced_more), /专栏/);
});

test('开关成功回执词条在 5 个语言包中都存在且非空（打开成功 / 关闭成功）', () => {
  const keys = [
    'learning_material_enabled_on_ok',
    'learning_material_enabled_off_ok'
  ] as const;

  for (const locale of LOCALES) {
    const strings = allStringKeys(locale);
    for (const key of keys) {
      const value = strings[key];
      assert.equal(typeof value, 'string', `${locale} 缺少词条 ${key}`);
      assert.ok((value as string).trim().length > 0, `${locale}.${key} 为空串`);
    }
  }

  const zh = allStringKeys('zh_CN');
  assert.equal(zh.learning_material_enabled_on_ok, '打开成功');
  assert.equal(zh.learning_material_enabled_off_ok, '关闭成功');
});

test('既有 material_page / video_column_edit_page 词条零回归（抽样）', () => {
  const json = loadLocale('zh_CN') as Record<string, Record<string, string>>;
  const editBlock = json.video_column_edit_page ?? {};
  const materialBlock = json.material_page ?? {};
  assert.equal(editBlock['tab_content'], '内容管理');
  assert.equal(editBlock['tab_collection'], '采集记录');
  assert.equal(editBlock['btn_add_video'], '添加视频');
  assert.ok(materialBlock['col_actions'], 'material_page.col_actions 保留');
});
