import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildColumnPurgePrefix,
  chunkTargets,
  normalizePurgePrefix,
  parseEoPurgeCliArgs,
} from './eo-purge-cache.lib.ts';

test('buildColumnPurgePrefix builds trailing slash prefix', () => {
  assert.equal(
    buildColumnPurgePrefix('test-watch.cuplayer.com', '92e86814'),
    'https://test-watch.cuplayer.com/column/92e86814/',
  );
});

test('normalizePurgePrefix enforces trailing slash', () => {
  assert.equal(
    normalizePurgePrefix('https://test-watch.cuplayer.com/column/abc'),
    'https://test-watch.cuplayer.com/column/abc/',
  );
});

test('parseEoPurgeCliArgs supports --column shorthand', () => {
  const options = parseEoPurgeCliArgs([
    'node',
    'eo-purge-cache.ts',
    '--column',
    '92e86814',
    '--watch-domain',
    'test-watch.cuplayer.com',
  ]);

  assert.equal(options.type, 'purge_prefix');
  assert.deepEqual(options.targets, [
    'https://test-watch.cuplayer.com/column/92e86814/',
  ]);
});

test('chunkTargets splits by max batch size', () => {
  const items = Array.from({ length: 25 }, (_, index) => `item-${index}`);
  const batches = chunkTargets(items, 10);
  assert.equal(batches.length, 3);
  assert.equal(batches[0].length, 10);
  assert.equal(batches[2].length, 5);
});
