import assert from 'node:assert/strict';
import test from 'node:test';
import type { GetVideoListItem } from '../src/types/secure-video';
import {
  canPreviewBeforePublish,
  canShareVideo,
  getOwnerPreviewMp4
} from '../src/pages/secure-video/utils/video-preview-access.ts';

const id = 'sample-pending-video';
const mp4 = 'https://example.test/backend-api/media/stream/test-token/source.mp4';

function row(videoId: string, status: number, ext: Partial<GetVideoListItem['ext']>) {
  return { video_pool_id: videoId, status, ext } as GetVideoListItem;
}

test('only published videos can use the public share actions', () => {
  for (const status of [undefined, 20, 40, 50, 51, 52, 53, -1]) {
    assert.equal(canShareVideo(status), false);
  }
  assert.equal(canShareVideo(60), true);
  assert.equal(canShareVideo('61'), true);
  assert.equal(canPreviewBeforePublish(50), true);
  assert.equal(canPreviewBeforePublish(53), false);
});

test('a pending video previews the authorized MP4 from its exact list row', () => {
  const other = row('other-video', 50, { default_videolink: 'https://example.test/other.mp4' });
  const pending = row(id, 50, { default_videolink: mp4 });
  assert.equal(getOwnerPreviewMp4([other, pending], id), mp4);
  assert.equal(getOwnerPreviewMp4([other], id), '');
});

test('preview falls back to an MP4 derivative and skips unplayable states', () => {
  const ext = { default_videolink: `${mp4}/index.m3u8`, mp4_link2: `${mp4}?version=2` };
  assert.equal(getOwnerPreviewMp4([row(id, 52, ext)], id), `${mp4}?version=2`);
  assert.equal(getOwnerPreviewMp4([row(id, 53, ext)], id), '');
  assert.equal(getOwnerPreviewMp4([row(id, 20, ext)], id), '');
  assert.equal(getOwnerPreviewMp4([row(id, 50, { default_videolink: ext.default_videolink })], id), '');
});
