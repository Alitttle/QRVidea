<template>
  <div class="user-messages-detail-page">
    <secure-page-panel>
      <page-section-header>
        <template #title>
          <cuplayer-breadcrumb />
        </template>
      </page-section-header>

      <div class="page-content">
        <!-- Header -->
        <div v-loading="headerLoading" class="detail-header">
          <div class="header-left">
            <h2 class="template-name">{{ template.name }}</h2>
            <cuplayer-button link-btn class="edit-icon-btn" @click="handleEdit">
              <plv-icon class="plv-admin-icon-change" />
            </cuplayer-button>
          </div>
          <div class="header-subtitle">
            {{
              t('user_messages_detail_page.header_fields', {
                fields: fieldLabels
              })
            }}
          </div>
        </div>

        <!-- Statistics -->
        <div class="stats-section">
          <div class="section-title">
            {{ t('user_messages_detail_page.section_stats') }}
          </div>
          <div class="statistics-row">
            <div class="stat-card">
              <div class="stat-label">
                {{ t('user_messages_detail_page.stat_yesterday') }}
                <plv-tooltip
                  :content="t('user_messages_detail_page.stat_yesterday_tip')"
                  placement="top"
                >
                  <i class="el-icon-question help-icon"></i>
                </plv-tooltip>
              </div>
              <div class="stat-value">
                {{ template.yesterdaySubmitCount ?? 0 }}
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-label">
                {{ t('user_messages_detail_page.stat_total') }}
                <plv-tooltip
                  :content="t('user_messages_detail_page.stat_total_tip')"
                  placement="top"
                >
                  <i class="el-icon-question help-icon"></i>
                </plv-tooltip>
              </div>
              <div class="stat-value">{{ template.submitCount ?? 0 }}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">
                {{ t('user_messages_detail_page.stat_ref') }}
                <plv-tooltip
                  :content="t('user_messages_detail_page.stat_ref_tip')"
                  placement="top"
                >
                  <i class="el-icon-question help-icon"></i>
                </plv-tooltip>
              </div>
              <div class="stat-value">{{ template.referencedCount ?? 0 }}</div>
            </div>
          </div>
        </div>

        <!-- Tabs -->
        <div class="tabs-section">
          <div class="section-title">
            {{ t('user_messages_detail_page.section_form_detail') }}
          </div>
          <div class="tabs-container">
            <div class="tab-header">
              <div class="tab-buttons">
                <div
                  class="tab-btn"
                  :class="{ active: activeTab === 'records' }"
                  @click="activeTab = 'records'"
                >
                  {{ t('user_messages_detail_page.tab_users') }}
                </div>
                <div
                  class="tab-btn"
                  :class="{ active: activeTab === 'columns' }"
                  @click="activeTab = 'columns'"
                >
                  {{ t('user_messages_detail_page.tab_columns') }}
                </div>
              </div>
              <div v-if="activeTab === 'records'" class="tab-actions">
                <cuplayer-button type="operate" @click="handleExport">
                  <plv-icon class="plv-admin-icon-export" />
                  {{ t('user_messages_detail_page.btn_export') }}
                </cuplayer-button>
              </div>
            </div>

            <!-- Records Tab -->
            <div v-if="activeTab === 'records'" class="tab-content">
              <pwc-table
                v-loading="recordsLoading"
                :data="records"
                class="records-table"
                :collapse-color="false"
              >
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_user_info')"
                  min-width="250px"
                >
                  <template #default="{ rowData }">
                    <div class="user-info">
                      <img
                        class="avatar"
                        :src="rowData.viewer?.avatar || defaultAvatar"
                        alt=""
                      />
                      <div class="meta">
                        <div class="nickname">
                          {{
                            rowData.viewer?.realName ||
                            rowData.viewer?.nickname ||
                            '-'
                          }}
                        </div>
                        <div class="openid">
                          {{ t('user_messages_detail_page.wx_openid')
                          }}{{ rowData.viewer?.weixinOpenId || '-' }}
                        </div>
                      </div>
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_form_name')"
                  width="200px"
                >
                  <template #default>
                    {{ template.name }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_submitted_at')"
                  width="180px"
                >
                  <template #default="{ rowData }">
                    {{ formatDate(rowData.created_at) }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_actions')"
                  width="100px"
                  fixed="right"
                >
                  <template #default="{ rowData }">
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleViewRecordDetail(rowData)"
                    >
                      {{ t('user_messages_detail_page.btn_detail') }}
                    </cuplayer-button>
                  </template>
                </pwc-table-column>
              </pwc-table>

              <div class="pagination-container">
                <plv-config-provider :locale="polyvPaginationLocale">
                  <plv-pagination
                    v-model="recordsPage"
                    :page-size.sync="recordsPageSize"
                    :total-record="recordsTotal"
                    :layout="[
                      'prev',
                      'pager',
                      'next',
                      'total',
                      'sizes',
                      'jumper'
                    ]"
                    :page-sizes="[10, 20, 50]"
                    @currentChange="fetchRecords"
                    @pageSizeChange="handleRecordsSizeChange"
                  />
                </plv-config-provider>
              </div>
            </div>

            <!-- Columns Tab -->
            <div v-if="activeTab === 'columns'" class="tab-content">
              <pwc-table
                v-loading="columnsLoading"
                :data="columns"
                class="columns-table"
                :collapse-color="false"
              >
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_column_name')"
                  min-width="300px"
                >
                  <template #default="{ rowData }">
                    <div class="column-info">
                      <div class="cover">
                        <img
                          v-if="rowData.coverUrl"
                          :src="rowData.coverUrl"
                          alt=""
                        />
                      </div>
                      <span class="column-name" :title="rowData.columnName">
                        {{ rowData.columnName }}
                      </span>
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_collected_count')"
                  width="140px"
                  align="center"
                >
                  <template #default="{ rowData }">
                    {{ rowData.submitCount ?? 0 }}
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_status')"
                  width="120px"
                >
                  <template #default="{ rowData }">
                    <div class="status-cell">
                      <span
                        class="status-dot"
                        :class="{ active: rowData.shelfStatus === 1 }"
                      ></span>
                      {{
                        rowData.shelfStatus === 1
                          ? t('user_messages_detail_page.status_active')
                          : t('user_messages_detail_page.status_off')
                      }}
                    </div>
                  </template>
                </pwc-table-column>
                <pwc-table-column
                  :title="t('user_messages_detail_page.col_actions')"
                  width="200px"
                  fixed="right"
                  type="operation"
                >
                  <template #default="{ rowData }">
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleDownloadColumnRecords(rowData)"
                    >
                      {{ t('user_messages_detail_page.btn_download') }}
                    </cuplayer-button>
                    <cuplayer-button
                      link-btn
                      type="operate"
                      @click="handleViewColumn(rowData)"
                    >
                      {{ t('user_messages_detail_page.btn_column_detail') }}
                    </cuplayer-button>
                  </template>
                </pwc-table-column>
              </pwc-table>

              <div class="pagination-container">
                <plv-config-provider :locale="polyvPaginationLocale">
                  <plv-pagination
                    v-model="columnsPage"
                    :page-size.sync="columnsPageSize"
                    :total-record="columnsTotal"
                    :layout="[
                      'prev',
                      'pager',
                      'next',
                      'total',
                      'sizes',
                      'jumper'
                    ]"
                    :page-sizes="[10, 20, 50]"
                    @currentChange="fetchColumns"
                    @pageSizeChange="handleColumnsSizeChange"
                  />
                </plv-config-provider>
              </div>
            </div>
          </div>
        </div>
      </div>
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import {
  Icon as PlvIcon,
  Tooltip as PlvTooltip,
  Pagination as PlvPagination,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import { PwcTable, PwcTableColumn } from '@polyv/vue-components';
import CuplayerBreadcrumb from '@/components/breadcrumb.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import {
  getFormTemplateDetailApi,
  getTemplateRecordsApi,
  getTemplateColumnsApi,
  downloadFormRecordsApi
} from '@/apis/column-form-template';
import type {
  FormTemplate,
  ViewerFormRecord,
  TemplateColumnItem
} from '@/types/column-form-template';
import { useRoute, useRouter } from '@/hooks/use-router';
import { defaultAvatar } from '@/utils/const';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const route = useRoute();
const router = useRouter();
const { t, currentLang } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const templateId = computed(() => Number(route.params.id));

