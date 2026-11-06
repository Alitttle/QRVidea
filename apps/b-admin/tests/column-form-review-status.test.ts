import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REVIEW_STATUS_MAP,
  REVIEW_STATUS_COLOR
} from '../src/types/column-form-template.ts';

test('REVIEW_STATUS_MAP labels match ViewerFormRecordStatus (0 pending, 1 ok, 2 reject)', () => {
  assert.equal(REVIEW_STATUS_MAP[0].label, '待审核');
  assert.equal(REVIEW_STATUS_MAP[1].label, '已通过');
  assert.equal(REVIEW_STATUS_MAP[2].label, '已拒绝');
});

test('REVIEW_STATUS_MAP colors align with REVIEW_STATUS_COLOR', () => {
  assert.equal(REVIEW_STATUS_MAP[0].color, REVIEW_STATUS_COLOR[0]);
  assert.equal(REVIEW_STATUS_MAP[1].color, REVIEW_STATUS_COLOR[1]);
  assert.equal(REVIEW_STATUS_MAP[2].color, REVIEW_STATUS_COLOR[2]);
});
