<template>
  <div class="user-list-page">
    <secure-page-panel>
      <page-section-header :title="t('user_list.title')" />
      <div class="page-content">
        <div class="filter-bar">
          <div class="left-filters">
            <div class="filter-item">
              <span class="label">{{ t('user_list.label_nickname') }}</span>
              <plv-input
                v-model="searchKeyword"
                :placeholder="t('user_list.search_placeholder')"
                class="search-input"
                suffix-icon="search"
                @keyup.enter="handleSearch"
                @change="handleSearch"
              />
            </div>
            <div class="filter-item">
              <span class="label">{{ t('user_list.label_tags') }}</span>
              <InfiniteScrollTagSelect
                :model-value="selectedTags"
                :placeholder="t('user_list.tag_placeholder')"
                clearable
                multiple
                filterable
                remote
                popper-class="tag-select-popper"
                @update:modelValue="handleTagsUpdate"
                @change="handleSearch"
              />
            </div>
            <cuplayer-button link-btn @click="handleReset">
              {{ t('user_list.reset') }}
            </cuplayer-button>
          </div>
          <div class="right-actions">
            <pwc-button
              v-if="!isChild"
              type="ordinary"
              outline
              :loading="exportLoading"
              @click="handleExport"
            >
              {{ t('user_list.btn_export') }}
            </pwc-button>
            <pwc-button
              type="ordinary"
              outline
              @click="addUserDialogVisible = true"
            >
              {{ t('user_list.add_user') }}
            </pwc-button>
            <pwc-button type="ordinary" @click="importDialogVisible = true">
              {{ t('user_list.batch_import') }}
            </pwc-button>
          </div>
        </div>

        <div class="content">
          <plv-table
            v-loading="listLoading"
            :data="tableData"
            :show-header="true"
            class="user-table"
            :collapse-color="false"
            @row-mouseenter="hoveredRowId = $event.rowData.id"
            @row-mouseleave="hoveredRowId = ''"
          >
            <plv-table-column width="55">
              <template #header>
                <div class="col-checkbox">
                  <plv-checkbox
                    :checked="isAllViewersSelected"
                    @change="handleSelectAllViewers"
                  />
                </div>
              </template>
              <template #default="{ rowData }">
                <div class="col-checkbox">
                  <plv-checkbox
                    :checked="isViewerSelected(rowData.id)"
                    @change="handleViewerCheckboxChange(rowData.id, $event)"
                  />
                </div>
              </template>
            </plv-table-column>
            <plv-table-column
              :title="t('user_list.col_user_info')"
              min-width="300px"
            >
              <template #default="{ rowData }">
                <div class="user-info">
                  <div class="avatar">
                    <img :src="rowData.avatar || defaultAvatar" alt="" />
                  </div>
                  <div class="meta">
                    <div class="name-row">
                      <pwc-input
                        v-if="isEditingRowRealName(rowData)"
                        v-model="realNameDraft"
                        class="real-name-input"
                        :maxlength="32"
                        :disabled="savingRealName"
                        size="small"
                        @enter="saveRowRealName(rowData)"
                        @blur="handleRowRealNameBlur(rowData)"
                      />
                      <span v-else class="name-wrap">
                        <span
                          class="nickname"
                          :title="getViewerDisplayName(rowData)"
                        >
                          {{ getViewerDisplayName(rowData) }}
                        </span>
                        <plv-icon
                          v-if="!isChild"
                          class="plv-admin-icon-edit real-name-edit-icon"
                          :class="{
                            'real-name-edit-icon--visible':
                              hoveredRowId === rowData.id
                          }"
                          role="button"
                          tabindex="0"
                          :title="t('user_list.detail_edit_real_name')"
                          :aria-label="t('user_list.detail_edit_real_name')"
                          @click="startEditRowRealName(rowData)"
                          @keydown.enter="startEditRowRealName(rowData)"
                        />
                      </span>
                      <plv-icon
                        v-if="rowData.gender === 'male'"
                        name="male"
                        class="gender-icon male"
                      />
                      <plv-icon
                        v-if="rowData.gender === 'female'"
                        name="female"
                        class="gender-icon female"
                      />
                    </div>
                    <div
                      v-if="rowData.tags && rowData.tags.length"
                      class="tags-row"
                    >
                      <span
                        v-for="(tag, index) in rowData.tags"
                        :key="index"
                        class="tag"
                      >
                        {{ tag.name }}
                      </span>
                    </div>
                  </div>
                </div>
              </template>
            </plv-table-column>
            <plv-table-column
              :title="t('user_list.col_first_login')"
              width="180px"
            >
              <template #default="{ rowData }">
                <span>
                  {{
                    rowData.isActivated && rowData.created_at
                      ? formatDate(rowData.created_at)
                      : '-'
                  }}
                </span>
              </template>
            </plv-table-column>
            <plv-table-column :title="t('user_list.col_phone')" width="150px">
              <template #default="{ rowData }">
                <span>{{ rowData.phone || '-' }}</span>
              </template>
            </plv-table-column>
            <plv-table-column
              :title="t('user_list.col_activated')"
              width="120px"
            >
              <template #default="{ rowData }">
                <div class="status-cell">
                  <span
                    class="status-dot"
                    :class="{ active: rowData.isActivated }"
                  ></span>
                  <span>
                    {{
                      rowData.isActivated
                        ? t('user_list.activated_yes')
                        : t('user_list.activated_no')
                    }}
                  </span>
                </div>
              </template>
            </plv-table-column>
            <plv-table-column :title="t('user_list.col_access')" width="120px">
              <template #default="{ rowData }">
                <div class="status-cell">
                  <span
                    class="status-dot"
                    :class="{ blocked: rowData.isBlocked }"
                  ></span>
                  <span>
                    {{
                      rowData.isBlocked
                        ? t('user_list.access_blocked')
                        : t('user_list.access_not_blocked')
                    }}
                  </span>
                </div>
              </template>
            </plv-table-column>
            <plv-table-column
              key="operation"
              :title="t('user_list.col_actions')"
              fixed="right"
              :width="compactViewport ? '126px' : '260px'"
              type="operation"
            >
              <template #default="{ rowData }">
                <div class="action-buttons mobile-table-actions">
                  <cuplayer-button
                    link-btn
                    type="operate"
                    @click="handleEditTags(rowData)"
                  >
                    {{ t('user_list.action_tag') }}
                  </cuplayer-button>
                  <cuplayer-button
                    link-btn
                    type="operate"
                    @click="handleViewDetail(rowData)"
                  >
                    {{ t('user_list.action_view') }}
                  </cuplayer-button>
                  <pwc-popconfirm
                    :content="t('user_list.popconfirm_remove')"
                    placement="left"
                    popper-class="user-remove-popconfirm"
                    :confirm-type="ConfirmType.Delete"
                    confirm-button-type="danger"
                    :confirm-button-text="t('user_list.btn_remove')"
                    :cancel-button-text="t('user_list.btn_cancel')"
                    @confirm="handleRemoveViewer(rowData)"
                  >
                    <span class="action-link">
                      {{ t('user_list.action_remove') }}
                    </span>
                  </pwc-popconfirm>
                </div>
              </template>
            </plv-table-column>
          </plv-table>
        </div>

        <div class="footer">
          <div class="footer-left">
            <span class="selection-count">
              {{ t('user_list.selected_count', { count: selectionCount }) }}
            </span>
            <cuplayer-button
              type="operate"
              :disabled="!selectionCount"
              @click="handleBatchEditTags"
            >
              {{ t('user_list.action_tag') }}
            </cuplayer-button>
            <plv-dropdown trigger="click" :disabled="!selectionCount">
              <cuplayer-button type="operate" :disabled="!selectionCount">
                {{ t('user_list.restrict_access') }}
                <plv-icon name="arrow-down" class="dropdown-arrow" />
              </cuplayer-button>
              <template #dropdown>
                <plv-dropdown-menu>
                  <plv-dropdown-item @click="handleBatchBlock">
                    <span>{{ t('user_list.menu_restrict') }}</span>
                  </plv-dropdown-item>
                  <plv-dropdown-item @click="handleBatchUnblock">
                    <span>{{ t('user_list.menu_unrestrict') }}</span>
                  </plv-dropdown-item>
                </plv-dropdown-menu>
              </template>
            </plv-dropdown>
          </div>
          <div class="footer-right">
            <plv-config-provider :locale="polyvPaginationLocale">
              <plv-pagination
                v-model="currentPage"
                :page-size.sync="pageSize"
                :total-record="total"
                :layout="['prev', 'pager', 'next', 'total', 'sizes', 'jumper']"
                :page-sizes="[10, 20, 50]"
                align="right"
                @currentChange="handlePageChange"
                @pageSizeChange="handleSizeChange"
              />
            </plv-config-provider>
          </div>
        </div>
      </div>
    </secure-page-panel>
    <user-tag-dialog
      v-model="tagDialogVisible"
      :selected-tags="dialogSelectedTags"
      :is-batch-mode="isBatchTagMode"
      :batch-viewers="multipleSelection"
      @selectSuccess="handleTagUpdateSuccess"
    />
    <import-user-dialog
      :value="importDialogVisible"
      @input="importDialogVisible = $event"
      @success="handleImportSuccess"
    />
    <add-user-popup
      :value="addUserDialogVisible"
      @update:value="addUserDialogVisible = $event"
      @success="handleAddUserSuccess"
    />
  </div>
