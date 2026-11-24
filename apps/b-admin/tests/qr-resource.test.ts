import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { qrResource } from '../src/utils/qr-resource.ts';
test('all QR URL families and canonical video identities', () => {
  assert.equal(qrResource('https://example.test/watch/front/video/view?vid=poolid_a')?.resourceId, 'poolid');
  assert.equal(qrResource('https://example.test/watch/material/file')?.pageType, 'material');
  assert.equal(qrResource('https://example.test/watch/album/index.html?albumId=album')?.resourceId, 'album');
  assert.equal(qrResource('javascript:alert(1)'), null);
  assert.equal(qrResource('/watch/videos/%zz'), null);
});
test('browser and API canonical parsers stay identical', () => {
 assert.equal(readFileSync(new URL('../src/utils/qr-resource.ts', import.meta.url), 'utf8'),readFileSync(new URL('../../../services/api/src/trial/qr-resource.ts', import.meta.url), 'utf8'));
});
