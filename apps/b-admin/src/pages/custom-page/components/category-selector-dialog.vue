<template>
  <plv-dialog
    :visible="visible"
    :title="t('custom_page_editor.category_selector_title')"
    width="720px"
    :close-on-click-modal="false"
    @visibleChange="onVisibleChange"
  >
    <div class="category-selector-dialog">
      <div v-if="loading" class="category-selector-dialog__loading">
        <plv-loading />
        <span>{{ t('custom_page_editor.category_selector_loading') }}</span>
      </div>
      <div
        v-else-if="categoryTree.length === 0"
        class="category-selector-dialog__empty"
      >
        <div class="empty-icon">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path
              d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
            />
          </svg>
        </div>
        <p class="category-selector-dialog__empty-text">
          {{ t('custom_page_editor.category_selector_empty') }}
        </p>
        <pwc-button type="primary" @click="goCreateCategory">
          {{ t('custom_page_editor.category_selector_create') }}
        </pwc-button>
      </div>
      <div v-else class="category-selector-dialog__content">
        <div class="category-selector-dialog__sidebar">
          <div class="category-selector-dialog__tree">
            <category-tree-node
              v-for="category in categoryTree"
              :key="category.categoryId"
              :category="category"
              :selected-id="selectedCategoryId"
              :expanded-ids="expandedIds"
              :max-level="props.maxLevel ?? undefined"
              :min-level="props.minLevel ?? undefined"
              :selection-mode="props.selectionMode ?? 'node-level'"
              :current-level="1"
              @select="handleSelectCategory"
              @toggle="handleToggleExpand"
            />
          </div>
        </div>
        <div class="category-selector-dialog__detail">
          <div v-if="selectedCategory" class="category-detail">
            <div class="category-detail__header">
              <div class="category-detail__title">
                {{ selectedCategory.categoryName }}
              </div>
              <div class="category-detail__breadcrumb">
                {{ categoryBreadcrumb }}
              </div>
            </div>
            <div class="category-detail__info">
              <div class="category-detail__stat">
                <span class="category-detail__stat-label">
                  {{ t('custom_page_editor.category_selector_id') }}
                </span>
                <span class="category-detail__stat-value">
                  {{ selectedCategory.categoryId }}
                </span>
              </div>
              <div
                v-if="selectedCategory.hasChildren"
                class="category-detail__stat"
              >
                <span class="category-detail__stat-label">
                  {{ t('custom_page_editor.category_selector_has_children') }}
                </span>
              </div>
            </div>

            <!-- 分类内容列表 -->
            <div class="category-detail__content">
              <div class="category-detail__content-title">
                {{ t('custom_page_editor.category_selector_content') }}
                <span
                  v-if="!categoryItemsLoading"
                  class="category-detail__content-count"
                >
                  {{
                    t('custom_page_editor.category_selector_content_count', {
                      count: categoryItemsTotal
                    })
                  }}
                </span>
              </div>

              <div
                v-if="categoryItemsLoading"
                class="category-detail__content-loading"
              >
                <plv-loading />
                <span>
                  {{
                    t('custom_page_editor.category_selector_loading_content')
                  }}
                </span>
              </div>

              <div
                v-else-if="categoryItems.length === 0"
                class="category-detail__content-empty"
              >
                {{ t('custom_page_editor.category_selector_no_content') }}
              </div>

              <div
                v-else
                class="category-detail__content-list"
                @scroll.passive="onCategoryItemsScroll"
              >
                <div
                  v-for="(item, index) in categoryItems"
                  :key="item.relationId || index"
                  class="category-content-item"
                >
                  <span
                    class="category-content-item__type"
                    :data-type="item.itemType"
                  >
                    <svg
                      v-if="item.itemType === 'video'"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                    >
                      <rect x="2" y="2" width="20" height="20" rx="2.18" />
                      <line x1="7" y1="2" x2="7" y2="22" />
                      <line x1="17" y1="2" x2="17" y2="22" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <line x1="2" y1="7" x2="7" y2="7" />
                      <line x1="2" y1="17" x2="7" y2="17" />
                      <line x1="17" y1="17" x2="22" y2="17" />
                      <line x1="17" y1="7" x2="22" y2="7" />
                    </svg>
                    <svg
                      v-else
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                    >
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path
                        d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
                      />
                    </svg>
                  </span>
                  <span class="category-content-item__info">
                    <span
                      v-if="item.itemType === 'video'"
                      class="category-content-item__title"
                    >
                      {{ getVideoTitle(item, index) }}
                    </span>
                    <span v-else class="category-content-item__title">
                      {{ getColumnTitle(item, index) }}
                    </span>
                  </span>
                </div>
                <div
                  v-if="categoryItemsLoadingMore"
                  class="category-detail__content-more"
                >
                  <plv-loading />
                  <span>
                    {{ t('custom_page_editor.category_selector_loading_more') }}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="category-detail category-detail--empty">
            <div class="category-detail__placeholder">
              <div class="category-detail__placeholder-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                >
                  <path
                    d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
                  />
                </svg>
              </div>
              <div class="category-detail__placeholder-text">
                {{ t('custom_page_editor.category_selector_pick_hint') }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="category-selector-dialog__footer">
        <PwcButton type="ordinary" @click="close">
          {{ t('custom_page_editor.selector_cancel') }}
        </PwcButton>
        <PwcButton type="primary" :disabled="confirmDisabled" @click="confirm">
          {{ t('custom_page_editor.selector_ok') }}
        </PwcButton>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, watch, computed } from 'vue';
