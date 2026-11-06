<template>
  <div class="custom-page-page">
    <secure-page-panel>
      <page-section-header :title="t('custom_page_list.title')" />
      <section class="page-workspace-hero">
        <div class="page-workspace-hero__copy">
          <span class="page-workspace-hero__eyebrow">
            <i aria-hidden="true"></i>
            QRVeo Page Studio
          </span>
          <h2>{{ t('custom_page_list.workspace_title') }}</h2>
          <p>{{ t('custom_page_list.workspace_desc') }}</p>
          <div class="page-workspace-hero__actions">
            <router-link
              class="workspace-action workspace-action--primary"
              to="/secure/custom-page/create"
            >
              <span>{{ t('custom_page_list.view_templates') }}</span>
              <span aria-hidden="true">→</span>
            </router-link>
            <span class="page-workspace-hero__total">
              <strong>{{ dataContent.totalItems }}</strong>
              {{ t('custom_page_list.total_pages') }}
            </span>
          </div>
        </div>
        <div class="page-workspace-hero__features">
          <div>
            <span>01</span>
            <p>{{ t('custom_page_list.tips_1') }}</p>
          </div>
          <div>
            <span>02</span>
            <p>{{ t('custom_page_list.tips_2') }}</p>
          </div>
          <div>
            <span>03</span>
            <p>{{ t('custom_page_list.tips_3') }}</p>
          </div>
        </div>
      </section>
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
            <div class="page-summary">
              <span>
                <strong>{{ publishedOnPage }}</strong>
                {{ t('custom_page_list.published_now') }}
              </span>
              <span>
                <strong>{{ draftOnPage }}</strong>
                {{ t('custom_page_list.draft_now') }}
              </span>
            </div>
          </div>
          <div class="right-actions">
            <button
              type="button"
              class="list-refresh-button"
              :disabled="listLoading"
              @click="handleRefresh"
            >
              <span
                class="list-refresh-button__icon"
                :class="{ 'is-loading': listLoading }"
                aria-hidden="true"
              >
                ↻
              </span>
              {{ t('custom_page_list.refresh') }}
            </button>
            <cuplayer-button type="new" @click="handleCreate">
              {{ t('custom_page_list.create_page') }}
            </cuplayer-button>
          </div>
        </div>

        <div v-if="listError" class="list-error" role="alert">
          <span>{{ listError }}</span>
          <button type="button" @click="handleRefresh">
            {{ t('custom_page_list.retry') }}
          </button>
        </div>

        <div class="content">
          <div
            v-if="tableData.length === 0 && !listLoading"
            class="empty-tips-container"
          >
            <div class="empty-tips">
              <div class="current-account">
                {{ t('custom_page_list.current_account') }}:
                <strong>{{ currentAccount }}</strong>
              </div>
              <div class="account-hint">
                {{ t('custom_page_list.empty_account_hint') }}
              </div>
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
import { computed, ref, onBeforeUnmount, onMounted } from 'vue';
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
const currentAccount = computed(
  () =>
    userInfo.value?.email ||
    userInfo.value?.childEmail ||
    userInfo.value?.name ||
    t('custom_page_list.unknown_account')
);
const tableData = ref<CustomPageTableItem[]>([]);
const publishedOnPage = computed(
  () => tableData.value.filter((page) => page.status === 'published').length
);
const draftOnPage = computed(
  () => tableData.value.filter((page) => page.status !== 'published').length
);
const dataContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});
const listLoading = ref(false);
const listError = ref('');
const searchKeyword = ref('');
const qrcodeDialog = ref(false);
const qrcodePageUrl = ref('');
let lastFetchedAt = 0;

const fetchList = async () => {
  if (listLoading.value) {
    return;
  }
  try {
    listLoading.value = true;
    listError.value = '';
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
    lastFetchedAt = Date.now();
  } catch (error) {
    listError.value = t('custom_page_list.toast_fetch_failed');
    Toast.error(t('custom_page_list.toast_fetch_failed'));
    console.error(error);
  } finally {
    listLoading.value = false;
  }
};

