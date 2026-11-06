<template>
  <div class="category-tree-node">
    <div
      class="category-tree-item"
      :class="{
        'is-selected': isSelected,
        'has-children': hasChildren,
        'is-expanded': isExpanded,
        'is-disabled': !isSelectable
      }"
      :style="{ paddingLeft: 16 + level * 20 + 'px' }"
    >
      <!-- 展开/折叠按钮 -->
      <span
        v-if="hasChildren"
        class="category-tree-item__expand"
        @click.stop="handleToggle"
      >
        <svg
          class="expand-icon"
          :class="{ 'is-expanded': isExpanded }"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </span>
      <span v-else class="category-tree-item__expand-placeholder"></span>

      <!-- 单选框 -->
      <span
        class="category-tree-item__radio"
        :class="{ 'is-disabled': !isSelectable }"
        @click.stop="handleSelect"
      >
        <span class="radio-box" :class="{ 'is-checked': isSelected }">
          <span v-if="isSelected" class="radio-dot"></span>
        </span>
      </span>

      <!-- 图标 -->
      <span
        class="category-tree-item__icon"
        :class="{ 'is-disabled': !isSelectable }"
        @click.stop="handleSelect"
      >
        <svg
          v-if="hasChildren"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
        >
          <path
            d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
          />
        </svg>
        <svg
          v-else
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <line x1="9" y1="9" x2="15" y2="9" />
          <line x1="9" y1="12" x2="15" y2="12" />
          <line x1="9" y1="15" x2="11" y2="15" />
        </svg>
      </span>

      <!-- 分类名称 -->
      <span
        class="category-tree-item__name"
        :class="{ 'is-disabled': !isSelectable }"
        @click.stop="handleSelect"
      >
        {{ category.categoryName }}
      </span>
    </div>
    <div
      v-if="hasChildren && isExpanded && category.children"
      class="category-tree-children"
    >
      <category-tree-node
        v-for="child in category.children"
        :key="child.categoryId"
        :category="child"
        :selected-id="selectedId"
        :expanded-ids="expandedIds"
        :level="level + 1"
        :max-level="maxLevel"
        :min-level="minLevel"
        :selection-mode="selectionMode"
        :current-level="childLevel"
        @select="$emit('select', $event)"
        @toggle="$emit('toggle', $event)"
      />
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'CategoryTreeNode'
};
</script>

<script lang="ts" setup>
import { computed, withDefaults } from 'vue';
import type { UserVideoCategoryTreeItem } from '@/apis/user-video-category';

const props = withDefaults(
  defineProps<{
    category: UserVideoCategoryTreeItem & { children?: unknown[] };
    selectedId?: number | null;
    expandedIds: Set<number>;
    level?: number;
    /** 允许选择的最大层级，null表示不限制 */
    maxLevel?: number | null;
    /** 允许选择的最小层级（含），null 表示 1 */
    minLevel?: number | null;
    /** 选择规则：节点自身层级 / 节点分支深度 */
    selectionMode?: 'node-level' | 'hierarchy-depth';
    /** 当前层级（用于递归计算） */
    currentLevel?: number;
  }>(),
  {
    selectedId: null,
    level: 0,
    maxLevel: null,
    minLevel: null,
    selectionMode: 'node-level',
    currentLevel: 1
  }
);

const emit = defineEmits(['select', 'toggle']);

const category = computed(
  () => props.category as UserVideoCategoryTreeItem & { children?: any[] }
);
const expandedIds = computed(() => props.expandedIds as Set<number>);

const isExpanded = computed(() =>
  expandedIds.value.has(category.value.categoryId)
);
const isSelected = computed(
  () => props.selectedId === category.value.categoryId
);
const hasChildren = computed(() => category.value.hasChildren);
const level = computed(() => props.level ?? 0);

/** 当前节点层级：优先使用接口返回的 level，与弹窗「确定」校验一致 */
const nodeLevel = computed(() => {
  const lv = (category.value as { level?: number }).level;
  if (typeof lv === 'number' && !Number.isNaN(lv)) {
    return lv;
  }
  return props.currentLevel;
});