import {
  Dialog as PlvDialog,
  Toast,
  Loading as PlvLoading
} from '@polyv/polyv-ui/lib-admin';
import { PwcButton } from '@polyv/vue-components';
import { useRouter } from '@/hooks/use-router';
import {
  getUserVideoCategoryTreeApi,
  getUserCategoryItemsApi,
  type UserVideoCategoryTreeItem,
  type UserCategoryItem
} from '@/apis/user-video-category';
import type { GetVideoListItem } from '@/types/secure-video';
import type { VideoColumnItem } from '@/apis/video-column';
import CategoryTreeNode from './category-tree-node.vue';
import { useI18n } from '@/intl/i18n';

const CATEGORY_ITEMS_PAGE_SIZE = 10;
/** 触底提前量（px），避免要滚到最底才触发 */
const CATEGORY_ITEMS_SCROLL_THRESHOLD = 72;

const { t } = useI18n();

const props = defineProps<{
  visible: boolean;
  /** 允许选择的最大层级，null表示不限制 */
  maxLevel?: number | null;
  /** 允许选择的最小层级（含），null 表示 1 */
  minLevel?: number | null;
  /** 选择规则：节点自身层级 / 节点分支深度 */
  selectionMode?: 'node-level' | 'hierarchy-depth';
}>();

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (
    e: 'confirm',
    payload: {
      categoryId: number | null;
      category?: UserVideoCategoryTreeItem;
      categoryPath?: UserVideoCategoryTreeItem[];
    }
  ): void;
}>();

const router = useRouter();
const loading = ref(false);
const categoryItemsLoading = ref(false);
const categoryItemsLoadingMore = ref(false);
const categoryItemsTotal = ref(0);
/** 下一页页码（1-based），首屏加载完成后指向下一段 */
const categoryItemsNextPage = ref(1);
/** 防止快速切换分类时旧请求覆盖新列表 */
const categoryItemsLoadGen = ref(0);
const categoryTree = ref<(UserVideoCategoryTreeItem & { children?: any[] })[]>(
  []
);
const selectedCategoryId = ref<number | null>(null);
const expandedIds = ref<Set<number>>(new Set());
const categoryItems = ref<UserCategoryItem[]>([]);

let categoryItemsScrollThrottle: ReturnType<typeof setTimeout> | null = null;

// 查找分类及其路径
function findCategoryById(
  categories: (UserVideoCategoryTreeItem & { children?: any[] })[],
  id: number | null,
  path: UserVideoCategoryTreeItem[] = []
): {
  category: UserVideoCategoryTreeItem & { children?: any[] };
  path: UserVideoCategoryTreeItem[];
} | null {
  if (id === null) return null;

  for (const cat of categories) {
    if (cat.categoryId === id) {
      return { category: cat, path: [...path, cat] };
    }
    if (cat.children) {
      const found = findCategoryById(cat.children, id, [...path, cat]);
      if (found) return found;
    }
  }
  return null;
}

