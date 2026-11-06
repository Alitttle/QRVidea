import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveOfficialSiteUrl } from '../src/utils/vod-private-runtime.ts';

test('official site URL prefers runtime, then build fallback', () => {
  globalThis.window = {
    __VOD_PRIVATE__: {
      officialSiteUrl: 'https://www.example.com/'
    }
  };
  try {
    assert.equal(
      resolveOfficialSiteUrl('http://127.0.0.1:8765'),
      'https://www.example.com'
    );
    globalThis.window.__VOD_PRIVATE__.officialSiteUrl = '';
    assert.equal(
      resolveOfficialSiteUrl('http://127.0.0.1:8765'),
      'http://127.0.0.1:8765'
    );
    globalThis.window.__VOD_PRIVATE__.officialSiteUrl =
      'javascript:alert(1)';
    assert.equal(resolveOfficialSiteUrl(), '');
  } finally {
    delete globalThis.window;
  }
});

test('B trial integration uses runtime official URL with local fallback', async () => {
  const source = await import('node:fs/promises').then(({ readFile }) =>
    readFile('public/trial-integration.js', 'utf8')
  );
  assert.match(source, /runtime\.officialSiteUrl/);
  assert.match(source, /ensureOfficialBack/);
  assert.match(source, /:8765\//);
});
