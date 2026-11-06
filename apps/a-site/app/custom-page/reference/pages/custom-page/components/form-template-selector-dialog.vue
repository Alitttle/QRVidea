<template>
  <plv-dialog
    :visible="visible"
    :title="t('custom_page_editor.form_selector_title')"
    width="920px"
    :close-on-click-modal="false"
    @visibleChange="onVisibleChange"
  >
    <div class="form-template-selector-dialog">
      <div class="form-template-selector-dialog__toolbar">
        <pwc-input
          v-model="keyword"
          :placeholder="t('custom_page_editor.form_selector_search')"
          class="form-template-selector-dialog__search"
          suffix-icon="search"
          @keyup.enter="handleSearch"
          @change="handleSearch"
        />
        <pwc-button type="primary" @click="goCreate">
          {{ t('custom_page_editor.form_selector_create') }}
        </pwc-button>
      </div>
      <div v-if="loading" class="form-template-selector-dialog__loading">
        {{ t('custom_page_editor.selector_loading') }}
      </div>
      <div
        v-else-if="list.length === 0"
        class="form-template-selector-dialog__empty"
      >
        <p class="form-template-selector-dialog__empty-text">
          {{ t('custom_page_editor.form_selector_empty') }}
        </p>
        <pwc-button type="primary" @click="goCreate">
          {{ t('custom_page_editor.form_selector_create') }}
        </pwc-button>
      </div>
      <div v-else class="form-template-selector-dialog__list">
        <pwc-table
          :data="list"
          :show-header="true"
          class="form-template-selector-dialog__table"
          :row-key="getRowKey"
          :highlight-current-row="true"
          @row-click="handleRowClick"
        >
          <pwc-table-column width="108">
            <template #header>
              <div class="col-checkbox">
                {{ t('custom_page_editor.selector_col_select') }}
              </div>
            </template>
            <template #default="{ rowData }">
              <div class="col-checkbox" @click.stop>
                <pwc-radio
                  :checked="selectedId === rowData.id"
                  :radio-value="rowData.id"
                  @change="handleRadioChange(rowData)"
                >
                  &nbsp;
                </pwc-radio>
              </div>
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('custom_page_editor.form_selector_col_name')"
            min-width="220"
          >
            <template #default="{ rowData }">
              <div
                class="form-template-selector-dialog__name"
                :title="rowData.name"
              >
                {{ rowData.name }}
              </div>
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('custom_page_editor.form_selector_col_fields')"
            width="88"
            align="center"
          >
            <template #default="{ rowData }">
              {{ rowData.fields?.length ?? 0 }}
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('custom_page_editor.form_selector_col_submits')"
            width="96"
            align="center"
          >
            <template #default="{ rowData }">
              {{ rowData.submitCount ?? 0 }}
            </template>
          </pwc-table-column>
        </pwc-table>
        <div class="form-template-selector-dialog__footer-pagination">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="pageContent.pageNumber"
              :page-size.sync="pageContent.pageSize"
              :total-record="pageContent.totalItems"
              :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
              :page-sizes="[10, 20, 50]"
              @currentChange="handleFormTemplateSelectorPaginationPageChange"
              @pageSizeChange="handleFormTemplateSelectorPaginationSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="form-template-selector-dialog__footer">
        <PwcButton type="ordinary" @click="close">
          {{ t('custom_page_editor.selector_cancel') }}
        </PwcButton>
        <PwcButton
          type="primary"
          :disabled="!selected || confirmLoading"
          @click="confirm"
        >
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
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcButton,
  PwcInput,
  PwcRadio,
  PwcTable,
  PwcTableColumn,
  type PageContent
} from '@polyv/vue-components';
import { useRouter } from '@/hooks/use-router';
import { i18n, useI18n } from '@/intl/i18n';
import {
  getFormTemplateListApi,
  getFormTemplateDetailApi
} from '@/apis/column-form-template';
import type { FormTemplate } from '@/types/column-form-template';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const { t } = useI18n();

const props = defineProps<{
  visible: boolean;
  /** 编辑已有组件时带入当前模板 id，用于高亮 */
  initialTemplateId?: number | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'confirm', template: FormTemplate): void;
}>();

const router = useRouter();
const keyword = ref('');
const list = ref<FormTemplate[]>([]);
const loading = ref(false);
const selected = ref<FormTemplate | null>(null);
const confirmLoading = ref(false);

const pageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});

const selectedId = computed(() => selected.value?.id ?? null);

const getRowKey = (row: FormTemplate) => row.id;

async function fetchList() {
  loading.value = true;
  try {
    const res = await getFormTemplateListApi({
      page: pageContent.value.pageNumber,
      pageSize: pageContent.value.pageSize,
      keyword: keyword.value.trim() || undefined
    });
    list.value = res.list || [];
    pageContent.value.totalItems = res.total || 0;
    pageContent.value.totalPages = Math.max(
      1,
      Math.ceil((res.total || 0) / pageContent.value.pageSize) || 1
    );
  } catch {
    list.value = [];
    pageContent.value.totalItems = 0;
    pageContent.value.totalPages = 0;
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pageContent.value.pageNumber = 1;
  fetchList();
}

function handleFormTemplateSelectorPaginationPageChange() {
  fetchList();
}

function handleFormTemplateSelectorPaginationSizeChange(size: number) {
  pageContent.value.pageSize = size;
  pageContent.value.pageNumber = 1;
  fetchList();
}

function handleRowClick(row: FormTemplate) {
  selected.value = row;
}

function handleRadioChange(row: FormTemplate) {
  selected.value = row;
}

function onVisibleChange(v: boolean) {
  emit('update:visible', v);
}

function close() {
  emit('update:visible', false);
}

function goCreate() {
  const { href } = router.resolve({
    path: '/secure/user-messages/create'
  });
  window.open(href, '_blank', 'noopener,noreferrer');
}

watch(
  () => props.visible,
  (v) => {
    if (v) {
      keyword.value = '';
      pageContent.value.pageNumber = 1;
      selected.value = null;
      fetchList().then(() => {
        if (props.initialTemplateId != null) {
          const hit = list.value.find((x) => x.id === props.initialTemplateId);
          if (hit) selected.value = hit;
        }
      });
    }
  }
);

async function confirm() {
  if (!selected.value) return;
  confirmLoading.value = true;
  try {
    const { template } = await getFormTemplateDetailApi(selected.value.id);
    emit('confirm', template);
    emit('update:visible', false);
  } catch {
    Toast.error(i18n.t('custom_page_editor.toast_load_template_detail_failed'));
  } finally {
    confirmLoading.value = false;
  }
}
</script>

<style scoped>
.form-template-selector-dialog__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.form-template-selector-dialog__search {
  flex: 1;
  min-width: 0;
}

.form-template-selector-dialog__loading,
.form-template-selector-dialog__empty {
  padding: 48px 16px;
  text-align: center;
}

.form-template-selector-dialog__empty-text {
  margin: 0 0 16px;
  font-size: 14px;
  color: #64748b;
}

.form-template-selector-dialog__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.form-template-selector-dialog__footer-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.form-template-selector-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.col-checkbox {
  display: flex;
  justify-content: center;
}
</style>
