<template>
  <div class="video-column-page">
    <secure-page-panel>
      <page-section-header :title="t('video_column_page.title')" />
      <div class="page-content">
        <div class="filter-bar">
          <div class="left-filters">
            <pwc-input
              v-model="searchKeyword"
              :placeholder="t('video_column_page.search_placeholder')"
              class="search-input"
              suffix-icon="search"
              @keyup.enter="handleSearch"
              @change="handleSearch"
            />
          </div>
          <div class="right-actions">
            <cuplayer-button type="new" @click="handleCreate">
              {{ t('video_column_page.create') }}
            </cuplayer-button>
          </div>
        </div>

        <div class="content">
          <div
            v-if="tableData.length === 0 && !listLoading"
            class="empty-tips-container"
          >
            <div class="empty-tips">
              <div class="tips-title">
                {{ t('video_column_page.empty_tips_title') }}
              </div>
              <div class="tips-item">
                1. {{ t('video_column_page.tips_desc_1') }}
                <a
                  v-if="columnHelpUrl"
                  :href="columnHelpUrl"
                  class="link"
                >
                  {{ t('video_column_page.empty_tips_demo_link') }}
                </a>
              </div>
              <div class="tips-item">
                2. {{ t('video_column_page.tips_desc_2') }}
                <a href="#/solutions/plans" class="link">
                  {{ t('video_column_page.empty_tips_price_more_link') }}
                </a>
              </div>
            </div>
          </div>
          <div
            v-if="tableData.length === 0 && !listLoading"
            class="empty-state"
          >
            <div class="empty-main">
              <img :src="blankImg" class="empty-img" />
              <div class="empty-actions">
                <cuplayer-button
                  type="new"
                  class="empty-create-btn"
                  @click="handleCreate"
                >
                  {{ t('video_column_page.create') }}
                </cuplayer-button>
              </div>
            </div>
          </div>
          <pwc-table
            v-else
            :data="tableData"
            :show-header="true"
            class="video-column-table"
            :row-key="getRowKey"
            :collapse-color="false"
          >
            <pwc-table-column width="48">
              <template #header>
                <div class="col-checkbox">
                  <pwc-checkbox
                    :checked="isAllColumnSelected"
                    @change="handleSelectAllColumn"
                  />
                </div>
              </template>
              <template #default="{ rowData }">
                <div class="col-checkbox">
                  <pwc-checkbox
                    :checked="isColumnSelected(rowData.columnId)"
                    @change="
                      handleColumnCheckboxChange(rowData.columnId, $event)
                    "
                  />
                </div>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('video_column_page.col_info')"
              min-width="340px"
            >
              <template #default="{ rowData }">
                <div class="column-info">
                  <div class="cover" @click="handleTitleClick(rowData)">
                    <img
                      v-if="rowData.coverUrl"
                      :src="rowData.coverUrl"
                      alt=""
                    />
                  </div>
                  <div class="meta">
                    <div
                      class="title clickable-title"
                      :title="rowData.columnName"
                      @click="handleTitleClick(rowData)"
                    >
                      {{ rowData.columnName }}
                    </div>
                    <div class="access-type" :class="rowData.accessType">
                      {{ getAccessTypeLabel(rowData.accessType) }}
                    </div>
                  </div>
                </div>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('video_column_page.col_status')"
              min-width="104px"
            >
              <template #default="{ rowData }">
                <div class="status-cell">
                  <span
                    class="status-dot"
                    :class="{ active: rowData.shelfStatus === 1 }"
                  ></span>
                  <span>
                    {{
                      rowData.shelfStatus === 1
                        ? t('video_column_page.status_on_shelf')
                        : t('video_column_page.status_not_on_shelf')
                    }}
                  </span>
                </div>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('video_column_page.col_subscribe')"
              min-width="104px"
            >
              <template #default="{ rowData }">
                <template v-if="(rowData.subscriptionCount ?? 0) > 0">
                  <span
                    class="clickable-count"
                    @click="handleTitleClick(rowData, 'subscribe')"
                  >
                    {{ rowData.subscriptionCount }}
                  </span>
                </template>
                <template v-else>
                  <span>{{ rowData.subscriptionCount ?? '-' }}</span>
                </template>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('video_column_page.col_update_episodes')"
              min-width="104px"
            >
              <template #default="{ rowData }">
                <template v-if="(rowData.videoCount ?? 0) > 0">
                  <span
                    class="clickable-count"
                    @click="handleTitleClick(rowData, 'content')"
                  >
                    {{ rowData.videoCount }}
                  </span>
                </template>
                <template v-else>
                  <span>{{ rowData.videoCount ?? '-' }}</span>
                </template>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('video_column_page.col_viewer_view')"
              min-width="128px"
            >
              <template #default="{ rowData }">
                <span>
                  {{ rowData.viewerCount ?? 0 }} / {{ rowData.viewCount ?? 0 }}
                </span>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('video_column_page.col_last_shelf_at')"
              min-width="128px"
            >
              <template #default="{ rowData }">
                <span>
                  {{
                    rowData.shelfStatus === 1 && rowData.shelfAt
                      ? formatDate(rowData.shelfAt)
                      : '-'
                  }}
                </span>
              </template>
            </pwc-table-column>
            <pwc-table-column
              key="operation"
              :title="t('video_column_page.col_actions')"
              fixed="right"
              width="250px"
              type="operation"
            >
              <template #default="{ rowData }">
                <div class="action-buttons">
                  <cuplayer-button
                    link-btn
                    class="icon-btn"
                    @click="handleTitleClick(rowData)"
                  >
                    <pwc-icon-info-circle-outline />
                    {{ t('video_column_page.detail') }}
                  </cuplayer-button>
                  <plv-tooltip
                    v-if="rowData.shelfStatus !== 1"
                    :content="t('video_column_page.tooltip_no_share_qr')"
                    placement="top"
                  >
                    <span class="tooltip-wrapper">
                      <cuplayer-button
                        link-btn
                        class="icon-btn"
                        :disabled="rowData.shelfStatus !== 1"
                      >
                        <img :src="qrIcon" class="qr-icon" />
                        {{ t('video_column_page.generate_qr') }}
                      </cuplayer-button>
                    </span>
                  </plv-tooltip>
                  <cuplayer-button
                    v-else
                    link-btn
                    class="icon-btn"
                    @click="handleGenerateQrcode(rowData)"
                  >
                    <img :src="qrIcon" class="qr-icon" />
                    {{ t('video_column_page.generate_qr') }}
                  </cuplayer-button>
                  <pwc-dropdown trigger="click">
                    <cuplayer-button
                      type="operate"
                      size="small"
                      link-btn
                      class="more-btn"
                    >
                      <img :src="moreIcon" class="more-icon" />
                    </cuplayer-button>
                    <template #dropdown>
                      <pwc-dropdown-menu>
                        <pwc-dropdown-item @click="handleEdit(rowData)">
                          <div class="dropdown-item-content">
                            <plv-icon class="plv-admin-icon-edit" />
                            <span>{{ t('video_column_page.settings') }}</span>
                          </div>
                        </pwc-dropdown-item>
                        <pwc-dropdown-item
                          :disabled="rowData.shelfStatus !== 1"
                          @click="handleCopyLink(rowData)"
                        >
                          <div class="dropdown-item-content">
                            <plv-icon class="plv-admin-icon-link" />
                            <span>{{ t('video_column_page.copy_link') }}</span>
                          </div>
                        </pwc-dropdown-item>
                        <pwc-dropdown-item
                          v-if="canDeleteEntity"
                          type="danger"
                          @click="handleDelete(rowData)"
                        >
                          <div class="dropdown-item-content">
                            <plv-icon class="plv-admin-icon-clear" />
                            <span>{{ t('video_column_page.delete') }}</span>
                          </div>
                        </pwc-dropdown-item>
                      </pwc-dropdown-menu>
                    </template>
                  </pwc-dropdown>
                </div>
              </template>
            </pwc-table-column>
          </pwc-table>
        </div>

        <div v-if="tableData.length > 0" class="footer">
          <div class="footer-left">
            {{
              t('video_column_page.selected_count_with_unit', {
                count: selectionCount
              })
            }}
            <pwc-button
              :type="'ordinary'"
              :disabled="!selectionCount"
              @click="handleBatchShelf(true)"
            >
              {{ t('video_column_page.action_shelf_on') }}
            </pwc-button>
            <pwc-button
              :type="'ordinary'"
              :disabled="!selectionCount"
              @click="handleBatchShelf(false)"
            >
              {{ t('video_column_page.action_shelf_off') }}
            </pwc-button>
            <pwc-button
              v-if="canDeleteEntity"
              :type="'danger'"
              :disabled="!selectionCount"
              @click="handleBatchDelete"
            >
              {{ t('video_column_page.delete') }}
            </pwc-button>
          </div>
          <div class="footer-right">
            <plv-config-provider :locale="polyvPaginationLocale">
              <plv-pagination
                v-model="dataContent.pageNumber"
                :page-size.sync="dataContent.pageSize"
                :total-record="dataContent.totalItems"
                :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
                :page-sizes="[10, 20, 50]"
                @currentChange="handleListPaginationPageChange"
                @pageSizeChange="handleListPaginationSizeChange"
              />
            </plv-config-provider>
          </div>
        </div>
      </div>
    </secure-page-panel>

    <!-- 生成二维码 -->
    <plv-dialog
      v-model="qrcodeDialog"
      width="1100px"
      :title="t('video_column_page.dialog_qr_title')"
    >
      <cp-qr-code v-if="previewUrl" :url="previewUrl"></cp-qr-code>
    </plv-dialog>
  </div>