const handleRefresh = () => {
  void fetchList();
};

const refreshWhenVisible = () => {
  if (document.hidden || Date.now() - lastFetchedAt < 1500) {
    return;
  }
  void fetchList();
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
  document.addEventListener('visibilitychange', refreshWhenVisible);
  window.addEventListener('focus', refreshWhenVisible);
  void fetchList();
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', refreshWhenVisible);
  window.removeEventListener('focus', refreshWhenVisible);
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

.page-workspace-hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(300px, 0.85fr);
  gap: 30px;
  overflow: hidden;
  flex-shrink: 0;
  margin-bottom: 20px;
  padding: 28px 30px;
  border: 1px solid #E7F5F3;
  border-radius: 18px;
  background:
    radial-gradient(circle at 82% 8%, rgb(15 118 110 / 11%), transparent 28%),
    radial-gradient(circle at 16% 4%, rgb(15 118 110 / 11%), transparent 32%),
    linear-gradient(135deg, #E7F5F3, #ffffff);

  &::after {
    content: '';
    position: absolute;
    top: -112px;
    right: 12%;
    width: 240px;
    height: 240px;
    border: 1px solid rgb(15 118 110 / 8%);
    border-radius: 50%;
    pointer-events: none;
  }
}

.page-workspace-hero__copy {
  position: relative;
  z-index: 1;
  min-width: 0;

  h2 {
    max-width: 760px;
    margin: 11px 0 0;
    color: #172554;
    font-size: clamp(25px, 2.7vw, 38px);
    font-weight: 650;
    line-height: 1.2;
    letter-spacing: -0.035em;
  }

  > p {
    max-width: 720px;
    margin: 11px 0 0;
    color: #64748B;
    font-size: 13px;
    line-height: 1.75;
  }
}

.page-workspace-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #0F766E;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.14em;
  text-transform: uppercase;

  i {
    width: 22px;
    height: 2px;
    border-radius: 99px;
    background: linear-gradient(90deg, #0F766E, #0d9488);
  }
}

.page-workspace-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 20px;
}

.workspace-action {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 15px;
  border-radius: 10px;
  color: #FFFFFF;
  background: linear-gradient(94deg, #0F766E, #0d9488);
  box-shadow: 0 8px 20px rgb(15 118 110 / 21%);
  font-size: 12px;
  font-weight: 650;
  text-decoration: none;
  transition:
    transform 150ms ease,
    box-shadow 150ms ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 11px 26px rgb(15 118 110 / 29%);
  }
}

.page-workspace-hero__total {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  color: #64748B;
  font-size: 11px;

  strong {
    color: #172554;
    font-size: 20px;
    font-weight: 680;
  }
}

.page-workspace-hero__features {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 8px;

  div {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr);
    align-items: center;
    gap: 10px;
    min-height: 47px;
    padding: 8px 12px;
    border: 1px solid rgb(255 255 255 / 84%);
    border-radius: 11px;
    background: rgb(255 255 255 / 68%);
    box-shadow: 0 5px 16px rgb(17 94 89 / 4%);
    backdrop-filter: blur(12px);
  }

  span {
    color: #0F766E;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  p {
    display: -webkit-box;
    overflow: hidden;
    margin: 0;
    color: #475569;
    font-size: 11px;
    line-height: 1.55;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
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
  gap: 18px;
  margin-bottom: 18px;
  padding: 12px 14px;
  border: 1px solid #E7F5F3;
  border-radius: 14px;
  background: #F8FAFC;

  .left-filters {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }

  .search-input {
    width: min(310px, 36vw);
  }

  .right-actions {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
  }
}

.list-refresh-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 13px;
  border: 1px solid #b9cec4;
  border-radius: 9px;
  background: #FFFFFF;
  color: #0F766E;
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: #0F766E;
    background: #F3F8F6;
  }

  &:disabled {
    cursor: wait;
    opacity: 0.65;
  }
}

