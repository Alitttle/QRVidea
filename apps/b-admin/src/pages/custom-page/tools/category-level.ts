/**
 * 分类组件层级选择相关的纯工具函数。
 *
 * 不同"分类预设"（level1-tabs / level1-grid / level2-section / level3-sidebar …）
 * 对分类选择器有不同约束：
 * - 最大 / 最小允许层级
 * - 选择模式：node-level（按被选节点所在层级）或 hierarchy-depth（按分支深度）
 *
 * 这里把判断逻辑集中，方便编辑器初次插入和双击再编辑时复用。
 */

export type CategorySelectionMode = 'node-level' | 'hierarchy-depth';

/**
 * 分类选择器允许的最大层级（含）。
 * null 代表不限制。
 */
export function getCategoryLevelLimit(categoryType: string): number | null {
  if (
    categoryType === 'level1-tabs' ||
    categoryType === 'level1-grid' ||
    categoryType === 'level1-list' ||
    categoryType === 'video-list-tabs'
  ) {
    // 这几个组件展示"下一层分组"，按分支深度判定至少要有一层子级
    return 2;
  }
  if (categoryType.startsWith('level1')) {
    return 1;
  }
  if (categoryType === 'level2-section') {
    // 分组展示：仅允许选择三级分类（与 getCategoryMinLevel 配合）
    return 3;
  }
  if (categoryType.startsWith('level2')) {
    return 2;
  }
  if (categoryType.startsWith('level3')) {
    return 4; // 三级侧边栏升级为四级结构
  }
  return null;
}

/** 分类选择器可选的最小层级（含）；null 代表 1。 */
export function getCategoryMinLevel(categoryType: string): number | null {
  if (categoryType === 'level2-section') {
    return 3;
  }
  return null;
}

/** 分类选择器的选择模式。 */
export function getCategorySelectionMode(
  categoryType: string
): CategorySelectionMode {
  if (
    categoryType === 'level1-tabs' ||
    categoryType === 'level1-grid' ||
    categoryType === 'level1-list' ||
    categoryType === 'video-list-tabs' ||
    categoryType === 'level2-section' ||
    categoryType.startsWith('level3')
  ) {
    // 三级组件按分支深度判定：1->2->3 的一级节点也可选
    return 'hierarchy-depth';
  }
  return 'node-level';
}
