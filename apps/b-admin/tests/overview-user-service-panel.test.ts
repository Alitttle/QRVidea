import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  formatOverviewServiceDate,
  resolveOverviewRemainingDays,
  resolveOverviewServiceStatus
} from '../src/pages/overview/utils/user-service-panel.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ko_KR', 'ja_JP'];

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

test('resolveOverviewServiceStatus maps active service statuses', () => {
  assert.deepEqual(resolveOverviewServiceStatus('Y', true), {
    tone: 'active',
    labelKey: 'page_overview.service_status_active'
  });
  assert.deepEqual(resolveOverviewServiceStatus('normal', false), {
    tone: 'active',
    labelKey: 'page_overview.service_status_active'
  });
});

test('resolveOverviewServiceStatus maps disabled and unknown states', () => {
  assert.deepEqual(resolveOverviewServiceStatus('disabled', true), {
    tone: 'inactive',
    labelKey: 'page_overview.service_status_inactive'
  });
  assert.deepEqual(resolveOverviewServiceStatus(undefined, false), {
    tone: 'unknown',
    labelKey: 'page_overview.service_status_unknown'
  });
});

test('formatOverviewServiceDate follows overview language locales', () => {
  assert.equal(
    formatOverviewServiceDate('2026-05-18T00:00:00.000Z', 'zh_CN'),
    '2026/05/18'
  );
  assert.equal(
    formatOverviewServiceDate('2026-05-18T00:00:00.000Z', 'en_US'),
    '05/18/2026'
  );
  assert.equal(formatOverviewServiceDate(null, 'zh_CN'), null);
  assert.equal(formatOverviewServiceDate('not-a-date', 'zh_CN'), null);
});

test('resolveOverviewRemainingDays preserves known, expired, and unknown states', () => {
  assert.deepEqual(resolveOverviewRemainingDays(12), {
    kind: 'available',
    days: 12,
    labelKey: 'page_overview.remaining_days'
  });
  assert.deepEqual(resolveOverviewRemainingDays(-1), {
    kind: 'expired',
    days: 0,
    labelKey: 'page_overview.remaining_days_expired'
  });
  assert.deepEqual(resolveOverviewRemainingDays(undefined), {
    kind: 'unknown',
    days: undefined,
    labelKey: 'page_overview.unknown'
  });
});

test('overview user service panel i18n keys exist in all locales', () => {
  const keyPaths = [
    'page_overview.login_account',
    'page_overview.user_name',
    'page_overview.video_total',
    'page_overview.registered_at',
    'page_overview.service_package',
    'page_overview.service_period',
    'page_overview.upgrade_plan_link',
    'page_overview.remaining_days',
    'page_overview.service_status',
    'page_overview.service_status_active',
    'page_overview.service_status_inactive',
    'page_overview.service_status_unknown',
    'page_overview.service_expiration',
    'page_overview.account_info_action',
    'page_overview.change_password_action',
    'page_overview.remaining_days_expired'
  ];

  for (const locale of localeFiles) {
    const path = join(__dirname, `../src/intl/locales/${locale}.json`);
    const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      unknown
    >;
    for (const keyPath of keyPaths) {
      assert.notEqual(getNestedValue(json, keyPath), keyPath);
    }
  }
});
