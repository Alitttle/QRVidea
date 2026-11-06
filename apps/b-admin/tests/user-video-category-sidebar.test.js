import assert from 'node:assert/strict';
import test from 'node:test';
import {
  breadcrumbChain,
  isSelectedInDeletedSubtree
} from '../src/tools/user-video-category-sidebar.js';

const rows = [
  { categoryId: 1, parentId: null, categoryName: 'A' },
  { categoryId: 2, parentId: 1, categoryName: 'B' },
  { categoryId: 3, parentId: 2, categoryName: 'C' }
];

test('isSelectedInDeletedSubtree is true when selected equals deleted', () => {
  assert.equal(isSelectedInDeletedSubtree(2, 2, rows), true);
});

test('isSelectedInDeletedSubtree is true when selected is under deleted', () => {
  assert.equal(isSelectedInDeletedSubtree(3, 1, rows), true);
  assert.equal(isSelectedInDeletedSubtree(3, 2, rows), true);
});

test('isSelectedInDeletedSubtree is false when deleted is not ancestor of selected', () => {
  assert.equal(isSelectedInDeletedSubtree(1, 2, rows), false);
  assert.equal(isSelectedInDeletedSubtree(2, 3, rows), false);
});

test('breadcrumbChain walks parents using loaded rows', () => {
  assert.deepEqual(breadcrumbChain(3, rows), ['A', 'B', 'C']);
  assert.deepEqual(breadcrumbChain(1, rows), ['A']);
});

test('breadcrumbChain stops when parent missing from rows', () => {
  assert.deepEqual(
    breadcrumbChain(3, [{ categoryId: 3, parentId: 2, categoryName: 'C' }]),
    ['C']
  );
});
