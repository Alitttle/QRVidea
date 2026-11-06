<template>
  <plv-dialog
    :visible="visible"
    :title="t('custom_page_editor.column_selector_title')"
    width="1000px"
    :close-on-click-modal="false"
    @visibleChange="onVisibleChange"
  >
    <div class="column-selector-dialog">
      <div class="column-selector-dialog__toolbar">
        <pwc-input
          v-model="keyword"
          :placeholder="t('custom_page_editor.column_selector_search')"
          class="column-selector-dialog__search"
          suffix-icon="search"
          @keyup.enter="handleSearch"
          @change="handleSearch"
        />
        <pwc-button type="primary" @click="goCreateColumn">
          {{ t('custom_page_editor.column_selector_create') }}
        </pwc-button>
      </div>
      <div v-if="loading" class="column-selector-dialog__loading">
        {{ t('custom_page_editor.selector_loading') }}
      </div>
      <div v-else-if="list.length === 0" class="column-selector-dialog__empty">
        <p class="column-selector-dialog__empty-text">
          {{ t('custom_page_editor.column_selector_empty') }}
        </p>
        <pwc-button type="primary" @click="goCreateColumn">
          {{ t('custom_page_editor.column_selector_create') }}
        </pwc-button>
      </div>
      <div v-else class="column-selector-dialog__list">
        <pwc-table
          :data="list"
          :show-header="true"
          class="column-selector-dialog__table"
          :row-key="getRowKey"
          :row-class-name="getColumnRowClassName"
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
                  :checked="
                    String(selectedColumnId) === String(rowData.columnId)
                  "
                  :radio-value="rowData.columnId"
                  @change="handleRadioChange(rowData)"
                >
                  &nbsp;
                </pwc-radio>
              </div>
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('custom_page_editor.column_selector_col_name')"
            min-width="220"
          >
            <template #default="{ rowData }">
              <div
                class="column-selector-dialog__name"
                :title="rowData.columnName"
              >
                {{ rowData.columnName }}
              </div>
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('custom_page_editor.column_selector_col_videos')"
            width="88"
          >
            <template #default="{ rowData }">
              {{ rowData.videoCount ?? 0 }}
            </template>
          </pwc-table-column>
          <pwc-table-column
            :title="t('custom_page_editor.column_selector_col_status')"
            width="96"
          >
            <template #default="{ rowData }">
              {{
                rowData.shelfStatus === 1
                  ? t('custom_page_editor.column_selector_shelf_on')
                  : t('custom_page_editor.column_selector_shelf_off')
              }}
            </template>
          </pwc-table-column>
        </pwc-table>
        <div class="column-selector-dialog__footer-pagination">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="pageContent.pageNumber"
              :page-size.sync="pageContent.pageSize"
              :total-record="pageContent.totalItems"
              :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
              :page-sizes="[10, 20, 50]"
              @currentChange="handleColumnSelectorPaginationPageChange"
              @pageSizeChange="handleColumnSelectorPaginationSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="column-selector-dialog__footer">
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
  getVideoColumnListApi,
  getVideoColumnVideosApi,
  type VideoColumnItem,
  type VideoColumnVideoItem
} from '@/apis/video-column';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
const { t } = useI18n();

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (
    e: 'confirm',
    payload: {
      column: VideoColumnItem;
      videos: VideoColumnVideoItem[];
      total: number;
    }
  ): void;
}>();

const router = useRouter();
const keyword = ref('');
const list = ref<VideoColumnItem[]>([]);
const loading = ref(false);
const selected = ref<VideoColumnItem | null>(null);
const confirmLoading = ref(false);

const pageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});

const getRowKey = (row: VideoColumnItem) => String(row.columnId);

const selectedColumnId = computed(() => selected.value?.columnId ?? '');

function getColumnRowClassName({ rowData }: { rowData: VideoColumnItem }) {
  return String(selected.value?.columnId ?? '') === String(rowData.columnId)
    ? 'column-selector-dialog__row--selected'
    : '';
}

const onVisibleChange = (v: boolean) => {
  emit('update:visible', v);
};

const close = () => {
  emit('update:visible', false);
};

const loadList = async () => {
  loading.value = true;
  try {
    const res = await getVideoColumnListApi({
      page: pageContent.value.pageNumber,
      pageSize: pageContent.value.pageSize,
      keyword: keyword.value.trim() || undefined
    });
    list.value = res.list || [];
    pageContent.value.totalItems = res.total || 0;
    pageContent.value.totalPages = Math.max(
      1,
      Math.ceil(res.total / pageContent.value.pageSize) || 1
    );
    selected.value = null;
  } catch {
    Toast.error(i18n.t('custom_page_editor.toast_load_columns_failed'));
    list.value = [];
    pageContent.value.totalItems = 0;
    pageContent.value.totalPages = 0;
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageContent.value.pageNumber = 1;
  loadList();
};

function handleColumnSelectorPaginationPageChange() {
  loadList();
}

function handleColumnSelectorPaginationSizeChange(size: number) {
  pageContent.value.pageSize = size;
  pageContent.value.pageNumber = 1;
  loadList();
}

const handleRowClick = (row: VideoColumnItem) => {
  selected.value = row;
};

const handleRadioChange = (row: VideoColumnItem) => {
  selected.value = row;
};

const goCreateColumn = () => {
  close();
  router.push('/secure/video-column/create');
};

async function fetchFirstPageVideos(
  columnId: string
): Promise<{ videos: VideoColumnVideoItem[]; total: number }> {
  const res = await getVideoColumnVideosApi(columnId, {
    page: 1,
    pageSize: 10
  });
  return { videos: res.list || [], total: res.total ?? 0 };
}

const confirm = async () => {
  if (!selected.value) return;
  confirmLoading.value = true;
  try {
    const { videos, total } = await fetchFirstPageVideos(
      String(selected.value.columnId)
    );
    if (!videos.length) {
      Toast.error(i18n.t('custom_page_editor.toast_column_no_videos'));
      return;
    }
    emit('confirm', { column: selected.value, videos, total });
    close();
  } catch {
    Toast.error(i18n.t('custom_page_editor.toast_load_column_videos_failed'));
  } finally {
    confirmLoading.value = false;
  }
};

watch(
  () => props.visible,
  (v) => {
    if (v) {
      selected.value = null;
      keyword.value = '';
      pageContent.value.pageNumber = 1;
      pageContent.value.pageSize = 10;
      loadList();
    }
  }
);
</script>

<style lang="scss" scoped>
.column-selector-dialog {
  min-height: 360px;
  display: flex;
  flex-direction: column;
  border: 1px solid #F1F5F9;
  border-radius: 4px;
  padding: 16px;
  box-sizing: border-box;
}

.column-selector-dialog__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.column-selector-dialog__search {
  flex: 1;
  min-width: 0;
}

.column-selector-dialog__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 32px 16px;
  text-align: center;
}

.column-selector-dialog__empty-text {
  margin: 0;
  font-size: 14px;
  color: var(--plv-text-color-secondary, #475569);
}

.column-selector-dialog__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column-selector-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.column-selector-dialog__loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  font-size: 14px;
  color: #475569;
}

.column-selector-dialog__list {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  border: 1px solid #F1F5F9;

  :deep(th) {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :deep(.column-selector-dialog__row--selected) {
    background-color: #F1F5F9;
  }
}

.column-selector-dialog__table {
  flex: 1;
  min-height: 200px;
}

.col-checkbox {
  display: flex;
  justify-content: center;
}

.column-selector-dialog__footer-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
}
</style>