const headerLoading = ref(false);
const template = ref<Partial<FormTemplate>>({});
const activeTab = ref<'records' | 'columns'>('records');

const fieldLabels = computed(() =>
  (template.value.fields || []).map((f) => f.fieldLabel).join('、')
);

// Records tab
const recordsLoading = ref(false);
const records = ref<ViewerFormRecord[]>([]);
const recordsPage = ref(1);
const recordsPageSize = ref(10);
const recordsTotal = ref(0);

// Columns tab
const columnsLoading = ref(false);
const columns = ref<TemplateColumnItem[]>([]);
const columnsPage = ref(1);
const columnsPageSize = ref(10);
const columnsTotal = ref(0);

function formatDate(dateStr?: string) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const locale = currentLang.value.replace('_', '-');
  return d.toLocaleString(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

async function fetchDetail() {
  headerLoading.value = true;
  try {
    const res = await getFormTemplateDetailApi(templateId.value);
    template.value =
      res && res.template && typeof res.template === 'object'
        ? res.template
        : {};
  } catch {
    Toast.error(t('user_messages_detail_page.toast_load_fail'));
  } finally {
    headerLoading.value = false;
  }
}

async function fetchRecords() {
  recordsLoading.value = true;
  try {
    const res = await getTemplateRecordsApi(templateId.value, {
      page: recordsPage.value,
      pageSize: recordsPageSize.value
    });
    records.value = Array.isArray(res?.list) ? res.list : [];
    recordsTotal.value = res.total || 0;
  } catch {
    records.value = [];
  } finally {
    recordsLoading.value = false;
  }
}

async function fetchColumns() {
  columnsLoading.value = true;
  try {
    const res = await getTemplateColumnsApi(templateId.value, {
      page: columnsPage.value,
      pageSize: columnsPageSize.value
    });
    columns.value = Array.isArray(res?.list) ? res.list : [];
    columnsTotal.value = res.total || 0;
  } catch {
    columns.value = [];
  } finally {
    columnsLoading.value = false;
  }
}

function handleRecordsSizeChange(size: number) {
  recordsPageSize.value = size;
  recordsPage.value = 1;
  fetchRecords();
}

function handleColumnsSizeChange(size: number) {
  columnsPageSize.value = size;
  columnsPage.value = 1;
  fetchColumns();
}

function handleEdit() {
  router.push(`/secure/user-messages/create/${templateId.value}`);
}

function handleViewRecordDetail(record: ViewerFormRecord) {
  router.push({
    path: `/secure/user-messages/collection-detail/${record.id}`,
    query: {
      from: 'template-detail',
      templateId: String(templateId.value)
    }
  });
}

function handleViewColumn(col: TemplateColumnItem) {
  router.push(`/secure/video-column/edit/${col.columnId}`);
}

async function handleDownloadColumnRecords(col: TemplateColumnItem) {
  try {
    await downloadFormRecordsApi({
      templateId: templateId.value,
      columnId: col.columnId
    });
    Toast.success(t('user_messages_detail_page.toast_download_ok'));
  } catch {
    Toast.error(t('user_messages_detail_page.toast_download_fail'));
  }
}

async function handleExport() {
  try {
    await downloadFormRecordsApi({
      templateId: templateId.value
    });
    Toast.success(t('user_messages_detail_page.toast_download_ok'));
  } catch {
    Toast.error(t('user_messages_detail_page.toast_download_fail'));
  }
}

watch(activeTab, (tab) => {
  if (tab === 'records') fetchRecords();
  else fetchColumns();
});

onMounted(() => {
  fetchDetail();
  fetchRecords();
});
</script>

<style lang="scss" scoped>
.user-messages-detail-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #F8FAFC;
}

