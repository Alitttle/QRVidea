/**
 * Pre env replaces Standard with Mexico-Test 1 MXN for payment testing.
 *
 * Run: node --test --test-timeout=10000 tests/account-upgrade-pre-mexico-test.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const envPre = path.join(rootDir, '..', 'env', '.env.pre');
const envProd = path.join(rootDir, '..', 'env', '.env.prod');
const plansFile = path.join(
  rootDir,
  '..',
  'src/constants/account-upgrade-plans.ts'
);
const localesDir = path.join(rootDir, '..', 'src/intl/locales');

test('pre env overrides standard plan to Mexico-Test 1 MXN', () => {
  const pre = fs.readFileSync(envPre, 'utf8');
  assert.match(pre, /VITE_ACCOUNT_UPGRADE_STANDARD_PRICE\s*=\s*1/);
  assert.match(pre, /VITE_ACCOUNT_UPGRADE_STANDARD_ORIGINAL_PRICE\s*=\s*1/);
  assert.match(
    pre,
    /VITE_ACCOUNT_UPGRADE_STANDARD_TITLE_KEY\s*=\s*account_upgrade\.plan_mexico_test/
  );
});

test('prod env does not override standard plan pricing', () => {
  const prod = fs.readFileSync(envProd, 'utf8');
  assert.doesNotMatch(prod, /VITE_ACCOUNT_UPGRADE_STANDARD_PRICE/);
  assert.doesNotMatch(prod, /plan_mexico_test/);
});

test('upgrade plans read standard price from env with 1399 fallback', () => {
  const source = fs.readFileSync(plansFile, 'utf8');
  assert.match(source, /VITE_ACCOUNT_UPGRADE_STANDARD_PRICE/);
  assert.match(source, /1399/);
  assert.match(source, /STANDARD_TITLE_KEY/);
});

test('all locales define Mexico-Test plan name', () => {
  const localeFiles = fs
    .readdirSync(localesDir)
    .filter((name) => name.endsWith('.json'));
  assert.equal(localeFiles.length, 6);
  for (const file of localeFiles) {
    const locale = JSON.parse(
      fs.readFileSync(path.join(localesDir, file), 'utf8')
    );
    assert.equal(
      locale.account_upgrade.plan_mexico_test,
      'Mexico-Test',
      `${file} missing plan_mexico_test`
    );
  }
});
