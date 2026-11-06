/**
 * Run: node --experimental-strip-types --test tests/is-component-under-ancestor.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { isComponentUnderAncestor } from '../src/pages/custom-page/tools/is-component-under-ancestor.ts';

/** Args from leaf toward root */
function leafToRootChain(...nodes) {
  for (let i = 0; i < nodes.length - 1; i++) {
    nodes[i].parent = () => nodes[i + 1];
  }
  const root = nodes[nodes.length - 1];
  root.parent = () => null;
  return nodes;
}

test('isComponentUnderAncestor: true when node is ancestor itself', () => {
  const a = {};
  assert.equal(isComponentUnderAncestor(a, a), true);
});

test('isComponentUnderAncestor: true when node climbs to ancestor', () => {
  const [text, container] = leafToRootChain({}, {});
  assert.equal(isComponentUnderAncestor(container, text), true);
});

test('isComponentUnderAncestor: false when subtree does not include ancestor', () => {
  const [leaf] = leafToRootChain({});
  const other = {};
  assert.equal(isComponentUnderAncestor(other, leaf), false);
});