.page-content {
  flex: 1;
  overflow-y: auto;
}

.detail-header {
  background: #FFFFFF;
  padding: 24px;
  border-radius: 4px;
  margin-bottom: 16px;

  .header-left {
    display: flex;
    align-items: center;
    gap: 12px;

    .template-name {
      font-size: 18px;
      font-weight: 600;
      color: #172554;
      margin: 0;
    }

    .edit-icon-btn {
      color: #475569;
      padding: 4px;

      &:hover {
        color: #0F766E;
      }
    }
  }

  .header-subtitle {
    margin-top: 8px;
    font-size: 14px;
    color: #64748B;
  }
}

.stats-section,
.tabs-section {
  background: #FFFFFF;
  padding: 24px;
  border-radius: 4px;
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #172554;
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid #0F766E;
  line-height: 1;
}

.statistics-row {
  display: flex;
  gap: 24px;

  .stat-card {
    flex: 1;
    height: 94px;
    background: #F8FAFC;
    padding: 16px 20px;
    border-radius: 4px;

    .stat-label {
      font-size: 14px;
      color: #475569;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 4px;

      .help-icon {
        font-size: 14px;
        color: #E2E8F0;
        cursor: pointer;
      }
    }

    .stat-value {
      font-size: 32px;
      font-weight: 600;
      color: #172554;
      font-family: D-DIN-PRO-Regular, sans-serif;
    }
  }
}

.tabs-container {
  .tab-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;

    .tab-buttons {
      display: inline-flex;
      background: #F8FAFC;
      padding: 4px;
      border-radius: 4px;

      .tab-btn {
        padding: 6px 24px;
        font-size: 14px;
        cursor: pointer;
        border-radius: 4px;
        color: #475569;
        transition: all 0.3s;

        &.active {
          background: #FFFFFF;
          color: #0F766E;
          font-weight: 500;
          box-shadow: 0 2px 4px rgba(11, 18, 32, 0.05);
        }
      }
    }

    .tab-actions {
      display: flex;
      gap: 8px;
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
    background: #F8FAFC;
    object-fit: cover;
  }

  .meta {
    .nickname {
      font-size: 14px;
      color: #172554;
      margin-bottom: 2px;
    }

    .openid {
      font-size: 12px;
      color: #64748B;
    }
  }
}

.column-info {
  display: flex;
  align-items: center;
  gap: 12px;

  .cover {
    width: 80px;
    height: 45px;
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

  .column-name {
    font-size: 14px;
    color: #172554;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 200px;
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
    background: #E2E8F0;

    &.active {
      background: #0F766E;
    }
  }
}

.pagination-container {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
