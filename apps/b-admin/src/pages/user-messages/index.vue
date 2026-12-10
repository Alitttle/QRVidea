<template>
  <div class="user-messages-page">
    <secure-page-panel>
      <page-section-header :title="t('user_messages_list.page_title')" />
      <div class="page-content">
        <div class="toolbar">
          <plv-input
            v-model="keyword"
            :placeholder="t('user_messages_list.search_placeholder')"
            class="search-input"
            suffix-icon="search"
            @keyup.enter="handleSearch"
            @change="handleSearch"
          />
          <cuplayer-button type="new" @click="handleCreate">
            {{ t('user_messages_list.new_form') }}
          </cuplayer-button>
        </div>

        <pwc-table
          v-loading="loading"
          :data="list"
          :row-key="(row) => row.id"
          class="template-table"
          :collapse-color="false"
        >
          <pwc-table-column width="55">
            <template #header>
              <div class="col-checkbox">
                <plv-checkbox
                  :checked="isAllSelected"
                  @change="handleSelectAll"
                />
              </div>
            </template>
            <template #default="{ rowData }">
              <div class="col-checkbox">
                <plv-checkbox
                  :checked="isSelected(rowData.id)"
                  @change="handleCheckboxChange(rowData.id, $event)"
                />
              </div>
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('user_messages_list.col_form_name')"
            min-width="200px"
          >
            <template #default="{ rowData }">
              <span
                class="template-name template-name--link"
                :title="rowData.name"
                @click="handleDetail(rowData)"
              >
                {{ rowData.name }}
              </span>
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('user_messages_list.col_reference_count')"
            width="120px"
            align="center"
          >
            <template #default="{ rowData }">
              {{ rowData.referencedCount ?? 0 }}
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('user_messages_list.col_submit_users')"
            width="120px"
            align="center"
          >
            <template #default="{ rowData }">
              {{ rowData.submitCount ?? 0 }}
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('user_messages_list.col_created_at')"
            width="180px"
          >
            <template #default="{ rowData }">
              {{ formatDate(rowData.created_at) }}
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('user_messages_list.col_actions')"
            :width="compactViewport ? '112px' : '180px'"
            fixed="right"
            type="operation"
          >
            <template #default="{ rowData }">
              <div class="mobile-table-actions">
                <cuplayer-button
                  link-btn
                  type="operate"
                  @click="handleDetail(rowData)"
                >
                  {{ t('user_messages_list.action_detail') }}
                </cuplayer-button>
                <cuplayer-button
                  link-btn
                  type="operate"
                  @click="handleEdit(rowData)"
                >
                  {{ t('user_messages_list.action_edit') }}
                </cuplayer-button>
                <cuplayer-button
                  link-btn
                  type="delete"
                  @click="handleDelete(rowData)"
                >
                  {{ t('user_messages_list.action_delete') }}
                </cuplayer-button>
              </div>
            </template>
          </pwc-table-column>
        </pwc-table>

        <div class="table-footer">
          <div class="batch-actions">
            <span class="selected-count">
              {{
                t('user_messages_list.selected_count', {
                  count: selection.length
                })
              }}
            </span>
            <plv-button
              type="cancel"
              :disabled="!selection.length"
              @click="handleBatchDelete"
            >
              {{ t('user_messages_list.action_delete') }}
            </plv-button>
          </div>
          <div class="pagination-container">
            <plv-config-provider :locale="polyvPaginationLocale">
              <plv-pagination
                v-model="page"
                :page-size.sync="pageSize"
                :total-record="total"
                :layout="['prev', 'pager', 'next', 'total', 'sizes', 'jumper']"
                :page-sizes="[10, 20, 50]"
                @currentChange="fetchList"
                @pageSizeChange="handleSizeChange"
              />
            </plv-config-provider>
          </div>
        </div>
      </div>
    </secure-page-panel>

    <plv-dialog
      v-model="showDeleteDialog"
      :title="t('user_messages_list.dialog_delete_title')"
      width="400px"
      append-to-body
    >
      <div class="delete-confirm-body">
        {{ deleteConfirmMessage }}
      </div>
      <template #footer>
        <div class="dialog-footer">
          <cuplayer-button type="cancel" @click="showDeleteDialog = false">
            {{ t('user_messages_list.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button type="delete" @click="confirmDelete">
            {{ t('user_messages_list.action_delete') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </div>
</template>

<script setup lang="ts">
import { useCompactViewport } from '@/hooks/use-compact-viewport';
import { ref, computed, onMounted } from 'vue';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import {
  Input as PlvInput,
  Button as PlvButton,
  Checkbox as PlvCheckbox,
  Pagination as PlvPagination,
  Dialog as PlvDialog,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import { PwcTable, PwcTableColumn } from '@polyv/vue-components';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import {
  getFormTemplateListApi,
  batchDeleteFormTemplateApi
} from '@/apis/column-form-template';
import type { FormTemplate } from '@/types/column-form-template';
import { useRouter } from '@/hooks/use-router';

const router = useRouter();
const { t, currentLang } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

const loading = ref(false);
const keyword = ref('');
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const list = ref<FormTemplate[]>([]);
const selection = ref<number[]>([]);

const showDeleteDialog = ref(false);
const deleteTargetIds = ref<number[]>([]);

const deleteConfirmMessage = computed(() => {
  if (deleteTargetIds.value.length === 1) {
    const target = list.value.find((i) => i.id === deleteTargetIds.value[0]);
    return t('user_messages_list.confirm_delete_one', {
      name: target?.name || ''
    });
  }
  return t('user_messages_list.confirm_delete_multi', {
    count: deleteTargetIds.value.length
  });
});

const isAllSelected = computed(() => {
  if (!list.value.length) return false;
  return list.value.every((item) => selection.value.includes(item.id));
});

function isSelected(id: number) {
  return selection.value.includes(id);
}

function handleSelectAll(checked: boolean) {
  if (checked) {
    list.value.forEach((item) => {
      if (!selection.value.includes(item.id)) {
        selection.value.push(item.id);
      }
    });
  } else {
    const currentIds = list.value.map((i) => i.id);
    selection.value = selection.value.filter((id) => !currentIds.includes(id));
  }
}

function handleCheckboxChange(id: number, checked: boolean) {
  if (checked) {
    if (!selection.value.includes(id)) selection.value.push(id);
  } else {
    selection.value = selection.value.filter((i) => i !== id);
  }
}

async function fetchList() {
  loading.value = true;
  try {
    const res = await getFormTemplateListApi({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value || undefined
    });
    list.value = res.list || [];
    total.value = res.total || 0;
  } catch {
    list.value = [];
  } finally {
    loading.value = false;
  }
}

const compactViewport = useCompactViewport();

function handleSearch() {
  page.value = 1;
  fetchList();
}

function handleSizeChange(size: number) {
  pageSize.value = size;
  page.value = 1;
  fetchList();
}

function formatDate(dateStr?: string) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString(currentLang.value.replace('_', '-'), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function handleCreate() {
  router.push('/secure/user-messages/create');
}

function handleDetail(row: FormTemplate) {
  router.push(`/secure/user-messages/detail/${row.id}`);
}

function handleEdit(row: FormTemplate) {
  router.push(`/secure/user-messages/create/${row.id}`);
}

function handleDelete(row: FormTemplate) {
  deleteTargetIds.value = [row.id];
  showDeleteDialog.value = true;
}

function handleBatchDelete() {
  if (!selection.value.length) {
    Toast.warning(t('user_messages_list.toast_select_delete'));
    return;
  }
  deleteTargetIds.value = [...selection.value];
  showDeleteDialog.value = true;
}

async function confirmDelete() {
  try {
    const { deletedCount = 0 } = await batchDeleteFormTemplateApi({
      ids: deleteTargetIds.value
    });
    if (deletedCount > 0) {
      Toast.success(
        t('user_messages_list.toast_delete_ok', { count: deletedCount })
      );
    } else {
      Toast.warning(t('user_messages_list.toast_delete_none'));
    }
    selection.value = selection.value.filter(
      (id) => !deleteTargetIds.value.includes(id)
    );
    await fetchList();
  } catch (err: any) {
    Toast.error(err?.message || t('user_messages_list.toast_delete_fail'));
  } finally {
    showDeleteDialog.value = false;
    deleteTargetIds.value = [];
  }
}

onMounted(() => {
  fetchList();
});
</script>

<style lang="scss" scoped>
.user-messages-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.user-messages-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.page-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .search-input {
    width: 280px;
  }
}

.template-name {
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-block;

  &--link {
    cursor: pointer;
  }
}

.table-footer {
  margin-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;

  .batch-actions {
    display: flex;
    gap: 12px;
    align-items: center;

    .selected-count {
      font-size: 14px;
      color: #475569;
      padding: 6px 12px;
    }
  }

  .pagination-container {
    display: flex;
    justify-content: flex-end;
  }
}

.delete-confirm-body {
  padding: 20px 4px;
  font-size: 14px;
  color: #172554;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (width <= 760px) {
  .toolbar,
  .table-footer {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .toolbar .search-input {
    width: 100%;
  }

  .batch-actions {
    flex-wrap: wrap;
  }

  .pagination-container {
    overflow-x: auto;
    justify-content: flex-start;
  }
}
</style>
