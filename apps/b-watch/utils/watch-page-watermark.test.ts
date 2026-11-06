import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveWatchPageWatermark,
  resolveWatchPageWatermarkLocation,
} from './watch-page-watermark.ts';

test('defaults invalid location to top-right', () => {
  assert.equal(resolveWatchPageWatermarkLocation(undefined), '2');
  assert.equal(resolveWatchPageWatermarkLocation('0'), '2');
  assert.equal(resolveWatchPageWatermarkLocation('9'), '2');
  assert.equal(resolveWatchPageWatermarkLocation('1'), '1');
});

test('drops watermark without url', () => {
  assert.equal(resolveWatchPageWatermark(null), null);
  assert.equal(resolveWatchPageWatermark({ url: '  ', location: '2' }), null);
});

test('keeps url and normalized location', () => {
  assert.deepEqual(
    resolveWatchPageWatermark({
      url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
      location: '2',
    }),
    {
      url: 'https://static.kingswayvideo.com/u1/watermark/a.png',
      location: '2',
    },
  );
});
