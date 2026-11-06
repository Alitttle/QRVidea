/**
 * @typedef {{ categoryId: number; parentId: number | null; categoryName: string }} CategorySidebarRow
 */

/**
 * 选中节点是否为被删节点或其子孙（删除父节点时子树一并删除，需清空右侧选中）
 * @param {number} selectedId
 * @param {number} deletedId
 * @param {CategorySidebarRow[]} rows
 */
export function isSelectedInDeletedSubtree(selectedId, deletedId, rows) {
  const byId = new Map(rows.map((r) => [r.categoryId, r]));
  let cur = selectedId;
  while (cur != null) {
    if (cur === deletedId) {
      return true;
    }
    const row = byId.get(cur);
    cur = row?.parentId ?? null;
  }
  return false;
}

/**
 * 从当前已加载的扁平列表向上拼面包屑名称（自根到当前）
 * @param {number} selectedId
 * @param {CategorySidebarRow[]} rows
 * @returns {string[]}
 */
export function breadcrumbChain(selectedId, rows) {
  const byId = new Map(rows.map((r) => [r.categoryId, r]));
  const names = [];
  let cur = selectedId;
  while (cur != null) {
    const row = byId.get(cur);
    if (!row) {
      break;
    }
    names.unshift(row.categoryName);
    cur = row.parentId ?? null;
  }
  return names;
}
