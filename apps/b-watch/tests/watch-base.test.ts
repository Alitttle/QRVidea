import assert from 'node:assert/strict';
import test from 'node:test';
import { withWatchBase, withoutWatchBase } from '../utils/watch-base.ts';

test('favicon and redirects stay under the configured Watch mount', () => {
  assert.equal(withWatchBase('/favicon.ico', '/watch/'), '/watch/favicon.ico');
  assert.equal(withWatchBase('/forbidden?from=qr', '/watch/'), '/watch/forbidden?from=qr');
  assert.equal(withWatchBase('/watch/favicon.ico', '/watch/'), '/watch/favicon.ico');
  assert.equal(withWatchBase('/favicon.ico', '/'), '/favicon.ico');
  assert.equal(withoutWatchBase('/watch/column/abc', '/watch/'), '/column/abc');
  assert.equal(withoutWatchBase('/watcher/abc', '/watch/'), '/watcher/abc');
});
