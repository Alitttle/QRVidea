<template>
  <div class="user-video-category-page">
    <secure-page-panel>
      <page-section-header :title="t('user_video_category.page_title')" />
      <div class="page-content">
        <div class="group-sidebar category-sidebar">
          <div class="group-list">
            <div
              class="group-item"
              :class="{ active: selectedCategoryId === null }"
              @click="handleCategorySelect(null)"
            >
              <span class="group-expand-icon" aria-hidden="true"></span>
              <span class="group-name">
                {{ t('user_video_category.all_categories') }}
              </span>
              <div class="group-action-wrap" @click.stop>
                <span
                  class="group-action-btn always-visible"
                  @click="openCreateDialog(null)"
                >
                  <PwcIconAdd />
                </span>
              </div>
            </div>
            <div
              v-for="row in categoryList"
              :key="row.categoryId"
              class="group-item"
              :class="{ active: selectedCategoryId === row.categoryId }"
              @click="handleCategoryRowClick(row)"
            >
              <span
                v-if="row.hasChildren"
                class="group-expand-icon"
                @click.stop="handleToggleCategoryExpand(row)"
              >
                <pwc-icon-caret-down v-if="row.isExpanded" />
                <pwc-icon-caret-right v-else />
              </span>
              <span v-else class="group-expand-icon" aria-hidden="true"></span>
              <span
                class="group-name"
                :title="row.categoryName"
                :style="{ paddingLeft: `${row.level * 16}px` }"
              >
                {{ row.categoryName }}
              </span>
              <div class="group-action-wrap" @click.stop>
                <span class="group-action-btn" @click="openCreateDialog(row)">
                  <PwcIconAdd />
                </span>
                <pwc-dropdown trigger="click" placement="bottom-end">
                  <span class="group-action-btn">
                    <PwcIconMore />
                  </span>
                  <template #dropdown>
                    <pwc-dropdown-menu>
                      <pwc-dropdown-item @click="openEditDialog(row)">
                        {{ t('user_video_category.edit') }}
                      </pwc-dropdown-item>
                      <pwc-dropdown-item
                        type="danger"
                        @click="handleDeleteCategory(row)"
                      >
                        {{ t('user_video_category.delete') }}
                      </pwc-dropdown-item>
                    </pwc-dropdown-menu>
                  </template>
                </pwc-dropdown>
              </div>
            </div>
          </div>
        </div>

        <div class="detail-panel">
          <template v-if="selectedCategoryId != null">
            <div class="detail-head">
              <div class="detail-title-row">
                <h2 class="detail-title" :title="selectedTitle">
                  {{ selectedTitle }}
                </h2>
                <div class="detail-title-row-actions">
                  <cuplayer-button type="new" @click="openAddContentDialog">
                    + {{ t('user_video_category.add_content') }}
                  </cuplayer-button>
                </div>
              </div>
              <div class="breadcrumb">{{ breadcrumbText }}</div>
              <div class="summary">
                {{
                  t('user_video_category.total_items', { count: itemsTotal })
                }}
              </div>
            </div>

            <div v-if="itemsLoading" class="items-loading">
              <plv-loading />
              <span>{{ t('user_video_category.loading') }}</span>
            </div>
            <div v-else-if="displayRows.length === 0" class="items-empty">
              {{ t('user_video_category.empty_items') }}
            </div>
            <div v-else class="items-panel">
              <div class="items-list">
                <div class="items-list-heading">
                  <div class="item-thumb item-thumb--heading" />
                  <div class="item-body item-body--heading">
                    {{ t('user_video_category.col_content') }}
                  </div>
                  <div class="item-col-type">
                    {{ t('user_video_category.col_type') }}
                  </div>
                  <div class="item-sort item-sort--heading">
                    {{ t('user_video_category.col_sort') }}
                  </div>
                  <div class="item-actions item-actions--heading">
                    {{ t('user_video_category.col_actions') }}
                  </div>
                </div>
                <div
                  v-for="(row, rowIndex) in displayRows"
                  :key="`${row.itemType}-${row.relationId}`"
                  class="item-row"
                >
                  <div class="item-thumb">
                    <img v-if="row.cover" :src="row.cover" alt="" />
                    <div v-else class="item-thumb-placeholder" />
                  </div>
                  <div class="item-body">
                    <div class="item-title">{{ row.title }}</div>
                    <div class="item-meta">{{ row.metaLine }}</div>
                  </div>
                  <div class="item-col-type">
                    <span
                      class="item-tag"
                      :class="
                        row.itemType === 'column'
                          ? 'item-tag--column'
                          : 'item-tag--video'
                      "
                    >
                      {{ row.tag }}
                    </span>
                  </div>
                  <div class="item-sort">
                    {{
                      calculateCurrentIndex(itemsPage, itemsPageSize, rowIndex)
                    }}
                  </div>
                  <div class="item-actions">
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleSortItem(row, rowIndex)"
                    >
                      {{ t('user_video_category.sort') }}
                    </cuplayer-button>
                    <cuplayer-button
                      link-btn
                      type="delete"
                      @click="removeItem(row.relationId)"
                    >
                      {{ t('user_video_category.remove') }}
                    </cuplayer-button>
                  </div>
                </div>
              </div>
              <div v-if="itemsTotal > 0" class="pagination-wrapper">
                <plv-config-provider :locale="polyvPaginationLocale">
                  <plv-pagination
                    v-model="itemsPage"
                    :page-size.sync="itemsPageSize"
                    :total-record="itemsTotal"
                    :page-sizes="[10, 20, 50]"
                    :layout="['prev', 'pager', 'next', 'total', 'sizes']"
                    align="right"
                    @currentChange="handleItemsPageChange"
                    @pageSizeChange="handleItemsPageSizeChange"
                  />
                </plv-config-provider>
              </div>
            </div>
          </template>
          <div v-else class="detail-empty">
            <p class="detail-empty__title">
              {{ t('user_video_category.empty_select_left') }}
            </p>
            <p
              class="detail-empty__hint"
              v-html="t('user_video_category.empty_select_left_hint_html')"
            ></p>
          </div>
        </div>
      </div>
    </secure-page-panel>

    <create-category-dialog
      :value="createDialogVisible"
      :loading="createLoading"
      @input="createDialogVisible = $event"
      @confirm="handleCreateCategory"
    />

    <edit-category-dialog
      :value="editDialogVisible"
      :loading="editLoading"
      :initial-name="editingCategory?.categoryName ?? ''"
      :initial-cover-url="editingCategory?.coverImageUrl ?? ''"
      :initial-description="editingCategory?.description ?? ''"
      @input="editDialogVisible = $event"
      @confirm="handleUpdateCategory"
    />

    <add-content-dialog
      :visible="addContentVisible"
      :category-id="selectedCategoryId ?? undefined"
      :excluded-video-ids="existingVideoPoolIds"
      :excluded-column-ids="existingColumnIds"
      :show-form-tab="false"
      :show-material-tabs="false"
      @update:visible="addContentVisible = $event"
      @success="onAddContentSuccess"
    />

    <plv-dialog
      v-model="showSortDialog"
      :title="t('user_video_category.sort_dialog_title')"
      width="360px"
      append-to-body
      @close="resetSortDialog"
    >
      <div class="sort-dialog-body">
        <plv-input
          v-model="sortDialogForm.newIndex"
          :placeholder="t('user_video_category.sort_dialog_placeholder')"
          type="number"
          min="1"
        />
      </div>
      <template #footer>
        <div class="dialog-footer sort-dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="handleSortCancel"
          >
            {{ t('user_video_category.cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            class="confirm-button"
            @click="handleSortConfirm"
          >
            {{ t('user_video_category.confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import {
  Dialog as PlvDialog,
  Input as PlvInput,
  Loading as PlvLoading,
  Pagination as PlvPagination,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcDropdown,
  PwcDropdownMenu,
  PwcDropdownItem,
  PwcIconCaretDown,
  PwcIconCaretRight,
  PwcIconMore,
  PwcIconAdd
} from '@polyv/vue-components';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CreateCategoryDialog, {
  type CreateCategoryConfirmPayload
} from './create-category-dialog.vue';
import EditCategoryDialog, {
  type EditCategoryConfirmPayload
} from './edit-category-dialog.vue';
import AddContentDialog from './add-content-dialog.vue';
import {
  getUserVideoCategoryTreeApi,
  createUserVideoCategoryApi,
  updateUserVideoCategoryApi,
  deleteUserVideoCategoryApi,
  getUserCategoryItemsApi,
  getAllUserCategoryItemsApi,
  removeUserCategoryItemApi,
  changeUserCategoryItemOrderApi,
  type UserVideoCategoryTreeItem,
  type UserCategoryItem,
  type UserCategoryItemVideo,
  type UserCategoryItemColumn
} from '@/apis/user-video-category';
import type { GetVideoListItem } from '@/types/secure-video';
import type { VideoColumnItem } from '@/apis/video-column';
import { getVideoCover } from '@/tools/common';
import { calculateCurrentIndex } from '@/tools/videoOrder';
import {
  breadcrumbChain,
  isSelectedInDeletedSubtree
} from '@/tools/user-video-category-sidebar.js';
import { plvConfirm } from '@/tools/components';
import dayjs from 'dayjs';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

interface CategoryListRow extends UserVideoCategoryTreeItem {
  level: number;
  isExpanded?: boolean;
}

interface DisplayRow {
  relationId: number;
  itemType: 'video' | 'column';
  title: string;
  metaLine: string;
  tag: string;
  cover?: string;
}

const categoryList = ref<CategoryListRow[]>([]);
const selectedCategoryId = ref<number | null>(null);
const selectedRow = ref<CategoryListRow | null>(null);
/** 刷新列表折叠后可能暂时不在扁平列表中，用于标题展示 */
const selectedCategoryMeta = ref<{ id: number; name: string } | null>(null);

const selectedTitle = computed(() => {
  const fromRow = selectedRow.value?.categoryName;
  if (fromRow) {
    return fromRow;
  }
  const m = selectedCategoryMeta.value;
  if (m && m.id === selectedCategoryId.value) {
    return m.name;
  }
  return '';
});

const createDialogVisible = ref(false);
const createLoading = ref(false);
const creatingParentId = ref<number | null>(null);

const editDialogVisible = ref(false);
const editLoading = ref(false);
const editingCategory = ref<CategoryListRow | null>(null);

const addContentVisible = ref(false);

const showSortDialog = ref(false);
const sortDialogForm = ref<{
  currentIndex: number;
  newIndex: number | string;
}>({
  currentIndex: 1,
  newIndex: 1
});

const displayRows = ref<DisplayRow[]>([]);
const rawItems = ref<UserCategoryItem[]>([]);
const itemsLoading = ref(false);
const itemsPage = ref(1);
const itemsPageSize = ref(10);
const itemsTotal = ref(0);

/** 全部分类下条目 id（用于「添加内容」排除已选；分页列表仅一页时仍要覆盖其它页） */
const fullCategoryItemIds = ref<{
  videoPoolIds: string[];
  columnIds: number[];
}>({ videoPoolIds: [], columnIds: [] });

const existingVideoPoolIds = computed(() => {
  const full = fullCategoryItemIds.value.videoPoolIds;
  if (full.length > 0) {
    return full;
  }
  return rawItems.value
    .filter((i) => i.itemType === 'video')
    .map((i) => (i as UserCategoryItemVideo).videoPoolId);
});

const existingColumnIds = computed(() => {
  const full = fullCategoryItemIds.value.columnIds;
  if (full.length > 0) {
    return full;
  }
  return rawItems.value
    .filter((i) => i.itemType === 'column')
    .map((i) => (i as UserCategoryItemColumn).columnId);
});

const breadcrumbText = computed(() => {
  if (selectedCategoryId.value == null) {
    return '';
  }
  const names = breadcrumbChain(selectedCategoryId.value, categoryList.value);
  if (!names.length) {
    return t('user_video_category.breadcrumb_root');
  }
  return `${t('user_video_category.breadcrumb_root')} / ${names.join(' / ')}`;
});

function mapToListRow(
  item: UserVideoCategoryTreeItem,
  level: number
): CategoryListRow {
  return {
    ...item,
    level,
    isExpanded: false
  };
}

function syncSelectedRowFromList() {
  if (selectedCategoryId.value == null) {
    return;
  }
  const found = categoryList.value.find(
    (r) => r.categoryId === selectedCategoryId.value
  );
  selectedRow.value = found ?? null;
}

async function fetchCategoryList() {
  try {
    const list = await getUserVideoCategoryTreeApi();
    categoryList.value = list.map((g) => mapToListRow(g, 0));
    syncSelectedRowFromList();
  } catch {
    // Toast from plugin
  }
}

async function handleToggleCategoryExpand(row: CategoryListRow) {
  if (!row.hasChildren) {
    return;
  }

  const index = categoryList.value.findIndex(
    (g) => g.categoryId === row.categoryId
  );
  if (index === -1) {
    return;
  }

  if (row.isExpanded) {
    const parentLevel = row.level;
    let removeCount = 0;
    for (let i = index + 1; i < categoryList.value.length; i++) {
      const item = categoryList.value[i];
      if (item.level <= parentLevel) {
        break;
      }
      removeCount++;
    }
    if (removeCount > 0) {
      categoryList.value.splice(index + 1, removeCount);
    }
    row.isExpanded = false;
    return;
  }

  try {
    const res = await getUserVideoCategoryTreeApi({
      parentId: row.categoryId
    });
    const children: CategoryListRow[] = res.map((child) =>
      mapToListRow(child, row.level + 1)
    );
    if (children.length) {
      categoryList.value.splice(index + 1, 0, ...children);
    }
    row.isExpanded = true;
  } catch {
    // Toast from plugin
  }
}

function handleCategorySelect(id: number | null) {
  selectedCategoryId.value = id;
  if (id == null) {
    selectedRow.value = null;
    selectedCategoryMeta.value = null;
    fullCategoryItemIds.value = { videoPoolIds: [], columnIds: [] };
    return;
  }
  const row = categoryList.value.find((r) => r.categoryId === id) ?? null;
  selectedRow.value = row;
  selectedCategoryMeta.value = row
    ? { id: row.categoryId, name: row.categoryName }
    : selectedCategoryMeta.value;
  itemsPage.value = 1;
  fullCategoryItemIds.value = { videoPoolIds: [], columnIds: [] };
  loadItems();
}

async function handleCategoryRowClick(row: CategoryListRow) {
  handleCategorySelect(row.categoryId);
  if (row.hasChildren) {
    await handleToggleCategoryExpand(row);
  }
}

function mapItemToDisplayRow(it: UserCategoryItem): DisplayRow {
  if (it.itemType === 'video') {
    const detail = it.detail as GetVideoListItem | null | undefined;
    if (detail) {
      return {
        relationId: it.relationId,
        itemType: 'video',
        title: detail.title || it.videoPoolId,
        metaLine: `${detail.ext?.duration || '--'} · ${detail.ptime ? dayjs(detail.ptime).format('YYYY-MM-DD') : ''}`,
        tag: t('user_video_category.tag_video'),
        cover: getVideoCover(detail)
      };
    }
    return {
      relationId: it.relationId,
      itemType: 'video',
      title: it.videoPoolId,
      metaLine: t('user_video_category.meta_unavailable'),
      tag: t('user_video_category.tag_video'),
      cover: undefined
    };
  }
  const detail = it.detail as VideoColumnItem | null | undefined;
  if (detail) {
    return {
      relationId: it.relationId,
      itemType: 'column',
      title: detail.columnName,
      metaLine: `${detail.videoCount ?? 0}${t('user_video_category.unit_videos')} · ${dayjs(detail.updated_at).format('YYYY-MM-DD')}`,
      tag: t('user_video_category.tag_column'),
      cover: detail.coverUrl
    };
  }
  return {
    relationId: it.relationId,
    itemType: 'column',
    title: `${t('user_video_category.column_prefix')} #${it.columnId}`,
    metaLine: t('user_video_category.meta_unavailable'),
    tag: t('user_video_category.tag_column'),
    cover: undefined
  };
}

async function refreshFullItemIds() {
  const cid = selectedCategoryId.value;
  if (cid == null) {
    fullCategoryItemIds.value = { videoPoolIds: [], columnIds: [] };
    return;
  }
  try {
    const all = await getAllUserCategoryItemsApi(cid, 100);
    const videoPoolIds: string[] = [];
    const columnIds: number[] = [];
    for (const item of all) {
      if (item.itemType === 'video') {
        videoPoolIds.push(item.videoPoolId);
      } else {
        columnIds.push(item.columnId);
      }
    }
    fullCategoryItemIds.value = { videoPoolIds, columnIds };
  } catch {
    fullCategoryItemIds.value = { videoPoolIds: [], columnIds: [] };
  }
}

async function loadItems() {
  if (selectedCategoryId.value == null) {
    return;
  }
  itemsLoading.value = true;
  try {
    const res = await getUserCategoryItemsApi(selectedCategoryId.value, {
      page: itemsPage.value,
      pageSize: itemsPageSize.value
    });
    itemsTotal.value = res.total;
    itemsPage.value = res.page;
    itemsPageSize.value = res.pageSize;
    rawItems.value = res.list;
    displayRows.value = res.list.map(mapItemToDisplayRow);

    const lastPage = Math.max(1, Math.ceil(res.total / res.pageSize) || 1);
    if (res.list.length === 0 && res.total > 0 && itemsPage.value > lastPage) {
      itemsPage.value = lastPage;
      await loadItems();
      return;
    }
  } finally {
    itemsLoading.value = false;
  }
  await refreshFullItemIds();
}

function handleItemsPageChange() {
  loadItems();
}

function handleItemsPageSizeChange() {
  itemsPage.value = 1;
  loadItems();
}

function openCreateDialog(parent: CategoryListRow | null) {
  if (parent != null && parent.level >= 4) {
    Toast.warning(t('user_video_category.toast_max_depth'));
    return;
  }
  creatingParentId.value = parent?.categoryId ?? null;
  createDialogVisible.value = true;
}

function openEditDialog(row: CategoryListRow) {
  editingCategory.value = row;
  editDialogVisible.value = true;
}

async function openAddContentDialog() {
  if (selectedCategoryId.value == null) {
    return;
  }
  await refreshFullItemIds();
  addContentVisible.value = true;
}

async function handleCreateCategory(payload: CreateCategoryConfirmPayload) {
  const trimmed = payload.categoryName.trim();
  if (!trimmed) {
    Toast.warning(t('user_video_category.toast_input_name'));
    return;
  }
  createLoading.value = true;
  try {
    await createUserVideoCategoryApi({
      categoryName: trimmed,
      parentId: creatingParentId.value != null ? creatingParentId.value : null,
      ...(payload.coverImageUrl
        ? { coverImageUrl: payload.coverImageUrl.trim() }
        : {}),
      ...(payload.description
        ? { description: payload.description.trim() }
        : {})
    });
    Toast.success(t('user_video_category.toast_create_ok'));
    creatingParentId.value = null;
    createDialogVisible.value = false;
    await fetchCategoryList();
  } catch {
    // Toast from plugin
  } finally {
    createLoading.value = false;
  }
}

async function handleUpdateCategory(payload: EditCategoryConfirmPayload) {
  const row = editingCategory.value;
  if (!row) {
    return;
  }
  const trimmed = payload.categoryName.trim();
  if (!trimmed) {
    Toast.warning(t('user_video_category.toast_input_name'));
    return;
  }
  editLoading.value = true;
  try {
    const body: Parameters<typeof updateUserVideoCategoryApi>[0] = {
      categoryId: row.categoryId,
      categoryName: trimmed
    };
    const prevCover = (row.coverImageUrl ?? '').toString().trim();
    const nextCover = payload.coverImageUrl.trim();
    if (nextCover !== prevCover) {
      body.coverImageUrl = nextCover === '' ? '' : nextCover;
    }
    const prevDesc = (row.description ?? '').toString().trim();
    const nextDesc = payload.description.trim();
    if (nextDesc !== prevDesc) {
      body.description = nextDesc === '' ? '' : nextDesc;
    }
    await updateUserVideoCategoryApi(body);
    Toast.success(t('user_video_category.toast_update_ok'));
    editDialogVisible.value = false;
    editingCategory.value = null;
    if (selectedCategoryId.value === row.categoryId) {
      selectedCategoryMeta.value = {
        id: row.categoryId,
        name: trimmed
      };
    }
    await fetchCategoryList();
    if (selectedCategoryId.value === row.categoryId) {
      await loadItems();
    }
  } catch {
    // Toast from plugin
  } finally {
    editLoading.value = false;
  }
}

async function handleDeleteCategory(row: CategoryListRow) {
  try {
    await plvConfirm({
      message: t('user_video_category.confirm_delete_category', {
        name: row.categoryName
      }),
      width: '400px'
    });
    await deleteUserVideoCategoryApi(row.categoryId);
    Toast.success(t('user_video_category.toast_delete_ok'));
    const sel = selectedCategoryId.value;
    if (
      sel != null &&
      isSelectedInDeletedSubtree(sel, row.categoryId, categoryList.value)
    ) {
      selectedCategoryId.value = null;
      selectedRow.value = null;
      selectedCategoryMeta.value = null;
    }
    await fetchCategoryList();
  } catch (error: unknown) {
    if (
      error &&
      typeof error === 'object' &&
      ('isCancelBtn' in error || 'isCloseIcon' in error)
    ) {
      return;
    }
  }
}

async function removeItem(relationId: number) {
  try {
    await plvConfirm({
      message: t('user_video_category.confirm_remove_item'),
      width: '400px'
    });
    await removeUserCategoryItemApi(relationId);
    Toast.success(t('user_video_category.toast_removed'));
    await loadItems();
  } catch (error: unknown) {
    if (
      error &&
      typeof error === 'object' &&
      ('isCancelBtn' in error || 'isCloseIcon' in error)
    ) {
      return;
    }
  }
}

function handleSortItem(row: DisplayRow, rowIndex: number) {
  const currentIndex = calculateCurrentIndex(
    itemsPage.value,
    itemsPageSize.value,
    rowIndex
  );
  if (currentIndex < 1) {
    Toast.error(t('user_video_category.toast_sort_index_failed'));
    return;
  }
  sortDialogForm.value = {
    currentIndex,
    newIndex: currentIndex
  };
  showSortDialog.value = true;
}

function resetSortDialog() {
  sortDialogForm.value = {
    currentIndex: 1,
    newIndex: 1
  };
}

function handleSortCancel() {
  showSortDialog.value = false;
}

async function handleSortConfirm() {
  const categoryId = selectedCategoryId.value;
  if (categoryId == null) {
    return;
  }
  const { currentIndex } = sortDialogForm.value;
  const newIndex = Number(sortDialogForm.value.newIndex);
  if (!Number.isInteger(newIndex) || newIndex <= 0) {
    Toast.warning(t('user_video_category.toast_sort_input_invalid'));
    return;
  }
  try {
    await changeUserCategoryItemOrderApi(categoryId, {
      currentIndex,
      newIndex
    });
    Toast.success(t('user_video_category.toast_sort_ok'));
    showSortDialog.value = false;
    resetSortDialog();
    await loadItems();
  } catch {
    Toast.error(t('user_video_category.toast_sort_failed'));
  }
}

function onAddContentSuccess() {
  loadItems();
}

onMounted(async () => {
  await fetchCategoryList();
});
</script>

<style lang="scss" scoped>
.user-video-category-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.user-video-category-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.user-video-category-page .page-content {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
  background: #FFFFFF;
}

.category-sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid #F1F5F9;
  display: flex;
  flex-direction: column;
}

.group-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;

  .group-item {
    display: flex;
    align-items: center;
    padding: 10px 16px;
    cursor: pointer;
    transition: background 0.2s;

    &:hover {
      background: #F1F5F9;

      .group-action-btn {
        opacity: 1;
      }
    }

    &.active {
      background: #F1F5F9;
      color: #0F766E;
    }

    .group-expand-icon {
      flex-shrink: 0;
      box-sizing: border-box;
      width: 18px;
      min-width: 18px;
      margin-right: 4px;
      font-size: 12px;
      color: #64748B;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .group-name {
      flex: 1;
      font-size: 14px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .group-action-wrap {
      flex-shrink: 0;
      display: flex;
      align-items: center;
    }

    .group-action-btn {
      opacity: 0;
      padding: 4px;
      margin-left: 4px;
      cursor: pointer;
      transition: opacity 0.2s;

      &.always-visible {
        opacity: 1;
      }

      :deep(.plv-icon) {
        font-size: 14px;
        color: #64748B;
      }

      &:hover :deep(.plv-icon) {
        color: #0F766E;
      }
    }
  }
}

.detail-panel {
  flex: 1;
  min-width: 0;
  padding: 16px 24px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.detail-head {
  margin-bottom: 16px;
}

.detail-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.detail-title-row-actions {
  flex-shrink: 0;
}

.detail-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #172554;
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

.breadcrumb {
  font-size: 13px;
  color: #64748B;
  margin-top: 8px;
}

.summary {
  font-size: 14px;
  color: #475569;
  margin-top: 8px;
}

.detail-empty,
.items-empty {
  color: #64748B;
  padding: 48px 0;
  text-align: center;
}

.detail-empty__title {
  margin: 0;
  font-size: 14px;
  line-height: 22px;
}

/* 文案里的 <a> 由 v-html 注入，不带 scoped 属性，需用 :deep() 命中 */
.detail-empty__hint {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 20px;
  color: #64748B;
}

.detail-empty__hint :deep(a) {
  color: #0F766E;
  text-decoration: none;
}

.detail-empty__hint :deep(a:hover) {
  text-decoration: underline;
}

.items-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 32px;
  color: #64748B;
}

.items-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.items-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.pagination-wrapper {
  flex-shrink: 0;
  padding-top: 12px;
  border-top: 1px solid #F1F5F9;
  margin-top: 4px;
}

.items-list-heading {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 0 10px;
  border-bottom: 1px solid #F1F5F9;
  font-size: 13px;
  font-weight: 500;
  color: #475569;
}

.item-thumb--heading {
  visibility: hidden;
  pointer-events: none;
}

.item-body--heading {
  flex: 1;
  min-width: 0;
}

.item-col-type {
  width: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.item-sort--heading {
  width: 56px;
  flex-shrink: 0;
  text-align: center;
}

.item-actions--heading {
  width: 120px;
  flex-shrink: 0;
  text-align: right;
}

.item-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid #F1F5F9;
}

.item-thumb {
  width: 96px;
  height: 54px;
  border-radius: 4px;
  overflow: hidden;
  background: #F8FAFC;
  flex-shrink: 0;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.item-thumb-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #F1F5F9 0%, #E2E8F0 100%);
}

.item-body {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 15px;
  color: #172554;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta {
  font-size: 13px;
  color: #64748B;
  margin-top: 6px;
}

.item-tag {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
  flex-shrink: 0;
  color: #0F766E;
  background: rgb(15 118 110 / 8%);

  &--column {
    color: #0F766E;
    background: rgb(15 118 110 / 8%);
  }
}

.item-sort {
  width: 56px;
  flex-shrink: 0;
  text-align: center;
  font-size: 14px;
  color: #475569;
}

.item-actions {
  width: 120px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  box-sizing: border-box;
}

.sort-dialog-body {
  padding: 8px 0;
}

.sort-dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (max-width: 900px) {
  .user-video-category-page,
  .user-video-category-page :deep(.secure-page-panel) {
    height: auto;
  }

  .user-video-category-page .page-content {
    flex-direction: column;
    overflow: visible;
  }

  .category-sidebar {
    width: 100%;
    border-right: 0;
    border-bottom: 1px solid #F1F5F9;
  }

  .group-list {
    max-height: min(30vh, 200px);

    .group-item {
      padding-inline: 4px;
    }

    .group-item .group-action-btn {
      opacity: 1;
    }
  }

  .detail-panel {
    overflow: visible;
    padding: 12px 0 0;
  }

  .detail-title-row,
  .item-row {
    flex-wrap: wrap;
    gap: 8px;
  }

  .detail-title {
    flex-basis: 100%;
  }

  .items-list-heading {
    display: none;
  }

  .item-thumb {
    width: 64px;
    height: 36px;
  }

  .item-body {
    flex-basis: calc(100% - 72px);
  }

  .item-actions {
    width: auto;
    flex: 1 1 auto;
  }

  .pagination-wrapper :deep(.plv-pagination) {
    flex-wrap: wrap;
    row-gap: 8px;
  }
}
</style>