</template>

<script lang="ts" setup>
import {
  Dialog as PlvDialog,
  Icon as PlvIcon,
  Toast,
  Tooltip as PlvTooltip,
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcCheckbox,
  PwcTable,
  PwcTableColumn,
  PwcInput,
  type PageContent,
  PwcDropdown,
  PwcDropdownMenu,
  PwcDropdownItem,
  PwcButton,
  PwcIconInfoCircleOutline
} from '@polyv/vue-components';
import { ref, onMounted, nextTick, computed, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from '@/intl/i18n';
import { docsUrl } from '@/constants/brand';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CpQrCode from '@/pages/secure-video/qr-code/index.vue';
import {
  getVideoColumnListApi,
  deleteVideoColumnApi,
  batchShelfVideoColumnApi,
  type VideoColumnItem
} from '@/apis/video-column';
import { useRouter } from '@/hooks/use-router';
import { plvConfirm } from '@/tools/components';
import { copyVideoUrl } from '@/tools/common';
import { buildColumnShareUrl } from '@/utils/resolveWatchShareBaseUrl';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import blankImg from '@/assets/images/blank.png';
import qrIcon from '@/assets/images/qr.png';
import moreIcon from '@/assets/images/more.png';
import { useUserInfoStore } from '@/store/user-info';
import { canDeleteCustomPageOrColumn } from '@/utils/sub-account-nav';

type VideoColumnTableItem = VideoColumnItem;

const router = useRouter();
const { t, currentLang } = useI18n();

/** 专栏帮助文档：仅在配置了自有文档站（VITE_DOCS_URL）时展示 */
const columnHelpUrl = docsUrl('help/help-column-list.html');
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const { userInfo } = storeToRefs(useUserInfoStore());
const canDeleteEntity = computed(() =>
  canDeleteCustomPageOrColumn({ isChild: userInfo.value?.isChild })
);
const tableData = ref<VideoColumnTableItem[]>([]);
const dataContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 100,
  totalPages: 10,
  contents: []
});
const listLoading = ref(false);
const searchKeyword = ref('');
const selectionCount = ref(0);
const multipleSelection = ref<VideoColumnItem[]>([]);