// 构建分类树（递归加载）
async function buildCategoryTree(
  parentId?: number
): Promise<(UserVideoCategoryTreeItem & { children?: any[] })[]> {
  const categories = await getUserVideoCategoryTreeApi({ parentId });
  const result: (UserVideoCategoryTreeItem & { children?: any[] })[] = [];

  for (const cat of categories) {
    const node: UserVideoCategoryTreeItem & { children?: any[] } = { ...cat };
    if (cat.hasChildren) {
      // 预加载一层子分类
      node.children = await buildCategoryTree(cat.categoryId);
    }
    result.push(node);
  }

  return result;
}

// 加载分类数据
const loadCategories = async () => {
  loading.value = true;
  try {
    categoryTree.value = await buildCategoryTree();
    // 默认展开第一级（须替换 Set 引用，原地 add 不会触发子组件更新）
    const nextExpanded = new Set<number>();
    categoryTree.value.forEach((cat) => {
      if (cat.hasChildren) {
        nextExpanded.add(cat.categoryId);
      }
    });
    expandedIds.value = nextExpanded;
  } catch (e) {
    Toast.error(t('custom_page_editor.toast_load_categories_failed'));
    categoryTree.value = [];
  } finally {
    loading.value = false;
  }
};

const selectedCategory = computed(() => {
  if (selectedCategoryId.value === null) return null;
  const found = findCategoryById(categoryTree.value, selectedCategoryId.value);
  return found?.category || null;
});

const categoryBreadcrumb = computed(() => {
  if (selectedCategoryId.value === null)
    return t('custom_page_editor.category_selector_all');
  const found = findCategoryById(categoryTree.value, selectedCategoryId.value);
  if (!found) return '';
  return found.path.map((p) => p.categoryName).join(' > ');
});

const confirmDisabled = computed(() => {
  if (selectedCategoryId.value === null) return true;
  const cat = selectedCategory.value;
  if (!cat) return true;
  return !isCategorySelectable(cat, 1);
});

const onVisibleChange = (v: boolean) => {
  emit('update:visible', v);
};

const close = () => {
  emit('update:visible', false);
};

async function loadCategoryItemsFirstPage(categoryId: number) {
  const gen = ++categoryItemsLoadGen.value;
  categoryItemsLoading.value = true;
  categoryItemsLoadingMore.value = false;
  categoryItems.value = [];
  categoryItemsTotal.value = 0;
  categoryItemsNextPage.value = 1;
  try {
    const res = await getUserCategoryItemsApi(categoryId, {
      page: 1,
      pageSize: CATEGORY_ITEMS_PAGE_SIZE
    });
    if (gen !== categoryItemsLoadGen.value) {
      return;
    }
    categoryItems.value = res.list;
    categoryItemsTotal.value = res.total;
    categoryItemsNextPage.value = res.page + 1;
  } catch {
    if (gen !== categoryItemsLoadGen.value) {
      return;
    }
    Toast.error(t('custom_page_editor.toast_load_category_content_failed'));
    categoryItems.value = [];
    categoryItemsTotal.value = 0;
  } finally {
    if (gen === categoryItemsLoadGen.value) {
      categoryItemsLoading.value = false;
    }
  }
}

async function loadCategoryItemsNextPage() {
  const categoryId = selectedCategoryId.value;
  if (categoryId == null) {
    return;
  }
  if (
    categoryItemsLoading.value ||
    categoryItemsLoadingMore.value ||
    categoryItems.value.length >= categoryItemsTotal.value
  ) {
    return;
  }
  const gen = categoryItemsLoadGen.value;
  const page = categoryItemsNextPage.value;
  categoryItemsLoadingMore.value = true;
  try {
    const res = await getUserCategoryItemsApi(categoryId, {
      page,
      pageSize: CATEGORY_ITEMS_PAGE_SIZE
    });
    if (gen !== categoryItemsLoadGen.value) {
      return;
    }
    categoryItems.value = [...categoryItems.value, ...res.list];
    categoryItemsTotal.value = res.total;
    categoryItemsNextPage.value = page + 1;
  } catch {
    if (gen === categoryItemsLoadGen.value) {
      Toast.error(t('custom_page_editor.toast_load_more_failed'));
    }
  } finally {
    if (gen === categoryItemsLoadGen.value) {
      categoryItemsLoadingMore.value = false;
    }
  }
}

