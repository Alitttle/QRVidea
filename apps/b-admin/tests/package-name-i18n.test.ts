/**
 * Canonical package-name lookup: API may return 标准版 / Estandar / id 124.
 * Run: timeout 60 node --experimental-strip-types --test --test-timeout=10000 tests/package-name-i18n.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canonicalPackageName,
  translatePackageDisplayName
} from '../src/utils/package-name-i18n.ts';

test('canonicalPackageName maps Chinese, Spanish and English aliases', () => {
  assert.equal(canonicalPackageName('标准版'), '标准版');
  assert.equal(canonicalPackageName('Estándar'), '标准版');
  assert.equal(canonicalPackageName('Estandar'), '标准版');
  assert.equal(canonicalPackageName('standard'), '标准版');
  assert.equal(canonicalPackageName('Personal'), '个人版');
  assert.equal(canonicalPackageName('Gratis'), '免费版');
  assert.equal(canonicalPackageName('Premium'), '豪华版');
});

test('canonicalPackageName prefers packagetype id', () => {
  assert.equal(canonicalPackageName('Estandar', 124), '标准版');
  assert.equal(canonicalPackageName(null, 49), '免费版');
  assert.equal(canonicalPackageName(undefined, 118), '豪华版');
  assert.equal(canonicalPackageName('whatever', 10), '个人版');
});

test('translatePackageDisplayName uses locale map, not Spanish fallback raw', () => {
  const zh = (key: string) => {
    const map: Record<string, string> = {
      'page_overview.package_names.标准版': '标准版',
      'page_overview.package_names.个人版': '个人版'
    };
    return map[key] ?? key;
  };
  assert.equal(translatePackageDisplayName(zh, 'Estandar', 124), '标准版');
  assert.equal(translatePackageDisplayName(zh, 'Personal'), '个人版');
  assert.equal(translatePackageDisplayName(zh, '标准版'), '标准版');
});
