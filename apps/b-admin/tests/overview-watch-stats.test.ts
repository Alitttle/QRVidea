import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { appendQrcodeEntryParam } from '../src/utils/qrcode-entry.ts';
import { buildSparklinePath } from '../src/pages/overview/utils/sparkline.ts';
import {
  buildConversionDetailViewModels,
  formatKpiDelta,
  formatOverviewCount,
  formatPercent,
  formatWatchKpiDeltaShort,
  getFunnelLayerWidthPercent,
  normalizeFunnelSteps,
  resolveConversionStatus
} from '../src/pages/overview/utils/watch-stats.ts';

test('buildSparklinePath returns svg path commands', () => {
  assert.match(buildSparklinePath([1, 3, 2, 5]), /^M /);
});

test('appendQrcodeEntryParam adds entry=qrcode without dropping existing query or hash', () => {
  assert.equal(
    appendQrcodeEntryParam('https://watch.example.com/column/abc'),
    'https://watch.example.com/column/abc?entry=qrcode'
  );
  assert.equal(
    appendQrcodeEntryParam('https://watch.example.com/page?a=1#top'),
    'https://watch.example.com/page?a=1&entry=qrcode#top'
  );
  assert.equal(
    appendQrcodeEntryParam('/custom-page/demo?entry=old'),
    '/custom-page/demo?entry=qrcode'
  );
});

test('overview watch stats view helpers format KPI and keep the funnel at five layers', () => {
  assert.equal(formatPercent(12.345), '12.35%');
  assert.equal(
    formatKpiDelta({
      pv: 10,
      uv: 5,
      pvDelta: 3,
      uvDelta: -1,
      pvDeltaPercent: 42.857,
      uvDeltaPercent: -20
    }),
    'PV +3 (42.86%) / UV -1 (-20%)'
  );
  const funnelSteps = normalizeFunnelSteps([
    {
      eventType: 'page_view',
      label: '扫码访问',
      pv: 100,
      uv: 100,
      percent: 100
    },
    { eventType: 'page_stay', label: '页面停留', pv: 69, uv: 69, percent: 69 },
    {
      eventType: 'content_click',
      label: '点击内容',
      pv: 33,
      uv: 33,
      percent: 33
    },
    {
      eventType: 'form_submit',
      label: '提交信息',
      pv: 15,
      uv: 15,
      percent: 15
    },
    {
      eventType: 'viewer_auth',
      label: '转为用户',
      pv: 8,
      uv: 8,
      percent: 8
    },
    { eventType: 'form_submit', label: 'extra', pv: 1, uv: 1, percent: 100 }
  ] as any);
  assert.equal(funnelSteps.length, 5);
  assert.equal(getFunnelLayerWidthPercent(funnelSteps, 0), 100);
  assert.equal(getFunnelLayerWidthPercent(funnelSteps, 1), 69);
  assert.equal(getFunnelLayerWidthPercent([{ uv: 0 } as any], 2), 48);
  assert.equal(formatOverviewCount(1236), '1,236');
  assert.deepEqual(resolveConversionStatus(35), {
    tone: 'good',
    labelKey: 'page_overview.watch_conversion_status_good'
  });
  assert.deepEqual(resolveConversionStatus(18), {
    tone: 'ok',
    labelKey: 'page_overview.watch_conversion_status_ok'
  });
  assert.deepEqual(resolveConversionStatus(8), {
    tone: 'warn',
    labelKey: 'page_overview.watch_conversion_status_warn'
  });
  assert.deepEqual(resolveConversionStatus(2), {
    tone: 'bad',
    labelKey: 'page_overview.watch_conversion_status_bad'
  });
  const mixedMetricRow = buildConversionDetailViewModels([
    {
      resourceId: 'page-1',
      title: '测试页面',
      viewPv: 2,
      viewUv: 1,
      submitPv: 1,
      submitUv: 1,
      pvRate: 50,
      uvRate: 100
    }
  ])[0];
  assert.equal(mixedMetricRow?.rateText, '50%');
  assert.equal(mixedMetricRow?.statusClass, 'is-good');
  assert.equal(
    buildConversionDetailViewModels([
      {
        resourceId: 'page-2',
        title: '测试页面',
        viewPv: 1236,
        viewUv: 900,
        submitPv: 120,
        submitUv: 90,
        pvRate: 9.71,
        uvRate: 10
      }
    ])[0]?.statusClass,
    'is-warn'
  );
  assert.deepEqual(
    formatWatchKpiDeltaShort({
      pv: 1,
      uv: 1,
      pvDelta: 12,
      uvDelta: 0,
      pvDeltaPercent: 10.5,
      uvDeltaPercent: 0
    }),
    { absolute: '+12', percent: '10.5%', trend: 'up' }
  );
});

test('overview watch stats i18n keys exist in all admin locales', () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'ja_JP', 'ko_KR'];
  const keys = [
    'refresh',
    'watch_section_title',
    'watch_qrcode_today',
    'watch_qrcode_scope',
    'watch_conversion_today',
    'watch_conversion_scope',
    'watch_subscribe_today',
    'watch_subscribe_scope',
    'all_video_all_terminals',
    'kpi_vs_yesterday_period',
    'watch_funnel_title',
    'watch_conversion_detail',
    'watch_conversion_detail_period',
    'watch_page_name',
    'watch_visit_count',
    'watch_submit_count',
    'watch_status',
    'watch_action',
    'watch_view_detail',
    'watch_view_all_pages_link',
    'watch_conversion_status_good',
    'watch_conversion_status_ok',
    'watch_conversion_status_warn',
    'watch_conversion_status_bad',
    'watch_load_failed'
  ];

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
    });
  });
});
