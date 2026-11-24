import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildAntiRecordPreviewState,
  cssMarqueeDurationSec,
  cssMarqueeLoopDurationSec,
  cssMarqueeRollEndPercent,
  cssWatermarkFontSize,
  isAntiRecordEnabled,
  antiRecordSaveErrorKey,
  mergeAntiRecordExt,
  previewDeviceFromTab,
  watermarkTileGrid,
  estimateWatermarkTextWidth,
  FLICKER_CYCLE_SEC,
  FLICKER_LIFE_SEC,
  FLICKER_INTERVAL_SEC,
  MARQUEE_LOOP_GAP_SEC,
  MARQUEE_ROLL_TRANSLATE_X,
  WATERMARK_ANGLE_DEG,
  WATERMARK_DISTANCE_PX
} from '../src/pages/secure-video/utils/anti-record-preview.ts';

const srcDir = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/pages/secure-video'
);

function rollKeyframeTranslateX(source: string): string | undefined {
  const toBlock = source.match(/translateX\(\$\{MARQUEE_ROLL_TRANSLATE_X\}\)/);
  return toBlock ? MARQUEE_ROLL_TRANSLATE_X : undefined;
}

test('isAntiRecordEnabled is true when marquee or watermark is on', () => {
  assert.equal(isAntiRecordEnabled(undefined), false);
  assert.equal(isAntiRecordEnabled({}), false);
  assert.equal(isAntiRecordEnabled({ marqueeEnabled: 'N' }), false);
  assert.equal(isAntiRecordEnabled({ marqueeEnabled: 'Y' }), true);
  assert.equal(isAntiRecordEnabled({ watermarkEnabled: 'Y' }), true);
});

test('cssMarqueeDurationSec: larger gear is slower (matches player)', () => {
  assert.equal(cssMarqueeDurationSec('60'), 6);
  assert.equal(cssMarqueeDurationSec('340'), 34);
  assert.ok(cssMarqueeDurationSec('60') < cssMarqueeDurationSec('340'));
});

test('buildAntiRecordPreviewState returns none when ext missing', () => {
  assert.equal(buildAntiRecordPreviewState(undefined, '昵称').kind, 'none');
  assert.equal(buildAntiRecordPreviewState({}, '昵称').kind, 'none');
});

test('buildAntiRecordPreviewState builds rolling marquee from ext', () => {
  const state = buildAntiRecordPreviewState(
    {
      marqueeEnabled: 'Y',
      marqueeType: 'fixed',
      marquee: 'review-f',
      marqueeFontSize: 22,
      marqueeFontColor: '#ff4d4f',
      marqueeOpacity: 80,
      marqueeShowMode: 'roll',
      marqueeSpeed: '270'
    },
    '昵称'
  );
  assert.equal(state.kind, 'marquee');
  assert.equal(state.content, 'review-f');
  assert.equal(state.showMode, 'roll');
  assert.equal(state.fontSize, '22px');
  assert.equal(state.color, '#ff4d4f');
  assert.equal(state.opacity, 0.8);
  assert.equal(state.animationDuration, '29s');
  assert.equal(state.rollEndPercent, cssMarqueeRollEndPercent('270'));
  assert.equal(state.marqueeItems.length, 1);
});

test('buildAntiRecordPreviewState uses nickname placeholder; dark marquee stays one visible item', () => {
  const state = buildAntiRecordPreviewState(
    {
      marqueeEnabled: 'Y',
      marqueeType: 'nickname',
      marqueeShowMode: 'flicker',
      marqueeDoubleEnabled: 'Y'
    },
    '昵称'
  );
  assert.equal(state.kind, 'marquee');
  assert.equal(state.content, '昵称');
  assert.equal(state.showMode, 'flicker');
  assert.equal(state.animationDuration, `${FLICKER_CYCLE_SEC}s`);
  assert.equal(state.marqueeItems.length, 1);
});

test('buildAntiRecordPreviewState hides empty fixed marquee', () => {
  const state = buildAntiRecordPreviewState(
    { marqueeEnabled: 'Y', marqueeType: 'fixed', marquee: '  ' },
    '昵称'
  );
  assert.equal(state.kind, 'none');
});

test('buildAntiRecordPreviewState prefers watermark when enabled', () => {
  const state = buildAntiRecordPreviewState(
    {
      marqueeEnabled: 'Y',
      marquee: 'should-not-show',
      watermarkEnabled: 'Y',
      watermarkType: 'fixed',
      watermarkContent: 'wm',
      watermarkFontSize: 'large',
      watermarkOpacity: 30
    },
    '昵称'
  );
  assert.equal(state.kind, 'watermark');
  assert.equal(state.content, 'wm');
  // 与播放器 mapWatermarkFontSize 一致：small 16 / middle 24 / large 32
  assert.equal(state.watermarkFontSize, '32px');
  assert.equal(state.watermarkOpacity, 0.7);
});

test('cssWatermarkFontSize matches player PC and mobile watermark sizes', () => {
  assert.equal(cssWatermarkFontSize('small'), '16px');
  assert.equal(cssWatermarkFontSize('middle'), '24px');
  assert.equal(cssWatermarkFontSize('large'), '32px');
  assert.equal(cssWatermarkFontSize(undefined), '16px');
  assert.equal(cssWatermarkFontSize('unknown'), '16px');
  assert.equal(cssWatermarkFontSize('small', 'mobile'), '12px');
  assert.equal(cssWatermarkFontSize('middle', 'mobile'), '16px');
  assert.equal(cssWatermarkFontSize('large', 'mobile'), '20px');
  assert.equal(previewDeviceFromTab(0), 'mobile');
  assert.equal(previewDeviceFromTab(2), 'pc');
});

