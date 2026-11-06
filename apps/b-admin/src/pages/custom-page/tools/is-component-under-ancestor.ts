/** 沿 GrapesJS 组件 parent() 链上溯，判断是否落在 ancestor 子树内 */
type GjsParentModel = { parent?: () => GjsParentModel | null | undefined };

export function isComponentUnderAncestor(
  ancestor: GjsParentModel | null | undefined,
  node: GjsParentModel | null | undefined
): boolean {
  if (!ancestor || !node) return false;
  let cur: GjsParentModel | null | undefined = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = typeof cur.parent === 'function' ? (cur.parent() ?? null) : null;
  }
  return false;
}