</template>

<script lang="ts" setup>
import { useCompactViewport } from '@/hooks/use-compact-viewport';
import {
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Input as PlvInput,
  Pagination as PlvPagination,
  Icon as PlvIcon,
  Toast,
  Checkbox as PlvCheckbox,
  Dropdown as PlvDropdown,
  DropdownMenu as PlvDropdownMenu,
  DropdownItem as PlvDropdownItem,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcButton,
  PwcInput,
  PwcPopconfirm,
  ConfirmType
} from '@polyv/vue-components';
import { ref, onMounted, nextTick, computed, set } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import UserTagDialog from '../../components/tag/user-tag-dialog.vue';
import AddUserPopup from './components/add-user-popup.vue';
import ImportUserDialog from './components/import-user-dialog.vue';
import InfiniteScrollTagSelect from '@/components/tag/InfiniteScrollTagSelect.vue';
import {
  getViewerListApi,
  exportViewerListApi,
  updateViewerApi,
  blockViewerApi,
  removeViewerApi,
  unblockViewerApi
} from '@/apis/viewer';
import type { BatchAccessResult, Viewer } from '@/types/viewer';
import type { Tag } from '@/types/tag';
import { useRouter } from '@/hooks/use-router';
import {
  addTagsToViewerApi,
  removeTagsFromViewerApi,
  getViewerTagsApi
} from '@/apis/tag';
import { plvConfirm } from '@/tools/components';
import { getPageAfterViewerRemoval } from '@/tools/userList';
import { defaultAvatar } from '@/utils/const';
import { useI18n } from '@/intl/i18n';
import { useUserInfoStore } from '@/store/user-info';
import { storeToRefs } from 'pinia';
import { ynToBool } from '@/utils/yn-to-bool';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const router = useRouter();
const { t, currentLang } = useI18n();
const { userInfo } = storeToRefs(useUserInfoStore());
const isChild = computed(() => ynToBool(userInfo.value?.isChild));
const exportLoading = ref(false);
// 列表行内编辑用户姓名（仅主账号）
const editingViewerId = ref('');
const realNameDraft = ref('');
/** 当前鼠标悬停的列表行，用于显示该行的姓名编辑图标 */
const hoveredRowId = ref('');
const savingRealName = ref(false);

