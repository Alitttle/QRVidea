<template>
  <div class="custom-page-page">
    <secure-page-panel>
      <page-section-header :title="t('custom_page_list.title')" />
      <div class="page-content">
        <div class="filter-bar">
          <div class="left-filters">
            <pwc-input
              v-model="searchKeyword"
              :placeholder="t('custom_page_list.search_placeholder')"
              class="search-input"
              suffix-icon="search"
              @keyup.enter="handleSearch"
              @change="handleSearch"
            />
          </div>
          <div class="right-actions">
            <cuplayer-button type="new" @click="handleCreate">
              {{ t('custom_page_list.create_page') }}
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
                {{ t('custom_page_list.tips_title') }}
              </div>
              <div class="tips-item">1. {{ t('custom_page_list.tips_1') }}</div>
              <div class="tips-item">2. {{ t('custom_page_list.tips_2') }}</div>
              <div class="tips-item">3. {{ t('custom_page_list.tips_3') }}</div>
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
                  {{ t('custom_page_list.create_page') }}
                </cuplayer-button>
              </div>
            </div>
          </div>
          <pwc-table
            v-else
            :data="tableData"
            :show-header="true"
            class="custom-page-table"
            :row-key="getRowKey"
            :collapse-color="false"
          >
            <pwc-table-column
              :title="t('custom_page_list.col_page_info')"
              min-width="340px"
            >
              <template #default="{ rowData }">
                <div class="page-info">
                  <div class="meta">
                    <div
                      class="title clickable-title"
                      :title="rowData.pageName"
                      @click="handleTitleClick(rowData)"
                    >
                      {{ rowData.pageName }}
                    </div>
                    <div v-if="rowData.description" class="desc">
                      {{ rowData.description }}
                    </div>
                  </div>
                </div>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('custom_page_list.col_status')"
              min-width="104px"
            >
              <template #default="{ rowData }">
                <div class="status-cell">
                  <span
                    class="status-dot"
                    :class="{ active: rowData.status === 'published' }"
                  ></span>
                  <span>
                    {{
                      rowData.status === 'published'
                        ? t('custom_page_list.status_published')
                        : t('custom_page_list.status_unpublished')
                    }}
                  </span>
                </div>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('custom_page_list.col_created_at')"
              min-width="128px"
            >
              <template #default="{ rowData }">
                <span>
                  {{ rowData.createdAt ? formatDate(rowData.createdAt) : '-' }}
                </span>
              </template>
            </pwc-table-column>
            <pwc-table-column
              :title="t('custom_page_list.col_updated_at')"
              min-width="128px"
            >
              <template #default="{ rowData }">
                <span>
                  {{ rowData.updatedAt ? formatDate(rowData.updatedAt) : '-' }}
                </span>
              </template>
            </pwc-table-column>
            <pwc-table-column
              key="operation"
              :title="t('custom_page_list.col_actions')"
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
                    {{ t('custom_page_list.edit') }}
                  </cuplayer-button>
                  <plv-tooltip
                    v-if="rowData.status !== 'published'"
                    :content="t('custom_page_list.tooltip_unpublished_no_qr')"
                    placement="top"
                  >
                    <span class="tooltip-wrapper">
                      <cuplayer-button
                        link-btn
                        class="icon-btn"
                        :disabled="rowData.status !== 'published'"
                      >
                        <img :src="qrIcon" class="qr-icon" />
                        {{ t('custom_page_list.generate_qr') }}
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
                    {{ t('custom_page_list.generate_qr') }}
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
                        <pwc-dropdown-item @click="handleCopyLink(rowData)">
                          <div class="dropdown-item-content">
                            <plv-icon class="plv-admin-icon-link" />
                            <span>{{ t('custom_page_list.copy_link') }}</span>
                          </div>
                        </pwc-dropdown-item>
                        <pwc-dropdown-item
                          v-if="rowData.status === 'published'"
                          @click="handleUnpublish(rowData)"
                        >
                          <div class="dropdown-item-content">
                            <plv-icon class="plv-admin-icon-change" />
                            <span>{{ t('custom_page_list.unpublish') }}</span>
                          </div>
                        </pwc-dropdown-item>
                        <pwc-dropdown-item
                          v-if="canDeleteEntity"
                          type="danger"
                          @click="handleDelete(rowData)"
                        >
                          <div class="dropdown-item-content">
                            <plv-icon class="plv-admin-icon-clear" />
                            <span>{{ t('custom_page_list.delete') }}</span>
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
          <div class="footer-right">
            <plv-config-provider :locale="polyvPaginationLocale">
              <plv-pagination
                v-model="dataContent.pageNumber"
                :page-size.sync="dataContent.pageSize"
                :total-record="dataContent.totalItems"
                :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
                :page-sizes="[10, 20, 50]"
                align="right"
                @currentChange="handleCustomPageListPaginationPageChange"
                @pageSizeChange="handleCustomPageListPaginationSizeChange"
              />
            </plv-config-provider>
          </div>
        </div>
      </div>
    </secure-page-panel>
    <!-- QR code dialog -->
    <plv-dialog
      v-model="qrcodeDialog"
      width="1100px"
      :title="t('custom_page_list.dialog_qr_title')"
    >
      <cp-qr-code v-if="qrcodePageUrl" :url="qrcodePageUrl" />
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
  PwcTable,
  PwcTableColumn,
  PwcInput,
  type PageContent,
  PwcDropdown,
  PwcDropdownMenu,
  PwcDropdownItem,
  PwcIconInfoCircleOutline
} from '@polyv/vue-components';
import { computed, ref, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import {
  getCustomPageListApi,
  deleteCustomPageApi,
  unpublishCustomPageApi,
  type CustomPageItem
} from '@/apis/custom-page';
import { useRouter } from '@/hooks/use-router';
import { plvConfirm } from '@/tools/components';
import { copyVideoUrl } from '@/tools/common';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import { resolveCustomPageShareUrl } from '@/utils/resolveWatchShareBaseUrl';
import blankImg from '@/assets/images/blank.png';
import CpQrCode from '@/pages/secure-video/qr-code/index.vue';
import qrIcon from '@/assets/images/qr.png';
import moreIcon from '@/assets/images/more.png';
import { useUserInfoStore } from '@/store/user-info';
import { canDeleteCustomPageOrColumn } from '@/utils/sub-account-nav';

type CustomPageTableItem = CustomPageItem;

const router = useRouter();
const { t, currentLang } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const { userInfo } = storeToRefs(useUserInfoStore());
const canDeleteEntity = computed(() =>
  canDeleteCustomPageOrColumn({ isChild: userInfo.value?.isChild })
);
const tableData = ref<CustomPageTableItem[]>([]);
const dataContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});
const listLoading = ref(false);
const searchKeyword = ref('');
const qrcodeDialog = ref(false);
const qrcodePageUrl = ref('');

