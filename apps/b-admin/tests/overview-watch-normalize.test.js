import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeWatchStats } from '../src/pages/overview/utils/watch-stats.ts';

test('partial dashboard payloads fall back to a complete empty shape', () => {
  const stats = normalizeWatchStats({ list: [], total: 0 });
  assert.equal(stats.today.qrcodeVisit.uv, 0);
  assert.equal(stats.today.customPageConversion.pvRate, 0);
  assert.deepEqual(stats.qrcodeTrend, []);
  assert.deepEqual(stats.funnel.steps, []);
  assert.equal(stats.qrcodeHourlyToday.length, 24);
});

test('dashboard normalization preserves valid nested metrics', () => {
  const stats = normalizeWatchStats({
    today: {
      qrcodeVisit: { uv: 8, pv: 12 },
      customPageConversion: { pvRate: 25 },
      columnSubscribe: { uv: 3 }
    },
    qrcodeTrend: [{ date: '10-24', pv: 12, uv: 8 }],
    funnel: { overallUvRate: 18, steps: [] }
  });
  assert.equal(stats.today.qrcodeVisit.uv, 8);
  assert.equal(stats.today.qrcodeVisit.pv, 12);
  assert.equal(stats.today.customPageConversion.pvRate, 25);
  assert.equal(stats.today.columnSubscribe.uv, 3);
  assert.equal(stats.funnel.overallUvRate, 18);
  assert.equal(stats.qrcodeTrend[0].pv, 12);
});
