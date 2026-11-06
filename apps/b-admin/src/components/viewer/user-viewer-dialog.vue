<template>
  <plv-dialog
    v-model="visible"
    :title="t('dialog_viewer_selector.title')"
    width="720px"
    class="user-viewer-dialog"
    @close="handleClose"
  >
    <div v-loading="loading" class="dialog-content">
      <!-- Left Pane: Viewer List -->
      <div class="pane left-pane">
        <div class="pane-header">
          <span class="title">
            {{ t('dialog_viewer_selector.list_title', { count: totalItems }) }}
          </span>
          <plv-checkbox
            :checked="isAllViewersSelected"
            class="select-all-checkbox"
            @change="handleSelectAllViewers"
          ></plv-checkbox>
        </div>
        <div class="search-bar">
          <plv-input
            v-model="searchKeyword"
            :placeholder="t('dialog_viewer_selector.search_placeholder')"
            suffix-icon="search"
            @input="handleSearch"
          />
        </div>
        <div class="viewer-list-container">
          <div
            v-if="viewerList.length === 0 && !viewersLoading"
            class="empty-state"
          >
            <div class="empty-icon">
              <plv-icon icon="info" style="font-size: 48px; color: #E2E8F0" />
            </div>
            <div class="empty-text">
              {{ t('dialog_viewer_selector.empty_text') }}
            </div>
          </div>
          <div v-else>
            <plv-table
              v-loading="viewersLoading"
              :data="viewerList"
              :row-key="getRowKey"
              class="viewer-table"
              :show-header="false"
              :collapse-color="false"
            >
              <plv-table-column>
                <template #default="{ rowData }">
                  <div class="viewer-row">
                    <img
                      :src="rowData.avatar || defaultAvatar"
                      class="viewer-avatar"
                      alt="avatar"
                    />
                    <span
                      class="viewer-name"
                      :title="rowData.realName || rowData.nickname"
                    >
                      {{
                        rowData.realName ||
                        rowData.nickname ||
                        rowData.phone ||
                        t('dialog_viewer_selector.unknown_user')
                      }}
                    </span>
                    <plv-checkbox
                      class="viewer-checkbox"
                      :checked="isViewerSelected(rowData.id)"
                      @change="
                        (val) => handleViewerCheckboxChange(val, rowData)
                      "
                    />
                  </div>
                </template>
              </plv-table-column>
            </plv-table>
          </div>
        </div>
        <div class="pagination-bar">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              small
              :layout="['prev', 'pager', 'next']"
              :total="totalViewers"
              :page-size="pageSize"
              :current-page="currentPage"
              @currentChange="handlePageChange"
            />
          </plv-config-provider>
        </div>
      </div>

      <!-- Right Pane: Selected Viewers -->
      <div class="pane right-pane">
        <div class="pane-header">
          <span class="title">
            {{
              t('dialog_viewer_selector.selected_title', {
                count: innerSelectedViewers.length
              })
            }}
          </span>
          <div class="clear-wrapper">
            <plv-icon icon="clear" class="clear-icon" />
            <cuplayer-button
              type="cancel"
              class="clear-button"
              @click="handleClearSelected"
            >
              {{ t('dialog_viewer_selector.btn_clear') }}
            </cuplayer-button>
          </div>
        </div>
        <div class="selected-list">
          <div
            v-for="viewer in innerSelectedViewers"
            :key="viewer.id"
            class="selected-item"
          >
            <img
              :src="viewer.avatar || defaultAvatar"
              class="viewer-avatar-small"
              alt="avatar"
            />
            <span
              class="viewer-name"
              :title="viewer.realName || viewer.nickname"
            >
              {{
                viewer.realName ||
                viewer.nickname ||
                viewer.phone ||
                t('dialog_viewer_selector.unknown_user')
              }}
            </span>
            <span class="remove-btn" @click="removeSelectedViewer(viewer.id)">
              <plv-icon icon="close" />
            </span>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <div class="footer-left"></div>
        <div class="footer-right">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="handleClose"
          >
            {{ t('dialog_viewer_selector.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :loading="submitting"
            class="confirm-button"
            @click="handleConfirm"
          >
            {{ t('dialog_viewer_selector.btn_confirm') }}
          </cuplayer-button>
        </div>
      </div>
    </template>
  </plv-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, withDefaults } from 'vue';
import {
  Dialog as PlvDialog,
  Input as PlvInput,
  Checkbox as PlvCheckbox,
  Pagination as PlvPagination,
  Icon as PlvIcon,
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { getViewerListApi } from '@/apis/viewer';
import type { Viewer } from '@/types/viewer';
import { defaultAvatar } from '@/utils/const';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

export interface SelectedViewer {
  id: string;
  nickname: string;
  realName?: string;
  avatar?: string;
  phone?: string;
}

const props = withDefaults(
  defineProps<{
    value?: boolean;
    selectedViewers?: SelectedViewer[];
  }>(),
  {
    value: false,
    selectedViewers: () => []
  }
);

const emit = defineEmits(['input', 'selectSuccess']);

const visible = computed({
  get: () => props.value,
  set: (val) => emit('input', val)
});

// State
const loading = ref(false);
const viewersLoading = ref(false);
const submitting = ref(false);
const searchKeyword = ref('');
const viewerList = ref<Viewer[]>([]);
const totalViewers = ref(0);
const totalItems = ref(0);
const currentPage = ref(1);
const pageSize = ref(20);
const innerSelectedViewers = ref<SelectedViewer[]>([]);
const initialViewerIds = ref<Set<string>>(new Set());

const resetState = () => {
  searchKeyword.value = '';
  currentPage.value = 1;
  innerSelectedViewers.value = props.selectedViewers
    ? [...props.selectedViewers]
    : [];
  initialViewerIds.value = new Set(innerSelectedViewers.value.map((v) => v.id));
};

// API Calls
const fetchViewerList = async () => {
  viewersLoading.value = true;
  try {
    const res = await getViewerListApi({
      page: currentPage.value,
      pageSize: pageSize.value,
      nickname: searchKeyword.value || undefined
    });
    viewerList.value = res.contents || [];
    totalViewers.value = Math.ceil(res.totalItems / pageSize.value) || 0;
    totalItems.value = res.totalItems || 0;
  } catch (error) {
    Toast.error(t('dialog_viewer_selector.toast_load_fail'));
  } finally {
    viewersLoading.value = false;
  }
};

// Watch for dialog open
watch(
  () => props.value,
  async (val) => {
    if (!val) return;
    resetState();
    await fetchViewerList();
  }
);

// Handlers
const handleClose = () => {
  visible.value = false;
};

const handleSearch = () => {
  currentPage.value = 1;
  fetchViewerList();
};

const handlePageChange = (page: number) => {
  currentPage.value = page;
  fetchViewerList();
};

const isViewerSelected = (viewerId: string) => {
  return innerSelectedViewers.value.some((v) => v.id === viewerId);
};

const removeSelectedViewer = (viewerId: string) => {
  innerSelectedViewers.value = innerSelectedViewers.value.filter(
    (v) => v.id !== viewerId
  );
};

const handleViewerSelect = (checked: boolean, viewer: Viewer) => {
  if (checked) {
    if (!isViewerSelected(viewer.id)) {
      innerSelectedViewers.value.push({
        id: viewer.id,
        nickname: viewer.nickname,
        realName: viewer.realName,
        avatar: viewer.avatar || defaultAvatar,
        phone: viewer.phone
      });
    }
  } else {
    removeSelectedViewer(viewer.id);
  }
};

const handleViewerCheckboxChange = (val: boolean, viewer: Viewer) => {
  handleViewerSelect(val, viewer);
};

// 检查是否全部选中
const isAllViewersSelected = computed(() => {
  if (!viewerList.value.length) return false;
  return viewerList.value.every((viewer) => isViewerSelected(viewer.id));
});

// 全选/取消全选
const handleSelectAllViewers = (checked: boolean) => {
  if (checked) {
    // 添加当前页所有用户
    viewerList.value.forEach((viewer) => {
      if (!isViewerSelected(viewer.id)) {
        innerSelectedViewers.value.push({
          id: viewer.id,
          nickname: viewer.nickname,
          realName: viewer.realName,
          avatar: viewer.avatar,
          phone: viewer.phone
        });
      }
    });
  } else {
    // 移除当前页所有用户
    const currentPageViewerIds = viewerList.value.map((viewer) => viewer.id);
    innerSelectedViewers.value = innerSelectedViewers.value.filter(
      (viewer) => !currentPageViewerIds.includes(viewer.id)
    );
  }
};

const getRowKey = (row: Viewer) => row.id;

const handleClearSelected = () => {
  innerSelectedViewers.value = [];
};

const handleConfirm = async () => {
  submitting.value = true;
  try {
    const currentViewerIds = new Set(
      innerSelectedViewers.value.map((v) => v.id)
    );
    const toAdd = Array.from(currentViewerIds).filter(
      (id) => !initialViewerIds.value.has(id)
    );
    const toRemove = Array.from(initialViewerIds.value).filter(
      (id) => !currentViewerIds.has(id)
    );

    emit('selectSuccess', {
      toAdd,
      toRemove,
      selectedViewers: innerSelectedViewers.value
    });
    handleClose();
  } catch (error) {
    Toast.error(t('dialog_viewer_selector.toast_update_fail'));
  } finally {
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
.user-viewer-dialog {
  :deep(.plv-dialog__body) {
    padding: 0;
  }
}

.dialog-content {
  display: flex;
  height: 500px;

  .plv-input {
    margin: 16px;
    width: calc(100% - 32px);
  }

  .pane {
    flex: 1;
    display: flex;
    flex-direction: column;
    border-radius: 4px;
    border: 1px solid #E2E8F0;
    width: 50%;

    &.left-pane {
      border-right: 1px solid #E7F5F3;
      margin-right: 12px;
    }

    &.right-pane {
      .clear-wrapper {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .clear-icon {
        font-size: 16px;
        color: #475569;
        cursor: pointer;
        &:hover {
          color: #0F766E;
        }
      }
      .clear-button {
        background: none;
        border: none;
        color: #475569;
        padding: 0;
        min-width: 0;
      }
    }
  }

  .pane-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #F8FAFC;
    height: 40px;
    padding: 0 16px;

    .title {
      font-weight: 500;
      color: #172554;
    }

    .select-all-checkbox {
      margin: 0;
      :deep(.plv-checkbox__label) {
        font-size: 14px;
        color: #172554;
      }
    }
  }

  .viewer-list-container,
  .selected-list {
    flex: 1;
    overflow-y: auto;
    border-radius: 4px;
    scrollbar-gutter: stable;
  }

  .viewer-table {
    :deep(.plv-table-body) {
      &.plv-table-body--border {
        tr {
          border-bottom: none;
        }
      }
      .plv-table-body__td {
        padding: 0;

        .plv-table-body__td__cell {
          padding: 0;
        }
      }
    }

    :deep(.plv-table__body__wrap) {
      border-bottom: none;
    }

    .viewer-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px 0 16px;
      height: 48px;

      .viewer-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        margin-right: 8px;
      }

      .viewer-avatar-placeholder {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background-color: #0F766E;
        color: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        flex-shrink: 0;
        margin-right: 8px;
      }

      .viewer-name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-right: 8px;
      }

      .viewer-checkbox {
        flex-shrink: 0;
      }
    }
  }

  .selected-item {
    display: flex;
    align-items: center;
    padding: 8px 17px;
    color: #475569;
    border-radius: 4px;
    height: 48px;

    .viewer-avatar-small {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
      margin-right: 8px;
    }

    .viewer-avatar-placeholder-small {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background-color: #0F766E;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      flex-shrink: 0;
      margin-right: 8px;
    }

    .viewer-name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .remove-btn {
      cursor: pointer;
      color: #64748B;
      &:hover {
        color: #DC2626;
      }
    }
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    height: 100%;
    color: #64748B;
    gap: 8px;
  }

  .pagination-bar {
    margin: 12px 8px;
    display: flex;
    justify-content: flex-end;
  }
}

.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;

  .footer-left {
    flex: 1;
  }

  .footer-right {
    display: flex;
    gap: 12px;
  }

  .cancel-button {
    width: 88px;
    height: 32px;
  }

  .confirm-button {
    width: 88px;
    height: 32px;
  }
}
</style>