const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const tableData = ref<Viewer[]>([]);
const compactViewport = useCompactViewport();
const total = ref(0);
const currentPage = ref(1);
const pageSize = ref(10);
const listLoading = ref(false);
const searchKeyword = ref('');
const selectedTags = ref<string[]>([]);
const skipNextSearch = ref(false);

const tagDialogVisible = ref(false);
const importDialogVisible = ref(false);
const addUserDialogVisible = ref(false);
const currentViewer = ref<Viewer | null>(null);
const dialogSelectedTags = ref<Tag[]>([]);

// 多选相关状态
const viewerSelection = ref<string[]>([]);
const multipleSelection = ref<Viewer[]>([]);
const isBatchTagMode = ref(false);

// 更新多选状态
const updateMultipleSelection = () => {
  // 根据选中的 ID 找到对应的数据项
  multipleSelection.value = tableData.value.filter((item) =>
    viewerSelection.value.includes(item.id)
  );
};

const handleExport = async () => {
  if (isChild.value) {
    Toast.error(t('user_list.error_main_only_export'));
    return;
  }
  try {
    exportLoading.value = true;
    await exportViewerListApi({
      nickname: searchKeyword.value || undefined,
      tagIds:
        selectedTags.value && selectedTags.value.length > 0
          ? selectedTags.value.join(',')
          : undefined
    });
    Toast.success(t('user_list.toast_export_ok'));
  } catch (e) {
    Toast.error(t('user_list.toast_export_fail'));
  } finally {
    exportLoading.value = false;
  }
};

