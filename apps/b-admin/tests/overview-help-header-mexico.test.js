/**
 * Mexico overview: help tutorial cards should be removed.
 *
 * Run: node --test --test-timeout=10000 tests/overview-help-header-mexico.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const overviewPageFile = path.join(
  process.cwd(),
  'src/pages/overview/index.vue'
);

test('overview page omits help tutorial section for Mexico', () => {
  const src = fs.readFileSync(overviewPageFile, 'utf8');
  assert.doesNotMatch(src, /OverviewHelpSection/);
  assert.doesNotMatch(src, /page_overview\.help_title/);
  assert.doesNotMatch(src, /page_overview\.more/);
  assert.doesNotMatch(src, /overview-content-help/);
  assert.doesNotMatch(src, /help-item-container/);
  assert.doesNotMatch(src, /help_single_video/);
  assert.doesNotMatch(src, /ico_cb_01/);
});
