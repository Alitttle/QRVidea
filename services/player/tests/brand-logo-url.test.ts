import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { resolveBrandLogoUrl } from '../packages/vod/src/plugins/branding-logo/brand-logo-url.ts';

test('IIFE artwork follows the player host and version path, independent of the watch URL', () => {
  assert.equal(resolveBrandLogoUrl('https://player.qrveo.com/v2/vod-player.min.js?rev=3', 'https://watch.qrveo.com/videos/abc'), 'https://player.qrveo.com/v2/qrvidea.svg');
  assert.equal(resolveBrandLogoUrl('http://localhost:30088/vod-player.min.js', ''), 'http://localhost:30088/qrvidea.svg');
});

test('ESM and local development locate the separately served artwork', () => {
  assert.equal(resolveBrandLogoUrl(undefined, 'https://player.qrveo.com/v2/esm/vod-player.js'), 'https://player.qrveo.com/v2/qrvidea.svg');
  assert.equal(resolveBrandLogoUrl(undefined, 'https://player.qrveo.com/v2/vod-player.min.js'), 'https://player.qrveo.com/v2/qrvidea.svg');
  assert.equal(resolveBrandLogoUrl(undefined, 'http://localhost:28002/src/plugins/branding-logo/svelte/branding-logo.svelte'), 'http://localhost:28002/qrvidea.svg');
});

test('the player public asset contains the supplied QRVidea image unchanged', () => {
  const svg = readFileSync(new URL('../packages/vod/public/qrvidea.svg', import.meta.url), 'utf8');
  const png = Buffer.from(svg.match(/base64,([^"\s]+)/)![1], 'base64');
  assert.equal(createHash('sha256').update(png).digest('hex'), 'bd7e60725bc296b15c0c4ad6ab41675d4044ef6ea7514b30b66c3834df0f0568');
});
