import assert from 'node:assert/strict';
import test from 'node:test';
import { isAlbumItemSelectableForColumnVod } from '../src/tools/column-video-picker-filters.ts';

test('isAlbumItemSelectableForColumnVod rejects pdf/doc by extension', () => {
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { target_fileext: 'pdf' } }),
    false
  );
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { target_fileext: '.PDF' } }),
    false
  );
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { target_fileext: 'docx' } }),
    false
  );
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { target_fileext: 'mp4' } }),
    true
  );
});

test('isAlbumItemSelectableForColumnVod rejects audio flag and ext.type', () => {
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { isAudio: '1' } }),
    false
  );
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { type: 'pdf' } }),
    false
  );
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: { type: 'VIDEO' } }),
    true
  );
});

test('isAlbumItemSelectableForColumnVod allows missing ext', () => {
  assert.equal(
    isAlbumItemSelectableForColumnVod({ ext: undefined as never }),
    true
  );
});
