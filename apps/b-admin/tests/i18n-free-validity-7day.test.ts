import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadLocale(name: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test(
  'upgrade page and plan feature compare free validity copy uses 7 days',
  { timeout: 8000 },
  () => {
    const zh = loadLocale('zh_CN');
    assert.equal(getNestedValue(zh, 'account_upgrade.per_quarter'), '/7天');
    assert.match(
      getNestedValue(zh, 'account_upgrade.lbl_validity_value'),
      /7天/
    );
    assert.match(
      getNestedValue(zh, 'account_upgrade.popovers.free_validity'),
      /7天/
    );
    assert.doesNotMatch(
      getNestedValue(zh, 'account_upgrade.popovers.free_validity'),
      /3个月/
    );
    assert.match(
      getNestedValue(zh, 'plan_compare.plans.free.footer_note_html'),
      /即日起/
    );
    assert.match(
      getNestedValue(zh, 'plan_compare.plans.free.footer_note_html'),
      /7天/
    );
    assert.doesNotMatch(
      getNestedValue(zh, 'plan_compare.plans.free.footer_note_html'),
      /2024年7月/
    );
    assert.match(
      getNestedValue(zh, 'plan_compare.plans.free.traffic_cuplayer_html'),
      /有效期：7天/
    );

    const en = loadLocale('en_US');
    assert.equal(getNestedValue(en, 'account_upgrade.per_quarter'), '/7 days');
    assert.match(
      getNestedValue(en, 'plan_compare.plans.free.footer_note_html'),
      /7-day validity/
    );

    const comparePath = join(
      __dirname,
      '../src/intl/locales/plan_feature_compare/packs/zh_CN.json'
    );
    const compare = JSON.parse(readFileSync(comparePath, 'utf8'));
    assert.equal(
      getNestedValue(compare, 'plan_feature_compare.plans.free.price'),
      '¥0元/7天'
    );
    assert.equal(
      getNestedValue(compare, 'plan_feature_compare.values.traffic.free'),
      '12G/月 (7天有效期)'
    );
    assert.equal(
      getNestedValue(compare, 'plan_feature_compare.values.total_traffic.free'),
      '12G/7天流量'
    );
    assert.doesNotMatch(
      getNestedValue(compare, 'plan_feature_compare.plans.free.price'),
      /3个月/
    );
    assert.doesNotMatch(
      getNestedValue(compare, 'plan_feature_compare.values.total_traffic.free'),
      /36G/
    );
  }
);
