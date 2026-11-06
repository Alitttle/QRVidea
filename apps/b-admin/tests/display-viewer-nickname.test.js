/**
 * Run: timeout 60s node --experimental-strip-types --test --test-timeout=10000 tests/display-viewer-nickname.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WEB_GUEST_NICKNAME,
  displayViewerNickname
} from '../src/utils/display-viewer-nickname.ts';

test('web guest stored nickname is localized', () => {
  assert.equal(WEB_GUEST_NICKNAME, '游客');
  assert.equal(displayViewerNickname('游客', 'Invitado'), 'Invitado');
  assert.equal(displayViewerNickname('游客', 'Guest'), 'Guest');
});

test('real nicknames are kept', () => {
  assert.equal(displayViewerNickname('Ana', 'Invitado'), 'Ana');
  assert.equal(displayViewerNickname('', 'Invitado'), '');
  assert.equal(displayViewerNickname(undefined, 'Invitado'), '');
});
