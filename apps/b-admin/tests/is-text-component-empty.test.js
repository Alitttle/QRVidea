/**
 * Run: node --experimental-strip-types --test tests/is-text-component-empty.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { isTextComponentEmpty } from '../src/pages/custom-page/tools/is-text-component-empty.ts';

test('isTextComponentEmpty: true when getEl missing', () => {
  assert.equal(isTextComponentEmpty(null), true);
  assert.equal(isTextComponentEmpty({}), true);
  assert.equal(isTextComponentEmpty({ getEl: () => null }), true);
});

test('isTextComponentEmpty: true for whitespace-only text', () => {
  assert.equal(
    isTextComponentEmpty({
      getEl: () => ({ innerText: '  \n\t ', textContent: '  \n\t ' })
    }),
    true
  );
});

test('isTextComponentEmpty: true when innerText/textContent trim to empty', () => {
  assert.equal(
    isTextComponentEmpty({
      getEl: () => ({ innerText: '', textContent: '' })
    }),
    true
  );
});

test('isTextComponentEmpty: false when there is visible text', () => {
  assert.equal(
    isTextComponentEmpty({
      getEl: () => ({ innerText: ' hello ', textContent: ' hello ' })
    }),
    false
  );
});

test('isTextComponentEmpty: falls back to textContent when innerText absent', () => {
  assert.equal(
    isTextComponentEmpty({
      getEl: () => ({ innerText: undefined, textContent: 'x' })
    }),
    false
  );
});