const fetchList = async () => {
  try {
    listLoading.value = true;
    const res = await getCustomPageListApi({
      page: dataContent.value.pageNumber,
      pageSize: dataContent.value.pageSize,
      keyword: searchKeyword.value
    });
    tableData.value = res.list || [];
    dataContent.value.totalItems = res.total || 0;
    dataContent.value.totalPages = Math.ceil(
      res.total / dataContent.value.pageSize
    );
  } catch (error) {
    Toast.error(t('custom_page_list.toast_fetch_failed'));
    console.error(error);
  } finally {
    listLoading.value = false;
  }
};

function handleCustomPageListPaginationPageChange() {
  fetchList();
}

function handleCustomPageListPaginationSizeChange(size: number) {
  dataContent.value.pageSize = size;
  dataContent.value.pageNumber = 1;
  fetchList();
}

const handleSearch = () => {
  dataContent.value = {
    pageNumber: 1,
    pageSize: 10,
    totalItems: 0,
    totalPages: 0,
    contents: []
  };
  fetchList();
};

const handleCreate = () => {
  router.push('/secure/custom-page/create');
};

const handleTitleClick = (row: CustomPageItem) => {
  router.push(`/secure/custom-page/edit/${row.id}`);
};

const handleDelete = async (row: CustomPageItem) => {
  try {
    await plvConfirm({
      message: t('custom_page_list.confirm_delete', {
        name: row.pageName
      }),
      width: '400px'
    });

    await deleteCustomPageApi(row.id);

    Toast.success(t('custom_page_list.toast_delete_ok'));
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
    Toast.error(t('custom_page_list.toast_delete_failed'));
  }
};

