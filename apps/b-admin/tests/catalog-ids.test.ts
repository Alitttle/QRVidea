import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  catalogLabels,
  formatCatalogIds,
  parseCatalogIds
} from '../src/utils/catalog-ids.ts';

describe('catalog-ids', () => {
  it('parses comma-separated ids and drops junk', () => {
    assert.deepEqual(parseCatalogIds('1, 2,2,abc,0,-1, 3'), [1, 2, 3]);
    assert.deepEqual(parseCatalogIds(''), []);
    assert.deepEqual(parseCatalogIds(null), []);
  });

  it('formats unique positive ids', () => {
    assert.equal(formatCatalogIds([3, 1, 1, 2]), '3,1,2');
    assert.equal(formatCatalogIds([]), '');
  });

  it('joins catalog names and keeps unmatched ids visible', () => {
    assert.equal(
      catalogLabels([1, 2], { 1: '目录11', 2: 'test' }),
      '目录11、test'
    );
    assert.equal(catalogLabels([236966], {}), '236966');
    assert.equal(catalogLabels([9], { 9: '  ' }), '9');
  });
});