const qrcodeDialog = ref(false);
const qrcodeColumnUrl = ref('');

// 复选框选择状态
const columnSelection = ref<string[]>([]);

const previewUrl = computed(() => {
  return qrcodeColumnUrl.value;
});

// 监听对话框关闭，重置URL
watch(qrcodeDialog, (newVal) => {
  if (!newVal) {
    // 对话框关闭时重置URL，确保下次打开时二维码组件重新渲染
    qrcodeColumnUrl.value = '';
  }
});

// 更新 multipleSelection 和 selectionCount
const updateMultipleSelection = () => {
  // 根据选中的 ID 找到对应的数据项
  multipleSelection.value = tableData.value.filter((item) =>
    columnSelection.value.includes(item.columnId)
  );
  selectionCount.value = multipleSelection.value.length;
};

const fetchList = async () => {
  try {
    listLoading.value = true;
    const res = await getVideoColumnListApi({
      page: dataContent.value.pageNumber,
      pageSize: dataContent.value.pageSize,
      keyword: searchKeyword.value
    });
    tableData.value = res.list || [];
    dataContent.value.totalItems = res.total || 0;
    dataContent.value.totalPages = Math.ceil(
      res.total / dataContent.value.pageSize
    );

    // 清空当前页的选择状态
    const currentPageIds = tableData.value.map((item) => item.columnId);
    columnSelection.value = columnSelection.value.filter(
      (id) => !currentPageIds.includes(id)
    );
    updateMultipleSelection();
  } finally {
    listLoading.value = false;
  }
};