const handleGenerateQrcode = async (row: CustomPageItem) => {
  if (row.status !== 'published') {
    Toast.warning(t('custom_page_list.toast_unpublished_no_qr'));
    return;
  }
  if (!row.fullHtmlUrl) {
    Toast.error(t('custom_page_list.toast_missing_url_no_qr'));
    return;
  }
  const shareUrl = await resolveCustomPageShareUrl(row.fullHtmlUrl);
  qrcodePageUrl.value = appendQrcodeEntryParam(shareUrl);
  qrcodeDialog.value = true;
};

const handleCopyLink = async (row: CustomPageItem) => {
  if (row.status !== 'published') {
    Toast.warning(t('custom_page_list.toast_unpublished_no_link'));
    return;
  }
  if (!row.fullHtmlUrl) {
    Toast.error(t('custom_page_list.toast_missing_url_no_link'));
    return;
  }
  const link = await resolveCustomPageShareUrl(row.fullHtmlUrl);
  copyVideoUrl(link);
};

const handleUnpublish = async (row: CustomPageItem) => {
  try {
    await plvConfirm({
      message: t('custom_page_list.confirm_unpublish', {
        name: row.pageName
      }),
      width: '400px'
    });

    await unpublishCustomPageApi(row.id);

    Toast.success(t('custom_page_list.toast_unpublish_ok'));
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
    Toast.error(t('custom_page_list.toast_unpublish_failed'));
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

const getRowKey = (rowData: CustomPageTableItem) => rowData.id;

onMounted(() => {
  fetchList();
});
</script>

<style lang="scss" scoped>
.custom-page-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.custom-page-page :deep(.secure-page-panel) {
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

  .custom-page-table {
    :deep(thead tr) {
      height: 54px;
      th {
        background-color: #f7f8fa;
        font-weight: 500;
        color: #333;
      }
    }

    :deep(tbody tr) {
      height: 88px;
    }
  }
}

.page-info {
  display: flex;
  align-items: center;

  .meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
    overflow: hidden;

    .title {
      font-size: 14px;
      font-weight: 500;
      color: #333;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &.clickable-title {
        cursor: pointer;

        &:hover {
          color: #3f76fc;
        }
      }
    }

    .desc {
      font-size: 12px;
      color: #858685;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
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
    background-color: #d8d8d8;

    &.active {
      background-color: #52c41a;
    }
  }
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
    color: #3f76fc;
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
    color: #3f76fc;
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
  justify-content: flex-end;
  align-items: center;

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
      color: #3f76fc !important;
      width: 64px !important;

      &:hover {
        background-color: rgba(63, 118, 252, 0.1) !important;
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
    color: #999;
    line-height: 20px;

    .tips-title {
      color: #666;
      margin-bottom: 8px;
      font-size: 13px;
      font-weight: 500;
    }

    .tips-item {
      margin-bottom: 8px;
    }
  }
}

:deep(.pwc-dropdown-item) {
  .dropdown-item-content {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    text-align: left;
  }

  &.pwc-dropdown-item--danger {
    .dropdown-item-content {
      color: #ff3b30;
    }
  }
}
</style>
