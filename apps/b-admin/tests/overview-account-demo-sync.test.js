import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (relativePath) =>
  readFileSync(join(__dirname, '..', relativePath), 'utf8');

test('logged-in overview reloads and clears stale data when the account changes', () => {
  const overview = read('src/pages/overview/index.vue');
  const watchStats = read(
    'src/pages/overview/composables/useOverviewWatchStats.ts'
  );
  const playbackStats = read(
    'src/pages/overview/composables/useOverviewPlaybackStats.ts'
  );

  assert.match(overview, /const accountIdentity = computed/);
  assert.match(
    overview,
    /watch\(accountIdentity,[\s\S]*?void refreshOverview\(true\)/
  );
  assert.match(overview, /function clearOverviewData\(\)/);
  assert.match(overview, /window\.addEventListener\('overview:refresh'/);
  assert.match(watchStats, /const reset = \(\)/);
  assert.match(playbackStats, /const reset = \(\)/);
});

test('guest overview derives every metric and chart from the current demo state', () => {
  const demo = read('src/pages/solutions/demo.vue');

  assert.match(demo, /const overviewTotals = computed/);
  assert.match(
    demo,
    /videos\.reduce\(\(total, video\) => total \+ Number\(video\.views/
  );
  assert.match(demo, /totals\.conversion/);
  assert.match(demo, /t\('home_page\.demo_sync'\)/);
  assert.match(demo, /page\.views/);
  assert.match(demo, /page\.scans/);
  assert.match(demo, /window\.addEventListener\('storage'/);
  assert.doesNotMatch(demo, /22380|7360|18\.7%/);
});

test('overview navigation refreshes an already-open overview', () => {
  const header = read('src/layout/components/app-header-nav.vue');

  assert.match(
    header,
    /new CustomEvent\('overview:refresh'\)/
  );
  assert.match(header, /targetPath === '\/secure\/overview'/);
  assert.match(header, /targetPath === '\/solutions\/demo\/overview'/);
});
