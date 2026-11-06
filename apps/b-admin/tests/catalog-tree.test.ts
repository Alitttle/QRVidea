import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  flattenCatalogTree,
  flattenVideoCataTree,
  mergeUnresolvedCatalogNodes
} from '../src/utils/catalog-tree.ts';
import { catalogLabels } from '../src/utils/catalog-ids.ts';

describe('flattenCatalogTree', () => {
  it('maps nested category ids to names', async () => {
    const byParent: Record<
      string,
      Array<{
        categoryId: number;
        categoryName: string;
        hasChildren?: boolean;
      }>
    > = {
      root: [
        { categoryId: 1, categoryName: '目录11', hasChildren: true },
        { categoryId: 2, categoryName: 'test', hasChildren: false }
      ],
      '1': [
        {
          categoryId: 1770620352001,
          categoryName: '测试分类',
          hasChildren: false
        }
      ]
    };

    const { nodes, names } = await flattenCatalogTree(async (parentId) => {
      const key = parentId == null ? 'root' : String(parentId);
      return byParent[key] || [];
    });

    assert.equal(names[1770620352001], '测试分类');
    assert.equal(catalogLabels([1770620352001], names), '测试分类');
    assert.deepEqual(
      nodes.map((n) => ({ id: n.id, name: n.name, level: n.level })),
      [
        { id: 1, name: '目录11', level: 0 },
        { id: 1770620352001, name: '测试分类', level: 1 },
        { id: 2, name: 'test', level: 0 }
      ]
    );
  });
});

describe('flattenVideoCataTree', () => {
  it('skips default root id 1 but keeps nested cata names', () => {
    const { nodes, names } = flattenVideoCataTree({
      cataid: 1,
      cataname: '默认分类',
      children: [
        {
          cataid: '236966',
          cataname: '允许的分类',
          children: [{ cataid: 12, cataname: '子分类', children: [] }]
        }
      ]
    });
    assert.equal(names[1], '默认分类');
    assert.equal(names[236966], '允许的分类');
    assert.equal(catalogLabels([236966], names), '允许的分类');
    assert.deepEqual(
      nodes.map((n) => ({ id: n.id, name: n.name, level: n.level })),
      [
        { id: 236966, name: '允许的分类', level: 0 },
        { id: 12, name: '子分类', level: 1 }
      ]
    );
  });
});

describe('mergeUnresolvedCatalogNodes', () => {
  it('prepends saved ids that are missing from the live tree', () => {
    const merged = mergeUnresolvedCatalogNodes(
      [{ id: 1770620352001, name: '目录11', level: 0 }],
      [236966, 1770620352001],
      {}
    );
    assert.deepEqual(
      merged.map((n) => ({ id: n.id, name: n.name, level: n.level })),
      [
        { id: 236966, name: '236966', level: 0 },
        { id: 1770620352001, name: '目录11', level: 0 }
      ]
    );
  });
});
