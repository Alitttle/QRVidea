/**
 * Requires Node.js 22+ for TypeScript import (strip types).
 * Run: node --experimental-strip-types --test tests/preset-route-watch-urls.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPresetRouteColumnWatchUrl,
  buildPresetRouteVideoWatchUrl
} from '../src/pages/custom-page/tools/preset-route-watch-urls.ts';

test('video watch URL matches category runtime pattern (path + vid query)', () => {
  const url = buildPresetRouteVideoWatchUrl('vid123_x');
  assert.match(url, /^https:\/\/.+\/front\/video\/view\?vid=/);
  assert.ok(url.includes(encodeURIComponent('vid123_x')));
});

test('column watch URL matches category runtime pattern (/column/:id)', () => {
  const url = buildPresetRouteColumnWatchUrl(99);
  assert.match(url, /\/column\/99$/);
});
