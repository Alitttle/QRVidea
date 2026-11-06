import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  ACCOUNT_UPGRADE_CURRENCY_CODE,
  formatAccountUpgradeAmount
} from '../src/utils/account-upgrade-currency.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

function readLocale(locale: string): Record<string, unknown> {
  const path = join(__dirname, `../src/intl/locales/${locale}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function getAccountUpgrade(locale: string): Record<string, string> {
  const json = readLocale(locale);
  return json.account_upgrade as Record<string, string>;
}

test('formatAccountUpgradeAmount groups MXN amounts', { timeout: 8000 }, () => {
  assert.equal(formatAccountUpgradeAmount(1399), '1,399');
  assert.equal(formatAccountUpgradeAmount(3999), '3,999');
  assert.equal(ACCOUNT_UPGRADE_CURRENCY_CODE, 'MXN');
});

const ACCOUNT_UPGRADE_LOCALES = [
  'es_ES',
  'en_US',
  'zh_CN',
  'zh_TW',
  'ja_JP',
  'ko_KR'
] as const;

test(
  'all locales show MX$ and MXN for upgrade pricing',
  { timeout: 8000 },
  () => {
    for (const locale of ACCOUNT_UPGRADE_LOCALES) {
      const upgrade = getAccountUpgrade(locale);
      assert.equal(upgrade.currency_symbol, 'MX$');
      assert.equal(upgrade.original_price, 'MX$ {amount}');
      assert.match(upgrade.per_year, /MXN$/);
      assert.doesNotMatch(upgrade.original_price, /元|¥|위안/);
      assert.doesNotMatch(upgrade.currency_symbol, /^\$$/);
    }
  }
);
