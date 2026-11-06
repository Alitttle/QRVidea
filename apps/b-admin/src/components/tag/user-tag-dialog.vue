<template>
  <plv-dialog
    v-model="visible"
    :title="dialogTitle"
    width="720px"
    class="user-tag-dialog"
    @close="handleClose"
  >
    <div v-loading="loading" class="dialog-content">
      <!-- Left Pane: Tag List -->
      <div class="pane left-pane">
        <div class="pane-header">
          <span class="title">
            {{ t('dialog_tag_selector.list_title', { count: totalItems }) }}
          </span>
          <plv-checkbox
            :checked="isAllTagsSelected"
            class="select-all-checkbox"
            @change="handleSelectAllTags"
          ></plv-checkbox>
        </div>
        <div class="search-bar">
          <plv-input
            v-model="searchKeyword"
            :placeholder="t('dialog_tag_selector.search_placeholder')"
            suffix-icon="search"
            @input="handleSearch"
          />
        </div>
        <div class="tag-list-container">
          <div v-if="tagList.length === 0 && !tagsLoading" class="empty-state">
            <div class="empty-icon">
              <!-- Placeholder for empty state icon -->
              <plv-icon icon="info" style="font-size: 48px; color: #E2E8F0" />
            </div>
            <div class="empty-text">
              {{ t('dialog_tag_selector.empty_text') }}
            </div>
            <cuplayer-button type="operate" @click="openCreateTagDialog">
              {{ t('dialog_tag_selector.btn_new_tag') }}
            </cuplayer-button>
          </div>
          <div v-else>
            <plv-table
              v-loading="tagsLoading"
              :data="tagList"
              :row-key="getRowKey"
              class="tag-table"
              :show-header="false"
              :collapse-color="false"
            >
              <plv-table-column>
                <template #default="{ rowData }">
                  <div class="tag-row">
                    <span class="tag-name" :title="rowData.name">
                      {{ rowData.name }}
                    </span>
                    <plv-checkbox
                      class="tag-checkbox"
                      :checked="isTagSelected(rowData.id)"
                      @change="(val) => handleTagCheckboxChange(val, rowData)"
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
              :total="totalTags"
              :page-size="pageSize"
              :current-page="currentPage"
              @currentChange="handlePageChange"
            />
          </plv-config-provider>
        </div>
      </div>

      <!-- Right Pane: Selected Tags -->
      <div class="pane right-pane">
        <div class="pane-header">
          <span class="title">
            {{
              t('dialog_tag_selector.selected_title', {
                count: innerSelectedTags.length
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
              {{ t('dialog_tag_selector.btn_clear') }}
            </cuplayer-button>
          </div>
        </div>
        <div class="selected-list">
          <div
            v-for="tag in innerSelectedTags"
            :key="tag.id"
            class="selected-item"
          >
            <span class="tag-name" :title="tag.name">{{ tag.name }}</span>
            <span class="remove-btn" @click="removeSelectedTag(tag.id)">
              <plv-icon icon="close" />
            </span>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <div class="footer-left">
          <cuplayer-button
            type="cancel"
            class="create-tag-button"
            @click="openCreateTagDialog"
          >
            {{ t('dialog_tag_selector.btn_new_tag') }}
          </cuplayer-button>
        </div>
        <div class="footer-right">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="handleClose"
          >
            {{ t('dialog_tag_selector.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :loading="submitting"
            class="confirm-button"
            @click="handleConfirm"
          >
            {{ t('dialog_tag_selector.btn_confirm') }}
          </cuplayer-button>
        </div>
      </div>
    </template>

    <!-- Create Tag Dialog -->
    <CreateTagDialog
      v-model="createDialogVisible"
      @success="handleCreateTagSuccess"
    />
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
import CreateTagDialog from '@/components/tag/CreateTagDialog.vue';
import { getTagsApi } from '@/apis/tag';
import type { Tag } from '@/types/tag';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

const props = withDefaults(
  defineProps<{
    value?: boolean;
    selectedTags?: Tag[];
    isBatchMode?: boolean;
    batchViewers?: any[];
  }>(),
  {
    value: false,
    selectedTags: () => [],
    isBatchMode: false,
    batchViewers: () => []
  }
);

const emit = defineEmits(['input', 'selectSuccess']);

const visible = computed({
  get: () => props.value,
  set: (val) => emit('input', val)
});

// State
const loading = ref(false);
const tagsLoading = ref(false);
const submitting = ref(false);
const searchKeyword = ref('');
const tagList = ref<Tag[]>([]);
const totalTags = ref(0);
const totalItems = ref(0);
const currentPage = ref(1);
const pageSize = ref(10); // Check mockup for page size, 20 in screenshot
const innerSelectedTags = ref<Tag[]>([]);
const initialTagIds = ref<Set<string>>(new Set());

// Create Tag State
const createDialogVisible = ref(false);

// 对话框标题
const dialogTitle = computed(() => {
  if (
    props.isBatchMode &&
    props.batchViewers &&
    props.batchViewers.length > 0
  ) {
    return t('dialog_tag_selector.title_batch', {
      count: props.batchViewers.length
    });
  }
  return t('dialog_tag_selector.title_select');
});

const resetState = () => {
  searchKeyword.value = '';
  currentPage.value = 1;
  innerSelectedTags.value = props.selectedTags ? [...props.selectedTags] : [];
  initialTagIds.value = new Set(innerSelectedTags.value.map((t) => t.id));
};

// API Calls
const fetchTagList = async () => {
  tagsLoading.value = true;
  try {
    // Assuming page size 20 based on screenshot (1-20)
    pageSize.value = 20;
    const res = await getTagsApi({
      page: currentPage.value,
      pageSize: pageSize.value,
      name: searchKeyword.value
    });
    tagList.value = res.contents || [];
    // plv-pagination 的 total 接收“总页数”，而接口 totalItems 是总条数。
    totalTags.value = Math.ceil((res.totalItems || 0) / pageSize.value);
    totalItems.value = res.totalItems || 0;
  } catch (error) {
    Toast.error(t('dialog_tag_selector.toast_load_fail'));
  } finally {
    tagsLoading.value = false;
  }
};

// Watch for dialog open
watch(
  () => props.value,
  async (val) => {
    if (!val) return;
    resetState();
    await fetchTagList();
  }
);

// Handlers
const handleClose = () => {
  visible.value = false;
};

const handleSearch = () => {
  currentPage.value = 1;
  fetchTagList();
};

const handlePageChange = (page: number) => {
  currentPage.value = page;
  fetchTagList();
};

const isTagSelected = (tagId: string) => {
  return innerSelectedTags.value.some((t) => t.id === tagId);
};

const removeSelectedTag = (tagId: string) => {
  innerSelectedTags.value = innerSelectedTags.value.filter(
    (t) => t.id !== tagId
  );
};

const handleTagSelect = (checked: boolean, tag: Tag) => {
  if (checked) {
    if (!isTagSelected(tag.id)) {
      innerSelectedTags.value.push(tag);
    }
  } else {
    removeSelectedTag(tag.id);
  }
};

const handleTagCheckboxChange = (val: boolean, tag: Tag) => {
  handleTagSelect(val, tag);
};

// 检查是否全部选中
const isAllTagsSelected = computed(() => {
  if (!tagList.value.length) return false;
  return tagList.value.every((tag) => isTagSelected(tag.id));
});

// 全选/取消全选
const handleSelectAllTags = (checked: boolean) => {
  if (checked) {
    // 添加当前页所有标签
    tagList.value.forEach((tag) => {
      if (!isTagSelected(tag.id)) {
        innerSelectedTags.value.push(tag);
      }
    });
  } else {
    // 移除当前页所有标签
    const currentPageTagIds = tagList.value.map((tag) => tag.id);
    innerSelectedTags.value = innerSelectedTags.value.filter(
      (tag) => !currentPageTagIds.includes(tag.id)
    );
  }
};

const getRowKey = (row: Tag) => row.id;

const handleClearSelected = () => {
  innerSelectedTags.value = [];
};

const handleConfirm = async () => {
  submitting.value = true;
  try {
    const currentTagIds = new Set(innerSelectedTags.value.map((t) => t.id));
    const toAdd = Array.from(currentTagIds).filter(
      (id) => !initialTagIds.value.has(id)
    );
    const toRemove = Array.from(initialTagIds.value).filter(
      (id) => !currentTagIds.has(id)
    );

    emit('selectSuccess', {
      toAdd,
      toRemove,
      selectedTags: innerSelectedTags.value
    });
    handleClose();
  } catch (error) {
    Toast.error(t('dialog_tag_selector.toast_update_fail'));
  } finally {
    submitting.value = false;
  }
};

// Create Tag Logic
const openCreateTagDialog = () => {
  createDialogVisible.value = true;
};

const handleCreateTagSuccess = () => {
  fetchTagList(); // Refresh list after creating tag
};
</script>

<style lang="scss" scoped>
.user-tag-dialog {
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

  .tag-list-container,
  .selected-list {
    flex: 1;
    overflow-y: auto;
    border-radius: 4px;
    scrollbar-gutter: stable;
  }

  .tag-table {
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

    .tag-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px 0 16px;
      height: 40px;

      .tag-name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-right: 8px;
      }

      .tag-checkbox {
        flex-shrink: 0;
      }
    }
  }

  .selected-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 17px;
    color: #475569;
    border-radius: 4px;
    height: 40px;

    .tag-name {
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

  .create-tag-button {
    width: 88px;
    height: 32px;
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
