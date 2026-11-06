import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  buildPlaybackTrendRequest,
  formatPlaybackDeltaPercent,
  getPlaybackCompletionRate,
  isPlaybackCustomRangeValid
} from '../src/pages/overview/utils/playback-stats.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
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

test('overview playback utilities keep completion rate and delta formatting stable', () => {
  assert.equal(getPlaybackCompletionRate(25, 100), 25);
  assert.equal(getPlaybackCompletionRate(3, 0), 300);
  assert.equal(formatPlaybackDeltaPercent(11.056), '+11.06%');
  assert.equal(formatPlaybackDeltaPercent(-2), '-2%');
  assert.equal(formatPlaybackDeltaPercent(0), '0%');
});

test('overview playback custom range allows at most 30 inclusive days', () => {
  assert.equal(isPlaybackCustomRangeValid('2026-05-01', '2026-05-30'), true);
  assert.equal(isPlaybackCustomRangeValid('2026-05-01', '2026-05-31'), false);
  assert.equal(isPlaybackCustomRangeValid('2026-05-02', '2026-05-01'), false);
  assert.equal(isPlaybackCustomRangeValid('', '2026-05-01'), false);
});

test('overview playback trend request keeps preset and custom query contracts', () => {
  assert.deepEqual(buildPlaybackTrendRequest({ preset: '7d' }), {
    preset: '7d'
  });
  assert.deepEqual(
    buildPlaybackTrendRequest({
      startDate: '2026-05-01',
      endDate: '2026-05-30'
    }),
    {
      startDate: '2026-05-01',
      endDate: '2026-05-30'
    }
  );
});

test('overview playback API and components keep F1 integration boundaries', () => {
  const apiSource = readFileSync(
    join(rootDir, 'src/apis/overview-playback.ts'),
    'utf8'
  );
  const composableSource = readFileSync(
    join(rootDir, 'src/pages/overview/composables/useOverviewPlaybackStats.ts'),
    'utf8'
  );
  const kpiSource = readFileSync(
    join(rootDir, 'src/pages/overview/components/OverviewKpiPlaybackCard.vue'),
    'utf8'
  );
  const trendsSource = readFileSync(
    join(
      rootDir,
      'src/pages/overview/components/OverviewVideoTrendsSection.vue'
    ),
    'utf8'
  );
  const rankingSource = readFileSync(
    join(
      rootDir,
      'src/pages/overview/components/OverviewRankingTablesSection.vue'
    ),
    'utf8'
  );

  assert.match(apiSource, /overview\/playback\/today/);
  assert.match(apiSource, /overview\/playback\/trend/);
  assert.match(apiSource, /overview\/playback\/top-videos/);
  assert.match(composableSource, /getOverviewPlaybackTodayApi/);
  assert.match(composableSource, /getOverviewPlaybackTrendApi/);
  assert.match(composableSource, /getOverviewPlaybackTopVideosApi/);
  assert.match(kpiSource, /loadToday/);
  assert.match(trendsSource, /loadTrend/);
  assert.match(rankingSource, /#\/secure\/video/);
  assert.doesNotMatch(rankingSource, /mock/i);
});

test('overview playback i18n keys exist in all locales', () => {
  const keyPaths = [
    'page_overview.today_video_views',
    'page_overview.main_video_all_terminals',
    'page_overview.compared_with_yesterday',
    'page_overview.video_trends',
    'page_overview.views_tab',
    'page_overview.completion_rate_tab',
    'page_overview.last_7_days',
    'page_overview.last_30_days',
    'page_overview.custom_range',
    'page_overview.custom_range_limit',
    'page_overview.video_ranking_title',
    'page_overview.view_all_videos',
    'page_overview.video_title',
    'page_overview.playback_views',
    'page_overview.completion_rate',
    'page_overview.scan_count',
    'page_overview.empty_stats',
    'page_overview.load_failed'
  ];

  for (const locale of localeFiles) {
    const path = join(rootDir, `src/intl/locales/${locale}.json`);
    const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      unknown
    >;
    for (const keyPath of keyPaths) {
      assert.notEqual(getNestedValue(json, keyPath), keyPath);
    }
  }
});