.list-refresh-button__icon {
  display: inline-block;
  font-size: 17px;
  line-height: 1;

  &.is-loading {
    animation: list-refresh-spin 0.8s linear infinite;
  }
}

@keyframes list-refresh-spin {
  to {
    transform: rotate(360deg);
  }
}

.list-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: -6px 0 14px;
  padding: 10px 13px;
  border: 1px solid #fecdd3;
  border-radius: 10px;
  background: #FFF1F2;
  color: #BE123C;
  font-size: 12px;

  button {
    flex: none;
    border: 0;
    background: transparent;
    color: #9F1239;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
}

.page-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 28px;
    padding: 0 9px;
    border: 1px solid #E7F5F3;
    border-radius: 999px;
    color: #64748B;
    background: #FFFFFF;
    font-size: 9px;
    white-space: nowrap;
  }

  strong {
    color: #172554;
    font-size: 11px;
    font-weight: 700;
  }
}

.content {
  flex: 1;
  overflow: auto;
  display: flex;
  flex-direction: column;
  position: relative;

  .custom-page-table {
    overflow: hidden;
    border: 1px solid #E7F5F3;
    border-radius: 14px;

    :deep(thead tr) {
      height: 48px;
      th {
        border-color: #E7F5F3;
        background-color: #F8FAFC;
        color: #475569;
        font-size: 11px;
        font-weight: 650;
      }
    }

    :deep(tbody tr) {
      height: 82px;
      transition: background 150ms ease;

      &:hover {
        background: #F1F5F9;
      }
    }

    :deep(tbody td) {
      border-color: #E7F5F3;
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
      font-size: 13px;
      font-weight: 650;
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
      font-size: 10px;
      color: #64748B;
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
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: #E2E8F0;

    &.active {
      background-color: #0F766E;
      box-shadow: 0 0 0 3px rgb(15 118 110 / 10%);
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

  border: 1px dashed #E7F5F3;
  border-radius: 14px;
  background:
    radial-gradient(circle at 50% 40%, rgb(15 118 110 / 7%), transparent 32%),
    #E7F5F3;

  .empty-img {
    width: 56px;
    margin-bottom: 18px;
    opacity: 0.72;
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

    .current-account {
      margin-bottom: 3px;
      color: #0F766E;
      font-size: 13px;
    }

    .account-hint {
      margin-bottom: 14px;
      color: #475569;
    }

    .tips-title {
      color: #475569;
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
      color: #DC2626;
    }
  }
}

@media (width <= 960px) {
  .page-workspace-hero {
    grid-template-columns: 1fr;
    gap: 20px;
    padding: 24px;
  }

  .page-workspace-hero__features {
    grid-template-columns: repeat(3, minmax(0, 1fr));

    div {
      grid-template-columns: 1fr;
      align-items: start;
      min-height: 92px;
    }
  }

  .filter-bar {
    align-items: stretch;
    flex-direction: column;

    .left-filters {
      align-items: stretch;
      flex-direction: column;
    }

    .search-input {
      width: 100%;
    }

    .right-actions {
      align-self: flex-end;
    }
  }
}

@media (width >= 900px) and (height <= 900px) {
  .page-workspace-hero {
    display: none;
  }

  .custom-page-page :deep(.page-section-header) {
    margin-bottom: 12px;
  }

  .filter-bar {
    margin-bottom: 12px;
  }
}

@media (width <= 620px) {
  .page-workspace-hero {
    padding: 20px 17px;
    border-radius: 15px;
  }

  .page-workspace-hero__copy h2 {
    font-size: 25px;
  }

  .page-workspace-hero__features {
    display: none;
  }

  .filter-bar {
    padding: 10px;

    .right-actions {
      width: 100%;

      :deep(button) {
        width: 100%;
      }
    }
  }

  .page-summary {
    span {
      flex: 1;
      justify-content: center;
    }
  }
}
</style>