const handleListPaginationPageChange = () => {
  fetchList();
};

const handleListPaginationSizeChange = (size: number) => {
  dataContent.value.pageSize = size;
  dataContent.value.pageNumber = 1;
  fetchList();
};

const handleSearch = () => {
  dataContent.value = {
    pageNumber: 1,
    pageSize: 10,
    totalItems: 100,
    totalPages: 10,
    contents: []
  };
  fetchList();
};

const handleCreate = () => {
  router.push('/secure/video-column/create');
};

const handleGenerateQrcode = async (row: VideoColumnTableItem) => {
  // 检查专栏是否已上架
  if (row.shelfStatus !== 1) {
    Toast.warning(t('video_column_page.toast_no_qr'));
    return;
  }

  // 先设置URL，再打开对话框
  qrcodeColumnUrl.value = appendQrcodeEntryParam(
    await buildColumnShareUrl(row.rid)
  );
  qrcodeDialog.value = true;

  // 等待对话框渲染完成
  await nextTick();
};

const handleEdit = (row: VideoColumnItem) => {
  router.push(`/secure/video-column/create/${row.columnId}`);
};

const handleTitleClick = (row: VideoColumnItem, tab?: string) => {
  const query = tab ? { tab } : {};
  router.push({
    path: `/secure/video-column/edit/${row.columnId}`,
    query
  });
};

const handleCopyLink = async (row: VideoColumnItem) => {
  // 检查专栏是否已上架
  if (row.shelfStatus !== 1) {
    Toast.warning(t('video_column_page.toast_no_link'));
    return;
  }

  const link = await buildColumnShareUrl(row.rid);
  copyVideoUrl(link);
};

const handleDelete = async (row: VideoColumnItem) => {
  try {
    // 显示确认弹窗
    await plvConfirm({
      message: t('video_column_page.confirm_delete', {
        name: row.columnName
      }),
      width: '400px'
    });

    // 调用删除API
    await deleteVideoColumnApi(row.columnId);

    Toast.success(t('video_column_page.toast_delete_ok'));

    // 删除成功后刷新列表
    await fetchList();
  } catch (error: unknown) {
    // 用户取消操作，不显示错误提示
    if (
      error &&
      typeof error === 'object' &&
      'isCancelBtn' in error &&
      'isCloseIcon' in error
    ) {
      const confirmError = error as {
        isCancelBtn?: boolean;
        isCloseIcon?: boolean;
      };
      if (confirmError.isCancelBtn || confirmError.isCloseIcon) {
        return;
      }
    }
    Toast.error(t('video_column_page.toast_delete_failed'));
  }
};

