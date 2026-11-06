<template>
  <plv-dialog
    :visible="modelValue"
    :title="t('dialog_template_selector.title')"
    width="680px"
    append-to-body
    @close="handleClose"
    @visibleChange="(val) => emit('update:modelValue', val)"
  >
    <div class="template-select-content">
      <div class="search-bar">
        <plv-input
          v-model="keyword"
          :placeholder="t('dialog_template_selector.search_placeholder')"
          class="search-input"
          suffix-icon="search"
          @keyup.enter="handleSearch"
          @change="handleSearch"
        />
        <cuplayer-button type="operate" class="refresh-btn" @click="fetchList">
          <plv-icon class="plv-admin-icon-refresh" />
        </cuplayer-button>
        <cuplayer-button type="operate" @click="handleCreateNew">
          {{ t('dialog_template_selector.btn_create') }}
        </cuplayer-button>
      </div>

      <pwc-table
        v-loading="loading"
        :data="list"
        class="template-table"
        :collapse-color="false"
      >
        <pwc-table-column width="50">
          <template #default="{ rowData }">
            <plv-radio
              :value="String(rowData.id)"
              :checked="selectedId === rowData.id"
              @change="selectedId = rowData.id"
            />
          </template>
        </pwc-table-column>
        <pwc-table-column
          :title="t('dialog_template_selector.col_name')"
          min-width="200px"
        >
          <template #default="{ rowData }">
            <span class="template-name" :title="rowData.name">
              {{ rowData.name }}
            </span>
          </template>
        </pwc-table-column>
        <pwc-table-column
          :title="t('dialog_template_selector.col_ref_count')"
          width="120px"
          align="center"
        >
          <template #default="{ rowData }">
            {{ rowData.referencedCount ?? 0 }}
          </template>
        </pwc-table-column>
        <pwc-table-column
          :title="t('dialog_template_selector.col_created_at')"
          width="170px"
        >
          <template #default="{ rowData }">
            {{ formatDate(rowData.created_at) }}
          </template>
        </pwc-table-column>
        <pwc-table-column
          :title="t('dialog_template_selector.col_actions')"
          width="80px"
          fixed="right"
        >
          <template #default="{ rowData }">
            <cuplayer-button
              link-btn
              type="operate"
              @click="handleViewDetail(rowData)"
            >
              {{ t('dialog_template_selector.btn_detail') }}
            </cuplayer-button>
          </template>
        </pwc-table-column>
      </pwc-table>

      <div class="pagination-container">
        <plv-config-provider :locale="polyvPaginationLocale">
          <plv-pagination
            v-model="page"
            :page-size.sync="pageSize"
            :total-record="total"
            :layout="['prev', 'pager', 'next', 'total']"
            @currentChange="fetchList"
            @pageSizeChange="handleSizeChange"
          />
        </plv-config-provider>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button type="cancel" @click="handleClose">
          {{ t('dialog_template_selector.btn_cancel') }}
        </cuplayer-button>
        <cuplayer-button type="new" @click="handleConfirm">
          {{ t('dialog_template_selector.btn_confirm') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  Dialog as PlvDialog,
  Input as PlvInput,
  Icon as PlvIcon,
  Radio as PlvRadio,
  Pagination as PlvPagination,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import { PwcTable, PwcTableColumn } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { getFormTemplateListApi } from '@/apis/column-form-template';
import type { FormTemplate } from '@/types/column-form-template';
import { useRouter } from '@/hooks/use-router';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void;
  (e: 'confirm', template: FormTemplate): void;
}>();

const router = useRouter();
const { t, currentLang } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

const loading = ref(false);
const keyword = ref('');
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const list = ref<FormTemplate[]>([]);
const selectedId = ref<number | null>(null);

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      selectedId.value = null;
      keyword.value = '';
      page.value = 1;
      fetchList();
    }
  }
);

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
  const locale =
    currentLang.value === 'en_US'
      ? 'en-US'
      : currentLang.value === 'ko_KR'
        ? 'ko-KR'
        : currentLang.value === 'ja_JP'
          ? 'ja-JP'
          : 'zh-CN';
  return d.toLocaleString(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function handleViewDetail(row: FormTemplate) {
  router.push(`/secure/user-messages/detail/${row.id}`);
  handleClose();
}

function handleCreateNew() {
  const path = '/secure/user-messages/create';
  const fullUrl = `${window.location.origin}${window.location.pathname}#${path}`;
  window.open(fullUrl, '_blank', 'noopener');
  handleClose();
}

function handleClose() {
  emit('update:modelValue', false);
}

function handleConfirm() {
  if (!selectedId.value) {
    Toast.warning(t('dialog_template_selector.toast_select_one'));
    return;
  }
  const selected = list.value.find((item) => item.id === selectedId.value);
  if (selected) {
    emit('confirm', selected);
  }
  handleClose();
}
</script>

<style lang="scss" scoped>
.template-select-content {
  .search-bar {
    display: flex;
    gap: 8px;
    margin-bottom: 16px;
    align-items: center;

    .search-input {
      flex: 1;
      max-width: 300px;
    }

    .refresh-btn {
      padding: 0 8px;
    }
  }

  .template-name {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: inline-block;
  }

  .pagination-container {
    display: flex;
    justify-content: flex-end;
    margin-top: 16px;
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
