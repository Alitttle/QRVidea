import assert from 'node:assert/strict';
import test from 'node:test';
import { sliderValueFromPosition as value } from '../packages/vod/src/components/slider-bar/slider-value.ts';

const bounds = { left: 20, bottom: 220, width: 100, height: 200 };
test('horizontal seek clamps outside both ends and supports a nonzero minimum', () => {
  assert.equal(value(-20, bounds, 10, 110, 'horizontal'), 10);
  assert.equal(value(70, bounds, 10, 110, 'horizontal'), 60);
  assert.equal(value(300, bounds, 10, 110, 'horizontal'), 110);
});
test('vertical volume clamps below the track to zero', () => {
  assert.equal(value(240, bounds, 0, 100, 'vertical'), 0);
  assert.equal(value(120, bounds, 0, 100, 'vertical'), 50);
  assert.equal(value(-10, bounds, 0, 100, 'vertical'), 100);
});
test('empty track and unknown duration never produce NaN', () => {
  assert.equal(value(20, { ...bounds, width: 0 }, 0, 100, 'horizontal'), 0);
  assert.equal(value(20, bounds, 0, 0, 'horizontal'), 0);
  assert.equal(value(NaN, bounds, 0, 100, 'horizontal'), 0);
});
