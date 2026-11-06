/**
 * Overview package name i18n: every locale must own package_names
 * so Chinese UI does not fall back to Spanish (Estándar / Personal).
 * Run: timeout 60 node --test --test-timeout=10000 tests/overview-package-names-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LOCALE_FILES = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
const CANONICAL_KEYS = [
  '个人版',
  '基础版',
  '免费版',
  '标准版',
  '豪华版',
  'Mexico-Test'
];

const EXPECTED = {
  zh_CN: {
    个人版: '个人版',
    基础版: '基础版',
    免费版: '免费版',
    标准版: '标准版',
    豪华版: '豪华版',
    'Mexico-Test': 'Mexico-Test'
  },
  zh_TW: {
    个人版: '個人版',
    基础版: '基礎版',
    免费版: '免費版',
    标准版: '標準版',
    豪华版: '豪華版',
    'Mexico-Test': 'Mexico-Test'
  },
  en_US: {
    个人版: 'Personal',
    基础版: 'Basic',
    免费版: 'Free',
    标准版: 'Standard',
    豪华版: 'Premium',
    'Mexico-Test': 'Mexico-Test'
  },
  es_ES: {
    个人版: 'Personal',
    基础版: 'Básico',
    免费版: 'Gratis',
    标准版: 'Estándar',
    豪华版: 'Premium',
    'Mexico-Test': 'Mexico-Test'
  },
  ko_KR: {
    个人版: '퍼스널',
    基础版: '베이직',
    免费版: '무료',
    标准版: '스탠다드',
    豪华版: '프리미엄',
    'Mexico-Test': 'Mexico-Test'
  },
  ja_JP: {
    个人版: 'パーソナル',
    基础版: 'ベーシック',
    免费版: '無料版',
    标准版: 'スタンダード',
    豪华版: 'プレミアム',
    'Mexico-Test': 'Mexico-Test'
  }
};

function readLocale(name) {
  return JSON.parse(
    readFileSync(join(__dirname, `../src/intl/locales/${name}.json`), 'utf8')
  );
}

test('every locale maps canonical Chinese package names', () => {
  for (const locale of LOCALE_FILES) {
    const names = readLocale(locale).page_overview?.package_names;
    assert.ok(names, `${locale} missing page_overview.package_names`);
    for (const key of CANONICAL_KEYS) {
      assert.equal(
        names[key],
        EXPECTED[locale][key],
        `${locale} package_names[${key}]`
      );
    }
  }
});

test('zh_CN standard/personal names stay Chinese, not Spanish fallback', () => {
  const names = readLocale('zh_CN').page_overview.package_names;
  assert.equal(names['标准版'], '标准版');
  assert.equal(names['个人版'], '个人版');
  assert.notEqual(names['标准版'], 'Estándar');
  assert.notEqual(names['个人版'], 'Personal');
});