test('buildAntiRecordPreviewState maps watermark small/middle font sizes', () => {
  const small = buildAntiRecordPreviewState(
    {
      watermarkEnabled: 'Y',
      watermarkType: 'fixed',
      watermarkContent: 'wm',
      watermarkFontSize: 'small'
    },
    '昵称'
  );
  const middle = buildAntiRecordPreviewState(
    {
      watermarkEnabled: 'Y',
      watermarkType: 'fixed',
      watermarkContent: 'wm',
      watermarkFontSize: 'middle'
    },
    '昵称'
  );
  assert.equal(small.watermarkFontSize, '16px');
  assert.equal(middle.watermarkFontSize, '24px');
  const mobileLarge = buildAntiRecordPreviewState(
    {
      watermarkEnabled: 'Y',
      watermarkType: 'fixed',
      watermarkContent: 'wm',
      watermarkFontSize: 'large'
    },
    '昵称',
    { device: 'mobile' }
  );
  assert.equal(mobileLarge.watermarkFontSize, '20px');
});

test('settings dialog uses CSS overlay; list preview iframes watch-domain player', () => {
  const overlay = readFileSync(
    join(srcDir, 'components/anti-record-preview-overlay.vue'),
    'utf8'
  );
  const settings = readFileSync(
    join(srcDir, 'components/anti-record-settings-dialog.vue'),
    'utf8'
  );
  const listPreview = readFileSync(
    join(srcDir, 'components/video-preview-placeholder.vue'),
    'utf8'
  );
  const dialog = readFileSync(join(srcDir, 'video-preview/indev.vue'), 'utf8');
  assert.equal(rollKeyframeTranslateX(overlay), MARQUEE_ROLL_TRANSLATE_X);
  assert.match(settings, /anti-record-preview-overlay/);
  assert.doesNotMatch(listPreview, /anti-record-preview-overlay/);
  assert.match(listPreview, /getViewLink/);
  assert.match(listPreview, /<iframe/);
  assert.doesNotMatch(listPreview, /getPreviewLink/);
  assert.doesNotMatch(listPreview, /video-message-box/);
  assert.doesNotMatch(listPreview, /<video-preview-player/);
  assert.match(dialog, /<video-preview-placeholder\s+v-else-if="visible"/);
  assert.doesNotMatch(overlay, /120vw/);
  assert.doesNotMatch(settings, /120vw/);
  assert.doesNotMatch(listPreview, /120vw/);
});

test('marquee loop adds player 2s gap; flicker uses 3s on / 2s off', () => {
  assert.equal(MARQUEE_LOOP_GAP_SEC, 2);
  assert.equal(cssMarqueeLoopDurationSec('270'), 29);
  assert.equal(cssMarqueeRollEndPercent('270'), (27 / 29) * 100);
  assert.equal(FLICKER_LIFE_SEC, 3);
  assert.equal(FLICKER_INTERVAL_SEC, 2);
  assert.equal(FLICKER_CYCLE_SEC, 5);
});

test('watermark tile grid matches player 15deg and 30px distance', () => {
  assert.equal(WATERMARK_ANGLE_DEG, 15);
  assert.equal(WATERMARK_DISTANCE_PX, 30);
  const width = estimateWatermarkTextWidth('水印', 24);
  assert.ok(width >= 24);
  const grid = watermarkTileGrid(480, 270, '水印', 24);
  assert.ok(grid.cellWidth > 24 + WATERMARK_DISTANCE_PX - 1);
  assert.ok(grid.count >= 4);
  assert.equal(grid.cols * grid.rows, grid.count);
});

test('antiRecordSaveErrorKey requires marquee content when type is fixed', () => {
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'N',
      type: 'marquee',
      marqueeType: 'fixed'
    }),
    null
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkType: 'nickname',
      watermarkContent: ''
    }),
    null
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'nickname',
      marquee: ''
    }),
    null
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'fixed',
      marquee: 'hello'
    }),
    null
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'fixed',
      marquee: ''
    }),
    'anti_record.content_required'
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'marquee',
      marqueeType: 'fixed',
      marquee: '   '
    }),
    'anti_record.content_required'
  );
  assert.equal(
    antiRecordSaveErrorKey({ enabled: 'Y', type: 'marquee', marquee: '' }),
    'anti_record.content_required'
  );
});

test('antiRecordSaveErrorKey requires watermark content when type is fixed', () => {
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkType: 'fixed',
      watermarkContent: 'logo'
    }),
    null
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkType: 'fixed',
      watermarkContent: ''
    }),
    'anti_record.watermark_content_required'
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkType: 'fixed',
      watermarkContent: '   '
    }),
    'anti_record.watermark_content_required'
  );
  assert.equal(
    antiRecordSaveErrorKey({
      enabled: 'Y',
      type: 'watermark',
      watermarkContent: ''
    }),
    'anti_record.watermark_content_required'
  );
});

test('mergeAntiRecordExt writes watermark over leftover marquee flags', () => {
  const merged = mergeAntiRecordExt(
    {
      marqueeEnabled: 'Y',
      marquee: 'old-marquee',
      first_image: 'keep-me.jpg'
    },
    {
      marqueeEnabled: 'N',
      watermarkEnabled: 'Y',
      watermarkType: 'fixed',
      watermarkContent: 'new-wm'
    }
  );
  assert.equal(merged.marqueeEnabled, 'N');
  assert.equal(merged.watermarkEnabled, 'Y');
  assert.equal(merged.watermarkContent, 'new-wm');
  assert.equal(merged.first_image, 'keep-me.jpg');
  assert.equal(buildAntiRecordPreviewState(merged, '昵称').kind, 'watermark');
  assert.equal(buildAntiRecordPreviewState(merged, '昵称').content, 'new-wm');
});
