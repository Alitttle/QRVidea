<template>
  <div class="user-tags-page">
    <secure-page-panel>
      <page-section-header :title="t('user_tags_page.title')" />

      <div class="page-content">
        <div class="toolbar">
          <div class="search-input">
            <plv-input
              v-model="searchKeyword"
              :placeholder="t('user_tags_page.search_placeholder')"
              suffix-icon="search"
              clearable
              @keyup.enter.native="handleSearch"
              @suffix-click="handleSearch"
              @clear="handleSearch"
              @input="debouncedSearch"
            />
          </div>
          <cuplayer-button
            type="normal"
            class="create-tag-button"
            @click="openCreateDialog"
          >
            {{ t('user_tags_page.new_tag') }}
          </cuplayer-button>
        </div>

        <div class="table-container">
          <plv-table
            v-loading="loading"
            :data="tagList"
            :show-header="true"
            style="width: 100%"
            :max-height="500"
            :collapse-color="false"
          >
            <plv-table-column
              prop="name"
              :title="t('user_tags_page.col_name')"
              min-width="200"
            >
              <template #default="{ rowData }">
                <span class="tag-name-text">{{ rowData.name }}</span>
              </template>
            </plv-table-column>

            <plv-table-column
              prop="totalItems"
              :title="t('user_tags_page.col_viewer_count')"
              width="150"
            >
              <template #default="{ rowData }">
                {{ rowData.viewerCount || 0 }}
              </template>
            </plv-table-column>

            <plv-table-column
              :title="t('user_tags_page.col_actions')"
              width="150"
              fixed="right"
              align="right"
            >
              <template #default="{ rowData }">
                <cuplayer-button
                  link-btn
                  type="operate"
                  class="rename-button"
                  @click="openRenameDialog(rowData)"
                >
                  {{ t('user_tags_page.rename') }}
                </cuplayer-button>
                <cuplayer-button
                  link-btn
                  type="normal"
                  class="delete-button"
                  @click="handleDelete(rowData)"
                >
                  {{ t('user_tags_page.delete') }}
                </cuplayer-button>
              </template>
            </plv-table-column>
          </plv-table>
        </div>

        <div class="pagination-container">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              background
              :layout="['total', 'prev', 'pager', 'next', 'sizes', 'jumper']"
              :total="total"
              :current-page="currentPage"
              :page-size="pageSize"
              :page-sizes="[10, 20, 50, 100]"
              @currentChange="handlePageChange"
              @pageSizeChange="handleSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>
    </secure-page-panel>

    <!-- Rename Dialog -->
    <plv-dialog
      v-model="dialogVisible"
      :title="t('user_tags_page.dialog_rename_title')"
      width="400px"
      :close-on-click-modal="false"
      @close="handleDialogClose"
    >
      <div class="rename-tag-form">
        <plv-input
          v-model="form.name"
          :placeholder="t('user_tags_page.placeholder_name')"
          :maxlength="20"
          show-word-limit
        />
      </div>
      <template #footer>
        <div class="dialog-footer-buttons">
          <cuplayer-button
            type="cancel"
            class="tag-button"
            @click="dialogVisible = false"
          >
            {{ t('user_tags_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :loading="submitting"
            class="tag-button"
            @click="handleSubmit"
          >
            {{ t('user_tags_page.btn_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <!-- Create Tag Dialog -->
    <CreateTagDialog
      v-model="createDialogVisible"
      @success="handleCreateTagSuccess"
    />
  </div>
</template>

<script lang="ts" setup>
import { ref, onMounted } from 'vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import {
  Input as PlvInput,
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Pagination as PlvPagination,
  Dialog as PlvDialog,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import { plvConfirm } from '@/tools/components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CreateTagDialog from '@/components/tag/CreateTagDialog.vue';
import { getTagsApi, updateTagApi, deleteTagApi } from '@/apis/tag';
import type { Tag } from '@/types/tag';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

// State
const loading = ref(false);
const searchKeyword = ref('');
const tagList = ref<Tag[]>([]);
const total = ref(0);
const currentPage = ref(1);
const pageSize = ref(20);
let searchTimer: ReturnType<typeof setTimeout> | null = null;

// Dialog State
const dialogVisible = ref(false);
const dialogType = ref<'create' | 'edit'>('create');
const createDialogVisible = ref(false);
const submitting = ref(false);
const form = ref({
  id: '',
  name: ''
});

// Fetch Data
const fetchData = async () => {
  loading.value = true;
  try {
    const res = await getTagsApi({
      page: currentPage.value,
      pageSize: pageSize.value,
      name: searchKeyword.value,
      includeViewerCount: 'Y'
    });
    tagList.value = res.contents || [];
    // plv-pagination 的 total 接收“总页数”，而接口 totalItems 是总条数。
    total.value = Math.ceil((res.totalItems || 0) / pageSize.value);
  } catch (error) {
    tagList.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
};

// Handlers
const handleSearch = () => {
  currentPage.value = 1;
  fetchData();
};

// 防抖搜索
const debouncedSearch = () => {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    handleSearch();
  }, 500); // 500ms 防抖
};

const handlePageChange = (page: number) => {
  currentPage.value = page;
  fetchData();
};

const handleSizeChange = (size: number) => {
  pageSize.value = size;
  currentPage.value = 1;
  fetchData();
};

// Dialog Handlers
const openCreateDialog = () => {
  createDialogVisible.value = true;
};

const openRenameDialog = (row: Tag) => {
  dialogType.value = 'edit';
  form.value = { id: row.id, name: row.name };
  dialogVisible.value = true;
};

const handleDialogClose = () => {
  // formRef.value?.resetFields();
};

const handleCreateTagSuccess = () => {
  fetchData(); // 刷新列表
};

const handleSubmit = async () => {
  if (!form.value.name.trim()) {
    Toast.warning(t('user_tags_page.toast_name_required'));
    return;
  }

  if (form.value.name.length > 20) {
    Toast.warning(t('user_tags_page.toast_name_max'));
    return;
  }

  submitting.value = true;
  try {
    // 现在只处理重命名逻辑，创建标签由 CreateTagDialog 组件处理
    await updateTagApi(form.value.id, {
      name: form.value.name
    });
    Toast.success(t('user_tags_page.toast_rename_ok'));
    dialogVisible.value = false;
    fetchData();
  } catch (error) {
    console.error(error);
  } finally {
    submitting.value = false;
  }
};

const handleDelete = async (row: Tag) => {
  // 标签列表接口返回 viewerCount；不要用关系数组长度或旧字段 taggedCount。
  const count = Number(row.viewerCount || 0);

  let message = t('user_tags_page.confirm_delete_simple');
  if (count > 0) {
    message = t('user_tags_page.confirm_delete_with_users', { count });
  }

  try {
    await plvConfirm({
      message
    });
    await deleteTagApi(row.id);
    Toast.success(t('user_tags_page.toast_delete_ok'));
    if (tagList.value.length === 1 && currentPage.value > 1) {
      currentPage.value--;
    }
    fetchData();
  } catch (error) {
    // User cancelled or error occurred
    if (error) {
      console.error(error);
    }
  }
};

onMounted(() => {
  fetchData();
});
</script>

<style lang="scss" scoped>
.user-tags-page {
  min-height: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.user-tags-page :deep(.secure-page-panel) {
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
  .create-tag-button {
    width: 88px;
  }
  .toolbar {
    display: flex;
    justify-content: space-between;
    margin-bottom: 24px;

    .search-input {
      width: 320px;
    }
  }

  .table-container {
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin-bottom: 24px;

    .tag-name-text {
      color: #172554;
    }

    .delete-btn {
      color: #DC2626;
      &:hover {
        color: #14B8A6;
      }
    }
  }

  .pagination-container {
    display: flex;
    justify-content: flex-end;
  }

  .delete-button {
    margin-left: 16px;
  }
}

.rename-tag-form {
  padding: 20px 0;
}

.dialog-footer-buttons {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}

.tag-button {
  width: 60px;
  height: 32px;
  margin-left: 16px;

  &:first-child {
    margin-left: 0;
  }
}
</style>
