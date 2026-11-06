export interface CatalogFlatNode {
  id: number;
  name: string;
  level: number;
}

export type CatalogTreeFetcher = (parentId?: number) => Promise<
  Array<{
    categoryId: number;
    categoryName: string;
    hasChildren?: boolean;
  }>
>;

export async function flattenCatalogTree(
  fetchChildren: CatalogTreeFetcher
): Promise<{ nodes: CatalogFlatNode[]; names: Record<number, string> }> {
  const names: Record<number, string> = {};

  async function walk(
    parentId?: number,
    level = 0
  ): Promise<CatalogFlatNode[]> {
    const list = await fetchChildren(parentId);
    const out: CatalogFlatNode[] = [];
    for (const cat of list) {
      names[cat.categoryId] = cat.categoryName;
      out.push({
        id: cat.categoryId,
        name: cat.categoryName,
        level
      });
      if (cat.hasChildren) {
        out.push(...(await walk(cat.categoryId, level + 1)));
      }
    }
    return out;
  }

  return { nodes: await walk(), names };
}

/** 点播 `/cata/root` 节点（cataid / cataname / children） */
export interface VideoCataNode {
  cataid?: string | number;
  cataname?: string;
  children?: VideoCataNode[];
}

/**
 * Flatten 点播分类树。默认根节点 cataid=1 只进名称表、不进可选列表。
 */
export function flattenVideoCataTree(
  root: VideoCataNode | VideoCataNode[] | null | undefined,
  options?: { skipRootId?: number }
): { nodes: CatalogFlatNode[]; names: Record<number, string> } {
  const skipRootId = options?.skipRootId ?? 1;
  const names: Record<number, string> = {};
  const nodes: CatalogFlatNode[] = [];

  function walk(node: VideoCataNode, level: number, skipSelf: boolean) {
    const id = Number(node.cataid);
    const name = String(node.cataname || '').trim();
    if (Number.isFinite(id) && id > 0 && name) {
      names[id] = name;
      if (!skipSelf) {
        nodes.push({ id, name, level });
      }
    }
    const nextLevel = skipSelf ? level : level + 1;
    for (const child of node.children || []) {
      walk(child, nextLevel, false);
    }
  }

  const roots = Array.isArray(root) ? root : root ? [root] : [];
  for (const item of roots) {
    walk(item, 0, Number(item.cataid) === skipRootId);
  }
  return { nodes, names };
}

/** Keep already-saved ids in the picker even if they dropped out of the live tree. */
export function mergeUnresolvedCatalogNodes(
  nodes: CatalogFlatNode[],
  selectedIds: number[],
  names: Record<number, string> = {}
): CatalogFlatNode[] {
  const have = new Set(nodes.map((node) => node.id));
  const extra: CatalogFlatNode[] = [];
  for (const id of selectedIds) {
    if (!Number.isFinite(id) || id <= 0 || have.has(id)) {
      continue;
    }
    have.add(id);
    const name = names[id];
    extra.push({
      id,
      name: name && name.trim() ? name.trim() : String(id),
      level: 0
    });
  }
  return extra.length ? [...extra, ...nodes] : nodes;
}
