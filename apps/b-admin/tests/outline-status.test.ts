import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getOutlineStatusBanner,
  isOutlineEditableVideoStatus,
  shouldPollOutlineStatus
} from '../src/pages/secure-video/utils/outline-status.ts';

test('getOutlineStatusBanner maps each status', () => {
  assert.equal(getOutlineStatusBanner('disabled')?.type, 'warning');
  assert.equal(getOutlineStatusBanner('pending')?.type, 'info');
  assert.equal(getOutlineStatusBanner('processing')?.type, 'info');
  assert.equal(getOutlineStatusBanner('waiting_srt')?.type, 'info');
  assert.equal(getOutlineStatusBanner('success')?.type, 'success');
  assert.equal(getOutlineStatusBanner('failed')?.type, 'error');
});

test('getOutlineStatusBanner failed uses lastError when present', () => {
  const b = getOutlineStatusBanner('failed', '  err detail  ');
  assert.equal(b?.description, 'err detail');
});

test('getOutlineStatusBanner returns null for null status', () => {
  assert.equal(getOutlineStatusBanner(null), null);
});

test('shouldPollOutlineStatus is true only for processing and waiting_srt', () => {
  assert.equal(shouldPollOutlineStatus('processing'), true);
  assert.equal(shouldPollOutlineStatus('waiting_srt'), true);
  assert.equal(shouldPollOutlineStatus('success'), false);
  assert.equal(shouldPollOutlineStatus('pending'), false);
});

test('isOutlineEditableVideoStatus allows only status 60/61', () => {
  assert.equal(isOutlineEditableVideoStatus(60), true);
  assert.equal(isOutlineEditableVideoStatus(61), true);
  assert.equal(isOutlineEditableVideoStatus('60'), true);
  assert.equal(isOutlineEditableVideoStatus(' 61 '), true);
  assert.equal(isOutlineEditableVideoStatus(10), false);
  assert.equal(isOutlineEditableVideoStatus('pending'), false);
  assert.equal(isOutlineEditableVideoStatus(undefined), false);
});