/** 用户信息列展示名：配置了用户姓名则优先展示用户姓名，否则回退昵称 */
const getViewerDisplayName = (row: Viewer) =>
  (row.realName || '').trim() || row.nickname || '';

const isEditingRowRealName = (row: Viewer) =>
  !isChild.value && editingViewerId.value === row.id;

/**
 * 表格会同时渲染真实表与一个 0 尺寸的镜像表，直接给输入框加 auto-focus 会让两份输入框互相抢焦点。
 * 这里只聚焦真正可见的那一个。
 */
const focusRowRealNameInput = () => {
  nextTick(() => {
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement>(
        '.name-row .real-name-input input'
      )
    );
    const visibleInput = inputs.find((input) => {
      const rect = input.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    visibleInput?.focus();
  });
};

const startEditRowRealName = (row: Viewer) => {
  if (isChild.value) return;
  editingViewerId.value = row.id;
  realNameDraft.value = (row.realName || '').trim();
  focusRowRealNameInput();
};

const closeRowRealNameEditor = (row: Viewer) => {
  if (editingViewerId.value !== row.id) return;
  editingViewerId.value = '';
  realNameDraft.value = '';
};

/** 列表行内保存用户姓名：回车或失焦触发，保存到 realName */
const saveRowRealName = async (row: Viewer) => {
  if (isChild.value || savingRealName.value) return;
  if (editingViewerId.value !== row.id) return;
  const nextRealName = (realNameDraft.value || '').trim();
  if (nextRealName === (row.realName || '').trim()) {
    closeRowRealNameEditor(row);
    return;
  }
  savingRealName.value = true;
  try {
    const res = await updateViewerApi({
      viewerId: row.id,
      realName: nextRealName
    });
    const target = tableData.value.find((item) => item.id === row.id) || row;
    // 重名时服务端会自动加数字，回显服务端最终姓名
    set(target, 'realName', res?.realName || nextRealName);
    Toast.success(t('user_list.toast_update_real_name_ok'));
    closeRowRealNameEditor(row);
  } catch (e: any) {
    // 校验失败（重名/违禁词/无权限）时保留编辑态，便于修正后重试
    Toast.error(e?.message || t('user_list.error_main_only_set_real_name'));
  } finally {
    savingRealName.value = false;
  }
};

/** 失焦时保存；若焦点只是被镜像表的输入框接管，则忽略这次伪 blur */
const handleRowRealNameBlur = (row: Viewer) => {
  window.setTimeout(() => {
    if (editingViewerId.value !== row.id) return;
    const active = document.activeElement as HTMLElement | null;
    if (
      active &&
      typeof active.closest === 'function' &&
      active.closest('.name-row')
    ) {
      return;
    }
    saveRowRealName(row);
  }, 0);
};

const fetchList = async (preserveSelection = false) => {
  try {
    listLoading.value = true;
    const res = await getViewerListApi({
      page: currentPage.value,
      pageSize: pageSize.value,
      nickname: searchKeyword.value || undefined,
      tagIds:
        selectedTags.value && selectedTags.value.length > 0
          ? selectedTags.value.join(',')
          : undefined
    });
    tableData.value = res.contents || [];
    // Assuming the API returns total count. If not in the mock/screenshot, we might need to adjust.
    // The screenshot interface definition showed "data": { "contents": [...] }, usually "total" is sibling to contents.
    // I'll assume res.total exists or I'll need to update the type definition if it's nested differently.
    total.value = res.totalItems || 0;

    if (!preserveSelection) {
      const currentPageIds = tableData.value.map((item) => item.id);
      viewerSelection.value = viewerSelection.value.filter(
        (id) => !currentPageIds.includes(id)
      );
    }
    updateMultipleSelection();
  } catch (e) {
    // console.error(e);
    tableData.value = [];
    total.value = 0;
  } finally {
    listLoading.value = false;
  }
};

// 选中数量
const selectionCount = computed(() => {
  return viewerSelection.value.length;
});

// 检查单个用户是否被选中
const isViewerSelected = (viewerId: string) => {
  return viewerSelection.value.includes(viewerId);
};

// 切换单个用户的选择状态
const handleViewerCheckboxChange = (viewerId: string, checked: boolean) => {
  if (checked) {
    if (!viewerSelection.value.includes(viewerId)) {
      viewerSelection.value.push(viewerId);
    }
  } else {
    const index = viewerSelection.value.indexOf(viewerId);
    if (index > -1) {
      viewerSelection.value.splice(index, 1);
    }
  }
  updateMultipleSelection();
};

// 检查是否全部选中
const isAllViewersSelected = computed(() => {
  if (!tableData.value.length) return false;
  return tableData.value.every((item) =>
    viewerSelection.value.includes(item.id)
  );
});

// 全选/取消全选
const handleSelectAllViewers = (checked: boolean) => {
  if (checked) {
    // 添加当前页所有用户
    tableData.value.forEach((item) => {
      if (!viewerSelection.value.includes(item.id)) {
        viewerSelection.value.push(item.id);
      }
    });
  } else {
    // 移除当前页所有用户
    const currentPageIds = tableData.value.map((item) => item.id);
    viewerSelection.value = viewerSelection.value.filter(
      (id) => !currentPageIds.includes(id)
    );
  }
  updateMultipleSelection();
};

const handlePageChange = (page: number) => {
  currentPage.value = page;
  fetchList();
};

const handleSizeChange = (size: number) => {
  pageSize.value = size;
  currentPage.value = 1;
  fetchList();
};

const handleTagsUpdate = (value: string | string[]) => {
  if (Array.isArray(value)) {
    // 直接设置 selectedTags
    selectedTags.value = value;
  } else {
    // 如果是字符串，转换为数组
    selectedTags.value = value ? [value] : [];
  }

  // 设置标志，避免 handleSearch 重复触发
  skipNextSearch.value = true;

  // 立即触发搜索，确保使用最新的 selectedTags
  currentPage.value = 1;
  nextTick(() => {
    fetchList();
    // 重置标志
    skipNextSearch.value = false;
  });
};

const handleSearch = () => {
  if (skipNextSearch.value) {
    return;
  }
  currentPage.value = 1;
  // 使用 nextTick 确保 selectedTags 已经更新
  nextTick(() => {
    fetchList();
  });
};

const handleReset = () => {
  searchKeyword.value = '';
  selectedTags.value = [];
  handleSearch();
};

const fetchViewerTags = async (viewerId: string) => {
  try {
    const res = await getViewerTagsApi(viewerId);
    dialogSelectedTags.value = res.tags || [];
  } catch (e) {
    dialogSelectedTags.value = [];
  }
};

const handleEditTags = async (row: Viewer) => {
  currentViewer.value = row;
  isBatchTagMode.value = false;
  await fetchViewerTags(row.id);
  tagDialogVisible.value = true;
};

// 批量打标签
const handleBatchEditTags = async () => {
  if (multipleSelection.value.length === 0) {
    return;
  }
  isBatchTagMode.value = true;
  // 批量模式下，获取第一个用户的标签作为初始值（或者为空）
  if (multipleSelection.value.length > 0) {
    await fetchViewerTags(multipleSelection.value[0].id);
  } else {
    dialogSelectedTags.value = [];
  }
  tagDialogVisible.value = true;
};

const handleTagUpdateSuccess = async ({
  toAdd,
  toRemove
}: {
  toAdd: string[];
  toRemove: string[];
}) => {
  try {
    if (isBatchTagMode.value) {
      // 批量模式：给所有选中的用户打标签
      if (multipleSelection.value.length === 0) {
        return;
      }
      const promises: Promise<void>[] = [];
      multipleSelection.value.forEach((viewer) => {
        if (toAdd.length > 0) {
          promises.push(
            addTagsToViewerApi({
              viewerId: viewer.id,
              tagIds: toAdd,
              remark: t('user_list.remark_batch_add')
            })
          );
        }
        if (toRemove.length > 0) {
          promises.push(
            removeTagsFromViewerApi({
              viewerId: viewer.id,
              tagIds: toRemove
            })
          );
        }
      });
      await Promise.all(promises);

      // 构建成功消息
      const n = multipleSelection.value.length;
      let message = '';
      if (toAdd.length > 0 && toRemove.length > 0) {
        message = t('user_list.toast_batch_tags_add_remove', { count: n });
      } else if (toAdd.length > 0) {
        message = t('user_list.toast_batch_tags_add', { count: n });
      } else if (toRemove.length > 0) {
        message = t('user_list.toast_batch_tags_remove', { count: n });
      }
      if (message) {
        Toast.success(message);
      }
      // 清空选择
      viewerSelection.value = [];
      updateMultipleSelection();
    } else {
      // 单个模式
      const viewerId = currentViewer.value?.id;
      if (!viewerId) {
        return;
      }
      const promises: Promise<void>[] = [];
      if (toAdd.length > 0) {
        promises.push(
          addTagsToViewerApi({
            viewerId,
            tagIds: toAdd,
            remark: t('user_list.remark_manual_add')
          })
        );
      }
      if (toRemove.length > 0) {
        promises.push(
          removeTagsFromViewerApi({
            viewerId,
            tagIds: toRemove
          })
        );
      }

      await Promise.all(promises);
    }
    await fetchList();
  } catch {
    // 全局请求错误插件已展示具体原因，保留当前选择便于重试。
    if (isBatchTagMode.value) {
      updateMultipleSelection();
    }
  }
};

const applyBatchAccessResult = async (options: {
  result?: BatchAccessResult;
  selectedCount: number;
  successKey: string;
  partialKey: string;
  failKey: string;
}) => {
  const { result, selectedCount, successKey, partialKey, failKey } = options;
  if (!result) {
    Toast.success(t(successKey, { count: selectedCount }));
    viewerSelection.value = [];
    updateMultipleSelection();
    await fetchList();
    return;
  }

  const failedIds = result.failedIds || [];
  if (result.failed === 0) {
    Toast.success(t(successKey, { count: result.success }));
    viewerSelection.value = [];
    await fetchList();
    return;
  }

  viewerSelection.value = failedIds;
  await fetchList(true);
  if (result.success === 0) {
    Toast.error(t(failKey));
  } else {
    Toast.warning(
      t(partialKey, {
        success: result.success,
        failed: result.failed
      })
    );
  }
};

const handleBatchAccessError = (error: unknown) => {
  if (
    error &&
    typeof error === 'object' &&
    'isCancelBtn' in error &&
    'isCloseIcon' in error
  ) {
    return;
  }
};

const handleBatchBlock = async () => {
  if (multipleSelection.value.length === 0) {
    return;
  }
  const selectedCount = selectionCount.value;
  try {
    await plvConfirm({
      message: t('user_list.confirm_block', {
        count: selectedCount
      }),
      width: '400px'
    });

    const result = await blockViewerApi(
      multipleSelection.value.map((viewer) => viewer.id)
    );
    await applyBatchAccessResult({
      result,
      selectedCount,
      successKey: 'user_list.toast_block_ok',
      partialKey: 'user_list.toast_block_partial',
      failKey: 'user_list.toast_block_fail'
    });
  } catch (error: unknown) {
    handleBatchAccessError(error);
  }
};

// 批量取消限制访问
const handleBatchUnblock = async () => {
  if (multipleSelection.value.length === 0) {
    return;
  }
  const selectedCount = selectionCount.value;
  try {
    await plvConfirm({
      message: t('user_list.confirm_unblock', {
        count: selectedCount
      }),
      width: '400px'
    });

    const result = await unblockViewerApi(
      multipleSelection.value.map((viewer) => viewer.id)
    );
    await applyBatchAccessResult({
      result,
      selectedCount,
      successKey: 'user_list.toast_unblock_ok',
      partialKey: 'user_list.toast_unblock_partial',
      failKey: 'user_list.toast_unblock_fail'
    });
  } catch (error: unknown) {
    handleBatchAccessError(error);
  }
};

const handleViewDetail = (row: Viewer) => {
  router.push({
    path: `/secure/user/detail/${row.id}`
  });
};

const handleImportSuccess = () => {
  fetchList();
};

const handleAddUserSuccess = () => {
  currentPage.value = 1;
  fetchList();
};

const handleRemoveViewer = async (row: Viewer) => {
  try {
    await removeViewerApi({ viewerId: row.id });
    Toast.success(t('user_list.toast_remove_ok'));
    viewerSelection.value = viewerSelection.value.filter((id) => id !== row.id);
    updateMultipleSelection();
    currentPage.value = getPageAfterViewerRemoval(
      currentPage.value,
      tableData.value.length
    );
    fetchList();
  } catch (error) {
    Toast.error(t('user_list.toast_remove_fail'));
  }
};

const formatDate = (dateString: string) => {
  if (!dateString) {
    return '-';
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return dateString;
  }
  return date.toLocaleString(currentLang.value.replace('_', '-'), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

onMounted(() => {
  fetchList();
});
</script>

<style lang="scss" scoped>
.user-list-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.user-list-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.page-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;

  .left-filters {
    display: flex;
    align-items: center;
    gap: 24px;

    .filter-item {
      display: flex;
      align-items: center;
      gap: 12px;

      .label {
        font-size: 14px;
        color: #172554;
      }

      .search-input {
        width: 240px;
      }

      :deep(.plv-select) {
        width: 240px;
      }
    }
  }

  .right-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }
}

.content {
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;

  .user-table {
    :deep(thead tr) {
      height: 54px;

      th {
        background-color: #F8FAFC;
        font-weight: 500;
        color: #172554;
      }
    }

    :deep(tbody tr) {
      height: 88px;
    }
  }
}

.user-info {
  display: flex;
  align-items: center;

  .avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    margin-right: 12px;
    overflow: hidden;
    flex-shrink: 0;
    background: #F8FAFC;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
    overflow: hidden;

    .name-row {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 28px;

      .name-wrap {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        max-width: 220px;
      }

      .nickname {
        font-size: 14px;
        font-weight: 500;
        color: #172554;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 180px;
      }

      .real-name-input {
        width: 180px;
      }

      .real-name-edit-icon {
        font-size: 20px;
        color: #64748B;
        cursor: pointer;
        flex-shrink: 0;
        visibility: hidden;

        &:hover {
          color: #0F766E;
        }

        // 鼠标移到该行（@row-mouseenter/@row-mouseleave）时展示
        &.real-name-edit-icon--visible {
          visibility: visible;
        }
      }

      // 键盘聚焦时展示
      .real-name-edit-icon:focus {
        visibility: visible;
      }

      .gender-icon {
        font-size: 14px;

        &.male {
          color: #0F766E;
        }

        &.female {
          color: #DC2626;
        }
      }
    }

    .tags-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;

      .tag {
        font-size: 12px;
        color: #64748B;
        background: #F8FAFC;
        padding: 0 4px;
        border-radius: 2px;
      }
    }
  }
}

