import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  buildResourceCapacityViewModel,
  formatUsagePercent,
  getUsagePercent
} from '../src/pages/overview/utils/resource-capacity.ts';

test('getUsagePercent calculates used over total as a clamped percentage', () => {
  assert.equal(getUsagePercent({ used: 375, total: 1000 }), 37.5);
  assert.equal(getUsagePercent({ used: 1200, total: 1000 }), 100);
  assert.equal(getUsagePercent({ used: -10, total: 1000 }), 0);
  assert.equal(getUsagePercent({ used: 10, total: 0 }), 0);
});

test('formatUsagePercent keeps useful decimals and trims noise', () => {
  assert.equal(formatUsagePercent(37.5), '37.5%');
  assert.equal(formatUsagePercent(33.333), '33.33%');
  assert.equal(formatUsagePercent(80), '80%');
});

test('buildResourceCapacityViewModel preserves main-info formatted usage text', () => {
  const model = buildResourceCapacityViewModel({
    total: 1024,
    used: 512,
    available: 512,
    totalFormat: '1 GB',
    usedFormat: '512 MB',
    availableFormat: '512 MB'
  });

  assert.deepEqual(model, {
    usedFormat: '512 MB',
    totalFormat: '1 GB',
    valueText: '512 MB / 1 GB',
    percent: 50,
    percentText: '50%',
    progressWidth: '50%'
  });
});

test('resource capacity i18n keys exist in all admin locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ja_JP', 'ko_KR'];
  const keys = [
    'resource_capacity',
    'storage_space',
    'capacity_usage_value',
    'no_capacity_data'
  ];
  const chartKeys = ['flow_plan', 'flow_temp', 'flow_pack'];

  localeFiles.forEach((locale) => {
    const filePath = path.resolve(
      process.cwd(),
      'src/intl/locales',
      `${locale}.json`
    );
    const dict = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    keys.forEach((key) => {
      assert.equal(
        typeof dict.page_overview[key],
        'string',
        `${locale} missing page_overview.${key}`
      );
      assert.ok(
        dict.page_overview[key].length > 0,
        `${locale} page_overview.${key} must not be empty`
      );
    });

    chartKeys.forEach((key) => {
      assert.equal(
        typeof dict.chart_usage[key],
        'string',
        `${locale} missing chart_usage.${key}`
      );
    });

    assert.match(
      dict.page_overview.capacity_usage_value,
      /\{used\}/,
      `${locale} capacity_usage_value must keep {used}`
    );
    assert.match(
      dict.page_overview.capacity_usage_value,
      /\{total\}/,
      `${locale} capacity_usage_value must keep {total}`
    );
  });
});
