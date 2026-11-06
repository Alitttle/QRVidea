/**
 * Spanish overview locale: remaining_days interpolation + package name map.
 * Run: timeout 60 node --test --test-timeout=10000 tests/overview-es-locale.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

const esES = JSON.parse(
  readFileSync(join(__dirname, '../src/intl/locales/es_ES.json'), 'utf8')
);

test('es_ES remaining_days uses {days} placeholder', () => {
  assert.match(esES.page_overview.remaining_days, /\{days\}/);
  assert.doesNotMatch(esES.page_overview.remaining_days, /%DAYS%/);
});

test('es_ES maps Chinese package name 个人版 to Personal', () => {
  assert.equal(esES.page_overview.package_names['个人版'], 'Personal');
});

test('es_ES maps Mexico free/standard/premium package names', () => {
  assert.equal(esES.page_overview.package_names['免费版'], 'Gratis');
  assert.equal(esES.page_overview.package_names['标准版'], 'Estándar');
  assert.equal(esES.page_overview.package_names['豪华版'], 'Premium');
});

test('es_ES flow chart legend labels stay short enough for overview layout', () => {
  for (const key of ['flow_used', 'flow_plan', 'flow_temp', 'flow_pack']) {
    const label = esES.chart_usage[key].replace('{value}', '12 GB');
    assert.ok(
      label.length <= 36,
      `${key} legend too long for chart footer: ${label}`
    );
  }
});