.action-buttons {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.action-link {
  font-size: 14px;
  color: #0F766E;
  cursor: pointer;

  &.danger {
    color: #DC2626;
  }
}

.status-cell {
  display: flex;
  align-items: center;
  gap: 6px;

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: #0F766E;

    &.active {
      background-color: #0F766E;
    }

    &.blocked {
      background-color: #DC2626;
    }
  }
}

.footer {
  margin-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;

  .footer-left {
    display: flex;
    align-items: center;
    gap: 12px;

    .selection-count {
      font-size: 14px;
      color: #172554;
      margin-right: 4px;
    }
  }
}

.col-checkbox {
  display: flex;
  align-items: center;
  justify-content: center;
}

.dropdown-arrow {
  margin-left: 4px;
}

@media (width <= 720px) {
  .filter-bar {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;

    .left-filters {
      align-items: stretch;
      flex-direction: column;
      gap: 10px;
    }

    .left-filters .filter-item {
      display: grid;
      grid-template-columns: 72px minmax(0, 1fr);
      gap: 8px;

      .label {
        font-size: 12px;
        white-space: nowrap;
      }

      .search-input,
      :deep(.plv-select) {
        width: 100%;
      }
    }

    .right-actions {
      flex-wrap: wrap;
      justify-content: flex-start;
      gap: 8px;

      :deep(button) {
        flex: 1 1 calc(33.333% - 6px);
        min-width: 92px;
      }
    }
  }

  .content .user-table {
    min-width: 0;
  }

  .action-buttons {
    flex-wrap: wrap;
  }

  .footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;

    .footer-left {
      flex-wrap: wrap;
    }
  }
}
</style>

<style lang="scss">
.user-remove-popconfirm .pwc-popconfirm__content {
  min-width: 178px;
}
</style>