function onCategoryItemsScroll(e: Event) {
  const el = e.target as HTMLElement;
  if (categoryItemsScrollThrottle != null) {
    clearTimeout(categoryItemsScrollThrottle);
  }
  categoryItemsScrollThrottle = setTimeout(() => {
    categoryItemsScrollThrottle = null;
    if (!el) {
      return;
    }
    const nearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight <
      CATEGORY_ITEMS_SCROLL_THRESHOLD;
    if (nearBottom) {
      void loadCategoryItemsNextPage();
    }
  }, 120);
}

const handleSelectCategory = async (
  category: UserVideoCategoryTreeItem | null
) => {
  selectedCategoryId.value = category?.categoryId ?? null;

  if (category?.categoryId) {
    await loadCategoryItemsFirstPage(category.categoryId);
  } else {
    categoryItemsLoadGen.value++;
    categoryItems.value = [];
    categoryItemsTotal.value = 0;
    categoryItemsNextPage.value = 1;
    categoryItemsLoading.value = false;
    categoryItemsLoadingMore.value = false;
  }
};

const handleToggleExpand = (categoryId: number) => {
  const next = new Set(expandedIds.value);
  if (next.has(categoryId)) {
    next.delete(categoryId);
  } else {
    next.add(categoryId);
  }
  expandedIds.value = next;
};

const goCreateCategory = () => {
  const { href } = router.resolve({ path: '/secure/user-video-category' });
  window.open(href, '_blank', 'noopener,noreferrer');
  close();
};

const confirm = () => {
  let categoryPath: UserVideoCategoryTreeItem[] | undefined;
  if (selectedCategoryId.value !== null) {
    const found = findCategoryById(
      categoryTree.value,
      selectedCategoryId.value
    );
    categoryPath = found?.path;
  }
  emit('confirm', {
    categoryId: selectedCategoryId.value,
    category: selectedCategory.value || undefined,
    categoryPath
  });
  close();
};

// 获取视频标题（列表接口已带 detail）
const getVideoTitle = (item: UserCategoryItem, index: number): string => {
  if (item.itemType !== 'video') {
    return t('custom_page_editor.category_selector_video_fallback', {
      n: index + 1
    });
  }
  const d = item.detail as GetVideoListItem | null | undefined;
  return (
    d?.title ||
    item.videoPoolId ||
    t('custom_page_editor.category_selector_video_fallback', { n: index + 1 })
  );
};

// 获取专栏标题
const getColumnTitle = (item: UserCategoryItem, index: number): string => {
  if (item.itemType !== 'column') {
    return t('custom_page_editor.category_selector_column_fallback', {
      n: index + 1
    });
  }
  const d = item.detail as VideoColumnItem | null | undefined;
  return (
    d?.columnName ||
    t('custom_page_editor.category_selector_column_fallback', {
      n: item.columnId
    })
  );
};

function getNodeLevel(node: UserVideoCategoryTreeItem, fallbackLevel: number) {
  const lv = (node as { level?: number }).level;
  if (typeof lv === 'number' && !Number.isNaN(lv)) {
    return lv;
  }
  return fallbackLevel;
}

function getBranchDepth(
  node: UserVideoCategoryTreeItem,
  fallbackLevel: number
) {
  const current = getNodeLevel(node, fallbackLevel);
  const children = ((node as { children?: UserVideoCategoryTreeItem[] })
    .children || []) as UserVideoCategoryTreeItem[];
  if (children.length === 0) return 1;
  let maxDepth = 1;
  for (const child of children) {
    const depth = 1 + getBranchDepth(child, current + 1);
    if (depth > maxDepth) maxDepth = depth;
  }
  return maxDepth;
}

function isCategorySelectable(
  node: UserVideoCategoryTreeItem,
  fallbackLevel: number
) {
  if (props.selectionMode === 'hierarchy-depth') {
    const requiredDepth = props.maxLevel ?? props.minLevel ?? 1;
    return getBranchDepth(node, fallbackLevel) >= requiredDepth;
  }
  const min = props.minLevel ?? 1;
  const max = props.maxLevel;
  const lv = getNodeLevel(node, fallbackLevel);
  if (max === null || max === undefined) {
    return lv >= min;
  }
  return lv >= min && lv <= max;
}

