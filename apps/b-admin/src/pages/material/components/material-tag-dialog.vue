<template>
  <plv-dialog
    :visible="value"
    :title="t('material_page.tag_dialog_title')"
    width="720px"
    class="material-tag-dialog"
    @visibleChange="$emit('input', $event)"
    @close="handleClose"
  >
    <div v-loading="loading" class="dialog-content">
      <!-- Left Pane: Tag List -->
      <div class="pane left-pane">
        <div class="pane-header">
          <span class="title">
            {{ t('material_page.tag_list_title', { count: totalItems }) }}
          </span>
          <plv-checkbox
            :checked="isAllTagsSelected"
            class="select-all-checkbox"
            @change="handleSelectAllTags"
          />
        </div>
        <div class="search-bar">
          <plv-input
            v-model="searchKeyword"
            :placeholder="t('material_page.tag_search_placeholder')"
            suffix-icon="search"
            @input="handleSearch"
          />
        </div>
        <div class="tag-list-container">
          <div v-if="tagList.length === 0 && !tagsLoading" class="empty-state">
            <plv-icon icon="info" style="font-size: 48px; color: #E2E8F0" />
            <div class="empty-text">{{ t('material_page.tag_empty') }}</div>
            <cuplayer-button type="operate" @click="openCreateTagDialog">
              {{ t('material_page.tag_dialog_create_title') }}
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
                      :checked="isTagSelected(rowData.tagId)"
                      @change="handleTagCheckboxChange($event, rowData)"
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
              :total="totalPages"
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
              t('material_page.tag_selected_title', {
                count: innerSelectedTags.length
              })
            }}
          </span>
          <div class="clear-wrapper" @click="handleClearSelected">
            <PwcIconDelete class="clear-icon" />
          </div>
        </div>
        <div class="selected-list">
          <div
            v-for="tag in innerSelectedTags"
            :key="tag.tagId"
            class="selected-item"
          >
            <span class="tag-name" :title="tag.name">{{ tag.name }}</span>
            <span class="remove-btn" @click="removeSelectedTag(tag.tagId)">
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
            {{ t('material_page.tag_dialog_create_title') }}
          </cuplayer-button>
        </div>
        <div class="footer-right">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="handleClose"
          >
            {{ t('material_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            :loading="submitting"
            class="confirm-button"
            @click="handleConfirm"
          >
            {{ t('material_page.btn_ok') }}
          </cuplayer-button>
        </div>
      </div>
    </template>

    <!-- 新建素材标签弹窗 -->
    <plv-dialog
      :visible="createDialogVisible"
      :title="t('material_page.tag_dialog_create_title')"
      width="400px"
      @visibleChange="createDialogVisible = $event"
    >
      <div class="create-tag-form">
        <plv-form ref="createFormRef" :model="createForm" label-width="100px">
          <plv-form-item
            :label="t('material_page.tag_form_label_name')"
            required
          >
            <pwc-input
              v-model="createForm.name"
              :placeholder="t('material_page.tag_create_placeholder')"
              :maxlength="100"
              show-word-limit
            />
          </plv-form-item>
        </plv-form>
      </div>
      <template #footer>
        <div class="create-dialog-footer">
          <cuplayer-button type="cancel" @click="createDialogVisible = false">
            {{ t('material_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="new"
            :loading="createLoading"
            @click="handleCreateTag"
          >
            {{ t('material_page.btn_ok') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { ref, computed, watch } from 'vue';
import {
  Dialog as PlvDialog,
  Input as PlvInput,
  Checkbox as PlvCheckbox,
  Pagination as PlvPagination,
  Icon as PlvIcon,
  Table as PlvTable,
  TableColumn as PlvTableColumn,
  Form as PlvForm,
  FormItem as PlvFormItem,
  Toast,
  ConfigProvider as PlvConfigProvider
} from '@polyv/polyv-ui/lib-admin';
import { PwcIconDelete, PwcInput } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { getMaterialTagListApi, createMaterialTagApi } from '@/apis/material';
import type { MaterialTag } from '@/types/material';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

const props = defineProps<{
  value: boolean;
  selectedTags: MaterialTag[];
}>();

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (
    e: 'selectSuccess',
    payload: {
      toAdd: string[];
      toRemove: string[];
      selectedTags: MaterialTag[];
    }
  ): void;
}>();

// State
const loading = ref(false);
const tagsLoading = ref(false);
const submitting = ref(false);
const searchKeyword = ref('');
const tagList = ref<MaterialTag[]>([]);
const totalItems = ref(0);
const currentPage = ref(1);
const pageSize = ref(20);
const innerSelectedTags = ref<MaterialTag[]>([]);
const initialTagIds = ref<Set<string>>(new Set());

const totalPages = computed(
  () => Math.ceil(totalItems.value / pageSize.value) || 0
);

// 新建标签
const createDialogVisible = ref(false);
const createLoading = ref(false);
const createFormRef = ref();
const createForm = ref({ name: '' });

const resetState = () => {
  searchKeyword.value = '';
  currentPage.value = 1;
  innerSelectedTags.value = props.selectedTags ? [...props.selectedTags] : [];
  initialTagIds.value = new Set(
    innerSelectedTags.value.map((tag) => tag.tagId)
  );
};

const fetchTagList = async () => {
  tagsLoading.value = true;
  try {
    const res = await getMaterialTagListApi({
      page: currentPage.value,
      pageSize: pageSize.value,
      name: searchKeyword.value || undefined,
      includeMaterialCount: 'N'
    });
    tagList.value = res.contents || [];
    totalItems.value = res.totalItems || 0;
  } catch {
    Toast.error(t('material_page.toast_tag_list_fail'));
  } finally {
    tagsLoading.value = false;
  }
};

watch(
  () => props.value,
  async (val) => {
    if (!val) return;
    resetState();
    await fetchTagList();
  }
);

function handleClose() {
  emit('input', false);
}

function handleSearch() {
  currentPage.value = 1;
  fetchTagList();
}

function handlePageChange(page: number) {
  currentPage.value = page;
  fetchTagList();
}

function isTagSelected(tagId: string) {
  return innerSelectedTags.value.some((tag) => tag.tagId === tagId);
}

function removeSelectedTag(tagId: string) {
  innerSelectedTags.value = innerSelectedTags.value.filter(
    (tag) => tag.tagId !== tagId
  );
}

function handleTagCheckboxChange(payload: boolean | Event, tag: MaterialTag) {
  const checked =
    typeof payload === 'boolean'
      ? payload
      : ((payload?.target as HTMLInputElement)?.checked ?? false);
  if (checked) {
    if (!isTagSelected(tag.tagId)) {
      innerSelectedTags.value.push(tag);
    }
  } else {
    removeSelectedTag(tag.tagId);
  }
}

const isAllTagsSelected = computed(() => {
  if (!tagList.value.length) return false;
  return tagList.value.every((tag) => isTagSelected(tag.tagId));
});

function handleSelectAllTags(checked: boolean) {
  if (checked) {
    tagList.value.forEach((tag) => {
      if (!isTagSelected(tag.tagId)) {
        innerSelectedTags.value.push(tag);
      }
    });
  } else {
    const currentPageTagIds = tagList.value.map((tag) => tag.tagId);
    innerSelectedTags.value = innerSelectedTags.value.filter(
      (tag) => !currentPageTagIds.includes(tag.tagId)
    );
  }
}

function getRowKey(row: MaterialTag) {
  return row.tagId;
}

function handleClearSelected() {
  innerSelectedTags.value = [];
}

async function handleConfirm() {
  submitting.value = true;
  try {
    const currentTagIds = new Set(
      innerSelectedTags.value.map((tag) => tag.tagId)
    );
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
  } finally {
    submitting.value = false;
  }
}

function openCreateTagDialog() {
  createForm.value = { name: '' };
  createDialogVisible.value = true;
}

async function handleCreateTag() {
  const name = createForm.value.name?.trim();
  if (!name) {
    Toast.error(t('material_page.toast_tag_name_required'));
    return;
  }
  createLoading.value = true;
  try {
    await createMaterialTagApi({ name });
    Toast.success(t('material_page.toast_material_tag_create_ok'));
    createDialogVisible.value = false;
    await fetchTagList();
  } catch {
    Toast.error(t('material_page.toast_material_tag_create_fail'));
  } finally {
    createLoading.value = false;
  }
}
</script>

<style lang="scss" scoped>
.material-tag-dialog {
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

    &.right-pane .clear-wrapper {
      display: flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
    }
  }

  .pane-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #F8FAFC;
    height: 40px;
    padding-left: 16px;
    padding-right: 3px;

    .title {
      font-weight: 500;
      color: #172554;
    }
  }

  .tag-list-container,
  .selected-list {
    flex: 1;
    overflow-y: auto;
    border-radius: 4px;
  }

  .tag-table {
    :deep(.plv-table-body__td__cell) {
      padding: 0;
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
    }
  }

  .selected-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 17px;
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

  .footer-right {
    display: flex;
    gap: 12px;
  }
}

.create-tag-form {
  padding: 0 0 16px;
}

.create-dialog-footer {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}
</style>