/** 当前节点是否可被选择 */
const isSelectable = computed(() => {
  // 3级组件按“分支深度”判定：如 test(1->2->3) 应可选。
  if (props.selectionMode === 'hierarchy-depth') {
    const requiredDepth = props.maxLevel ?? props.minLevel ?? 1;
    return getBranchDepth(category.value, props.currentLevel) >= requiredDepth;
  }
  const min = props.minLevel ?? 1;
  const max = props.maxLevel;
  const lv = nodeLevel.value;
  if (max === null || max === undefined) {
    return lv >= min;
  }
  return lv >= min && lv <= max;
});

/** 子节点层级 */
const childLevel = computed(() => props.currentLevel + 1);

function getNodeLevel(
  node: UserVideoCategoryTreeItem & { children?: any[] },
  fallbackLevel: number
): number {
  const lv = (node as { level?: number }).level;
  if (typeof lv === 'number' && !Number.isNaN(lv)) {
    return lv;
  }
  return fallbackLevel;
}

function getBranchDepth(
  node: UserVideoCategoryTreeItem & { children?: any[] },
  fallbackLevel: number
): number {
  const current = getNodeLevel(node, fallbackLevel);
  const children = node.children || [];
  if (children.length === 0) return 1;
  let maxDepth = 1;
  for (const child of children) {
    const depth = 1 + getBranchDepth(child as any, current + 1);
    if (depth > maxDepth) maxDepth = depth;
  }
  return maxDepth;
}

const handleToggle = () => {
  emit('toggle', category.value.categoryId);
};

const handleSelect = () => {
  if (!isSelectable.value) return;
  emit('select', category.value);
};
</script>

<style lang="scss" scoped>
.category-tree-node {
  // 递归组件
}

.category-tree-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
  border-radius: 6px;
  margin: 2px 8px;

  &:hover {
    background-color: rgba(15, 118, 110, 0.08);
  }

  &.is-selected {
    background-color: rgba(15, 118, 110, 0.12);

    .category-tree-item__name {
      color: #0F766E;
      font-weight: 500;
    }

    .category-tree-item__icon {
      color: #0F766E;
    }
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.6;

    &:hover {
      background-color: transparent;
    }
  }
}

.category-tree-item__expand {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 4px;
  cursor: pointer;
  color: #64748B;
  transition: all 0.2s ease;

  &:hover {
    color: #172554;
    background-color: rgba(11, 18, 32, 0.04);
    border-radius: 4px;
  }

  .expand-icon {
    width: 14px;
    height: 14px;
    transition: transform 0.2s ease;

    &.is-expanded {
      transform: rotate(90deg);
    }
  }
}

.category-tree-item__expand-placeholder {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-right: 4px;
}

.category-tree-item__radio {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 8px;
  cursor: pointer;
  flex-shrink: 0;

  &.is-disabled {
    cursor: not-allowed;

    .radio-box {
      border-color: #F1F5F9;
      background-color: #F8FAFC;

      &:hover {
        border-color: #F1F5F9;
      }
    }
  }
}

.radio-box {
  width: 16px;
  height: 16px;
  border: 2px solid #E2E8F0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;

  &:hover {
    border-color: #94A3B8;
  }

  &.is-checked {
    border-color: #0F766E;
    background-color: #0F766E;

    .radio-dot {
      width: 6px;
      height: 6px;
      background-color: #FFFFFF;
      border-radius: 50%;
    }
  }
}

.radio-dot {
  display: block;
}

.category-tree-item__icon {
  width: 18px;
  height: 18px;
  margin-right: 8px;
  cursor: pointer;
  color: #64748B;
  flex-shrink: 0;
  transition: color 0.2s ease;

  svg {
    width: 100%;
    height: 100%;
  }

  &:hover {
    color: #475569;
  }

  &.is-disabled {
    cursor: not-allowed;
    color: #E2E8F0;

    &:hover {
      color: #E2E8F0;
    }
  }
}

.category-tree-item__name {
  flex: 1;
  font-size: 14px;
  color: #172554;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  line-height: 1.4;
  transition: color 0.2s ease;

  &:hover {
    color: #172554;
  }

  &.is-disabled {
    cursor: not-allowed;
    color: #64748B;

    &:hover {
      color: #64748B;
    }
  }
}

.category-tree-children {
  position: relative;

  &::before {
    content: '';
    position: absolute;
    left: 26px;
    top: 0;
    bottom: 8px;
    width: 1px;
    background: linear-gradient(to bottom, #F1F5F9, transparent);
    /* 装饰线不参与命中，否则会盖住子行左侧展开按钮区域导致无法点击 */
    pointer-events: none;
  }
}
</style>
