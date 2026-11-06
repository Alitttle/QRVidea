import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCurrentIndex } from '../src/tools/videoOrder.js';

test('calculateCurrentIndex returns absolute index from page data', () => {
  assert.equal(calculateCurrentIndex(1, 10, 0), 1);
  assert.equal(calculateCurrentIndex(2, 10, 0), 11);
  assert.equal(calculateCurrentIndex(3, 20, 5), 46);
});

test('calculateCurrentIndex guards invalid row index', () => {
  assert.equal(calculateCurrentIndex(1, 10, -1), -1);
});