const handleBatchShelf = async (isShelf: boolean) => {
  if (multipleSelection.value.length === 0) {
    return;
  }
  const actionText = isShelf
    ? t('video_column_page.batch_on_shelf')
    : t('video_column_page.batch_off_shelf');
  try {
    await plvConfirm({
      message: t('video_column_page.confirm_batch_shelf', {
        action: actionText,
        count: selectionCount.value
      }),
      width: '400px'
    });

    const ids = multipleSelection.value.map((item) => item.columnId);
    await batchShelfVideoColumnApi({
      ids,
      shelfStatus: isShelf ? 1 : 0
    });

    Toast.success(
      t('video_column_page.toast_batch_shelf_ok', { action: actionText })
    );
    // 刷新列表
    await fetchList();
  } catch (error: unknown) {
    if (
      error &&
      typeof error === 'object' &&
      'isCancelBtn' in error &&
      'isCloseIcon' in error
    ) {
      const confirmError = error as {
        isCancelBtn?: boolean;
        isCloseIcon?: boolean;
      };
      if (confirmError.isCancelBtn || confirmError.isCloseIcon) {
        return;
      }
    }
    Toast.error(
      t('video_column_page.toast_batch_shelf_failed', { action: actionText })
    );
  }
};

const handleBatchDelete = async () => {
  if (multipleSelection.value.length === 0) {
    return;
  }
  try {
    await plvConfirm({
      message: t('video_column_page.confirm_batch_delete', {
        count: selectionCount.value
      }),
      width: '400px'
    });

    // 循环调用删除接口
    const ids = multipleSelection.value.map((item) => item.columnId);
    await Promise.all(ids.map((id) => deleteVideoColumnApi(id)));

    Toast.success(t('video_column_page.toast_batch_delete_ok'));
    // 刷新列表
    await fetchList();
  } catch (error: unknown) {
    if (
      error &&
      typeof error === 'object' &&
      'isCancelBtn' in error &&
      'isCloseIcon' in error
    ) {
      const confirmError = error as {
        isCancelBtn?: boolean;
        isCloseIcon?: boolean;
      };
      if (confirmError.isCancelBtn || confirmError.isCloseIcon) {
        return;
      }
    }
    Toast.error(t('video_column_page.toast_batch_delete_failed'));
  }
};

