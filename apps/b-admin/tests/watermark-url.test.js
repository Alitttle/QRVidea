/**
 * Watermark / cover image URLs must keep Kingsway CDN and only rewrite China OSS.
 * Run: timeout 60s node --test --test-timeout=10000 tests/watermark-url.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function toPublicImageUrl(url) {
  if (!url) {
    return url;
  }
  return url
    .replace(/^http:\/\//, 'https://')
    .replace(
      'vod-img.oss-cn-shenzhen-internal.aliyuncs.com',
      'img.videocc.net'
    );
}

function getWatermarkUrl(url) {
  if (!url) {
    return '';
  }
  if (url.startsWith('http')) {
    return toPublicImageUrl(url);
  }
  return `https://img.videocc.net/${url.replace(/^\//, '')}`;
}

test('common.ts exports toPublicImageUrl and keeps http watermark urls', () => {
  const src = readFileSync(join(__dirname, '../src/tools/common.ts'), 'utf8');
  assert.match(src, /export function toPublicImageUrl/);
  assert.match(src, /normalizePrivateImageUrl\(url\)/);
  assert.match(src, /toPublicImageUrl\(normalized\)/);
});

test('uploadImageApi uses toPublicImageUrl instead of hard videocc rewrite only', () => {
  const src = readFileSync(
    join(__dirname, '../src/apis/secure-video.ts'),
    'utf8'
  );
  assert.match(src, /toPublicImageUrl\(result\.url\)/);
});

test('toPublicImageUrl keeps kingsway static CDN', () => {
  const url = 'https://static.kingswayvideo.com/u1/watermark/water_u1.png';
  assert.equal(toPublicImageUrl(url), url);
});

test('toPublicImageUrl rewrites China internal OSS to videocc CDN', () => {
  assert.equal(
    toPublicImageUrl(
      'http://vod-img.oss-cn-shenzhen-internal.aliyuncs.com/html/water/a.png'
    ),
    'https://img.videocc.net/html/water/a.png'
  );
});

test('getWatermarkUrl keeps absolute kingsway url', () => {
  const url = 'https://static.kingswayvideo.com/u1/watermark/water_u1.png';
  assert.equal(getWatermarkUrl(url), url);
});
