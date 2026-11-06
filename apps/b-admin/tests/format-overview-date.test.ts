/**
 * PQYO-22480: overview dates should be locale + browser timezone readable strings.
 *
 * Run: timeout 20s node --experimental-strip-types --test --test-timeout=10000 tests/format-overview-date.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { formatOverviewDate } from '../src/utils/format-overview-date.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('formats ISO UTC into a locale date, not the raw ISO string', () => {
  const iso = '2026-08-07T07:36:50.526Z';
  const es = formatOverviewDate(iso, 'es-ES');
  assert.notEqual(es, iso);
  assert.match(es, /2026/);
  assert.doesNotMatch(es, /T07:36/);
});

test('empty and invalid values do not throw', () => {
  assert.equal(formatOverviewDate(''), '');
  assert.equal(formatOverviewDate(null), '');
  assert.equal(formatOverviewDate('not-a-date'), 'not-a-date');
});

test('overview page formats registered_at with the locale service formatter', () => {
  const src = readFileSync(
    join(
      __dirname,
      '../src/pages/overview/components/OverviewAccountPanel.vue'
    ),
    'utf8'
  );
  assert.match(src, /formatOverviewServiceDate/);
  assert.match(src, /createdTime/);
  assert.doesNotMatch(
    src,
    /\{\{\s*userInfoStore\.userInfo\?\.createdTime\s*\}\}/
  );
});