const getAccessTypeLabel = (accessType: string) => {
  if (accessType === 'free') {
    return t('video_column_page.access_free');
  }
  if (accessType === 'password') {
    return t('video_column_page.access_password');
  }
  if (accessType === 'premission') {
    return t('video_column_page.access_permission');
  }
  return t('video_column_page.access_unknown');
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

// 检查单个专栏是否被选中
const isColumnSelected = (columnId: string) => {
  return columnSelection.value.includes(columnId);
};

// 切换单个专栏的选择状态
const toggleColumnSelection = (columnId: string, checked: boolean) => {
  if (checked) {
    if (!columnSelection.value.includes(columnId)) {
      columnSelection.value.push(columnId);
    }
  } else {
    const index = columnSelection.value.indexOf(columnId);
    if (index > -1) {
      columnSelection.value.splice(index, 1);
    }
  }

  // 更新 multipleSelection 和 selectionCount
  updateMultipleSelection();
};

// 处理单个复选框变化
const handleColumnCheckboxChange = (columnId: string, checked: boolean) => {
  toggleColumnSelection(columnId, checked);
};

// 检查是否全部选中
const isAllColumnSelected = computed(() => {
  if (!tableData.value.length) return false;
  return tableData.value.every((item) =>
    columnSelection.value.includes(item.columnId)
  );
});

// 全选/取消全选
const handleSelectAllColumn = (checked: boolean) => {
  if (checked) {
    // 添加当前页所有专栏
    tableData.value.forEach((item) => {
      if (!columnSelection.value.includes(item.columnId)) {
        columnSelection.value.push(item.columnId);
      }
    });
  } else {
    // 移除当前页所有专栏
    const currentPageIds = tableData.value.map((item) => item.columnId);
    columnSelection.value = columnSelection.value.filter(
      (id) => !currentPageIds.includes(id)
    );
  }

  // 更新 multipleSelection 和 selectionCount
  updateMultipleSelection();
};

const getRowKey = (rowData: VideoColumnTableItem) => rowData.columnId;

onMounted(() => {
  fetchList();
});
</script>

<style lang="scss" scoped>
.video-column-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.video-column-page :deep(.secure-page-panel) {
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

  .search-input {
    width: 240px;
  }
}

.content {
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;
  position: relative;

  .video-column-table {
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

.column-info {
  display: flex;
  align-items: center;

  .cover {
    width: 128px;
    height: 72px;
    background: #F8FAFC;
    border-radius: 4px;
    margin-right: 12px;
    overflow: hidden;
    flex-shrink: 0;
    cursor: pointer;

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

    .title {
      font-size: 14px;
      font-weight: 500;
      color: #172554;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &.clickable-title {
        cursor: pointer;

        &:hover {
          color: #0F766E;
        }
      }
    }

    .desc {
      font-size: 12px;
      color: #64748B;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .access-type {
      font-size: 12px;

      &.free {
        color: #DC2626;
      }

      &.password {
        color: #DC2626;
      }

      &.premission {
        color: #DC2626;
      }
    }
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
    background-color: #E2E8F0;

    &.active {
      background-color: #0F766E;
    }
  }
}

.col-checkbox {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.action-buttons {
  display: flex;
  align-items: center;
  justify-content: flex-end;

  .icon-btn {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    color: #0F766E;
    margin-right: 16px;

    :deep(.plv-icon) {
      font-size: 16px;
    }

    .qr-icon {
      width: 18px;
      height: 18px;
    }
  }

  .tooltip-wrapper {
    display: inline-block;
  }

  .more-btn {
    display: flex;
    align-items: center;
    gap: 4px;
    color: #0F766E;
    margin-left: auto;

    .more-icon {
      width: 16px;
      height: 16px;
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
    font-size: 13px;
    color: #475569;
  }

  .footer-right {
    display: flex;
    justify-content: flex-end;
  }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  width: 100%;
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;

  .empty-img {
    width: 64px;
    margin-bottom: 24px;
  }

  .empty-actions {
    margin-bottom: 0;
    display: flex;
    justify-content: center;
    width: 100%;

    :deep(.empty-create-btn) {
      background-color: transparent !important;
      color: #0F766E !important;
      width: 64px !important;

      &:hover {
        background-color: rgba(15, 118, 110, 0.1) !important;
      }
    }
  }
}

.empty-tips-container {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 24px;
  z-index: 1000;

  .empty-tips {
    text-align: left;
    font-size: 12px;
    color: #64748B;
    line-height: 20px;

    .tips-title {
      color: #475569;
      margin-bottom: 8px;
      font-size: 13px;
      font-weight: 500;
    }

    .tips-item {
      margin-bottom: 8px;
    }

    .link {
      color: #0F766E;
      text-decoration: none;
      margin-left: 4px;
      cursor: pointer;

      &:hover {
        opacity: 0.8;
      }
    }
  }
}

// 下拉菜单项样式
:deep(.pwc-dropdown-item) {
  .dropdown-item-content {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    text-align: left;

    .dropdown-icon {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }
  }

  // 危险类型的样式
  &.pwc-dropdown-item--danger {
    .dropdown-item-content {
      color: #DC2626;
    }
  }

  // 禁用状态的样式
  &.pwc-dropdown-item--disabled {
    .dropdown-item-content {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }
}

.clickable-count {
  cursor: pointer;
  color: #0F766E;

  &:hover {
    opacity: 0.8;
  }
}
</style>