watch(
  () => props.visible,
  (v) => {
    if (categoryItemsScrollThrottle != null) {
      clearTimeout(categoryItemsScrollThrottle);
      categoryItemsScrollThrottle = null;
    }
    if (v) {
      categoryItemsLoadGen.value++;
      selectedCategoryId.value = null;
      expandedIds.value = new Set();
      categoryItems.value = [];
      categoryItemsTotal.value = 0;
      categoryItemsNextPage.value = 1;
      categoryItemsLoading.value = false;
      categoryItemsLoadingMore.value = false;
      loadCategories();
    }
  }
);
</script>

<style lang="scss" scoped>
.category-selector-dialog {
  min-height: 480px;
  max-height: 600px;
  display: flex;
  flex-direction: column;
}

.category-selector-dialog__loading {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 400px;
  color: #64748B;
  font-size: 14px;
}

.category-selector-dialog__empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 400px;
  text-align: center;
  background: #F8FAFC;
}

.category-selector-dialog__empty-text {
  margin: 0 0 16px;
  font-size: 14px;
  color: #64748B;
}

.empty-icon {
  width: 48px;
  height: 48px;
  margin-bottom: 12px;
  color: #E2E8F0;

  svg {
    width: 100%;
    height: 100%;
  }
}

.category-selector-dialog__content {
  display: flex;
  height: 480px;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  overflow: hidden;
  background: #FFFFFF;
}

.category-selector-dialog__sidebar {
  width: 300px;
  background: #FFFFFF;
  border-right: 1px solid #F1F5F9;
  overflow-y: auto;
  padding: 8px 0;
}

.category-selector-dialog__tree {
  padding: 4px 0;
}

.category-selector-dialog__detail {
  flex: 1;
  padding: 24px;
  background: #F8FAFC;
  overflow-y: auto;
}

.category-detail {
  height: 100%;
}

.category-detail--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.category-detail__placeholder {
  text-align: center;
  color: #64748B;
}

.category-detail__placeholder-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto 16px;
  color: #E2E8F0;
}

.category-detail__placeholder-text {
  font-size: 14px;
}

.category-detail__header {
  margin-bottom: 20px;
  padding: 16px;
  background: #FFFFFF;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(11, 18, 32, 0.05);
}

.category-detail__title {
  font-size: 18px;
  font-weight: 600;
  color: #172554;
  margin-bottom: 6px;
}

.category-detail__breadcrumb {
  font-size: 13px;
  color: #64748B;
}

.category-detail__info {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}

.category-detail__stat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  padding: 6px 12px;
  background: #FFFFFF;
  border-radius: 6px;
  box-shadow: 0 1px 2px rgba(11, 18, 32, 0.05);
}

.category-detail__stat-label {
  color: #64748B;
}

.category-detail__stat-value {
  color: #172554;
  font-weight: 500;
}

.category-detail__content {
  background: #FFFFFF;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(11, 18, 32, 0.05);
  padding: 16px;
}

.category-detail__content-title {
  font-size: 14px;
  font-weight: 600;
  color: #172554;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.category-detail__content-count {
  font-size: 13px;
  color: #64748B;
  font-weight: 500;
  padding: 2px 8px;
  background: #F8FAFC;
  border-radius: 12px;
}

.category-detail__content-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px;
  color: #64748B;
  font-size: 13px;
}

.category-detail__content-empty {
  padding: 32px;
  text-align: center;
  color: #64748B;
  font-size: 13px;
  background: #F8FAFC;
  border-radius: 6px;
  border: 1px dashed #F1F5F9;
}

.category-detail__content-list {
  max-height: 300px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.category-detail__content-more {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 8px;
  font-size: 12px;
  color: #64748B;
}

.category-content-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background-color: #F8FAFC;
  }

  &:not(:last-child) {
    margin-bottom: 2px;
  }
}

.category-content-item__type {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 6px;

  svg {
    width: 16px;
    height: 16px;
  }

  &[data-type='video'] {
    color: #0F766E;
    background: rgba(15, 118, 110, 0.08);
  }

  &[data-type='column'] {
    color: #0F766E;
    background: rgba(15, 118, 110, 0.08);
  }
}

.category-content-item__info {
  flex: 1;
  min-width: 0;
}

.category-content-item__title {
  color: #172554;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: block;
  font-weight: 500;
}

.category-selector-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
