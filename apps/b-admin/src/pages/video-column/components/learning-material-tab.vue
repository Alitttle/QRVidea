<template>
  <div class="learning-material-tab">
    <!-- ① 头部同一行：左 = 展示开关（D1 / D6），右 = 本 tab 唯一主操作「添加学习资料」（D6 / §3.3） -->
    <div class="learning-material-header">
      <!-- 关闭后观看页不展示专栏级资料，视频自带 PDF 仍展示 -->
      <div class="learning-material-switch-row">
        <span class="learning-material-switch-label">
          {{ t('video_column_edit_page.learning_material_enabled_label') }}
        </span>
        <plv-switch v-model="enabled" @change="handleEnabledChange" />
      </div>
      <plv-button type="operate" @click="selectorVisible = true">
        {{ t('video_column_edit_page.btn_add_learning_material') }}
      </plv-button>
    </div>

    <!-- ② 资料列表（D6）：形态对齐「内容管理」tab（勾选列 + 已选/批量删除 + 分页条）；弹窗选择 / 删除 / 排序均即时保存 -->
    <pwc-table
      v-if="list.length > 0"
      v-loading="loading || saving"
      :data="pagedList"
      :row-key="getRowKey"
      class="learning-material-table"
      :collapse-color="false"
    >
      <pwc-table-column width="55">
        <template #header>
          <div class="col-checkbox">
            <plv-checkbox :checked="isAllSelected" @change="handleSelectAll" />
          </div>
        </template>
        <template #default="{ rowData }">
          <div class="col-checkbox">
            <plv-checkbox
              :checked="isSelected(rowData.materialId)"
              @change="handleCheckboxChange(rowData.materialId, $event)"
            />
          </div>
        </template>
      </pwc-table-column>
      <pwc-table-column
        :title="t('video_column_edit_page.col_learning_material_info')"
        min-width="300px"
      >
        <template #default="{ rowData }">
          <div
            class="learning-material-info"
            :class="{ 'is-invalid': rowData.invalid }"
          >
            <div class="learning-material-icon">PDF</div>
            <div class="learning-material-meta">
              <div class="learning-material-title" :title="rowData.title">
                {{ rowData.title || rowData.originalFilename }}
              </div>
              <div class="learning-material-sub">
                <span class="learning-material-size">
                  {{ formatFileSize(rowData.fileSize) }}
                </span>
                <span
                  v-if="rowData.invalid"
                  class="learning-material-invalid-tag"
                >
                  {{
                    t('video_column_edit_page.col_learning_material_invalid')
                  }}
                </span>
              </div>
            </div>
          </div>
        </template>
      </pwc-table-column>

      <pwc-table-column
        :title="t('video_column_edit_page.col_learning_material_sort')"
        width="100px"
        align="center"
      >
        <template #default="{ rowData }">
          {{ rowData.sortOrder }}
        </template>
      </pwc-table-column>

      <pwc-table-column
        :title="t('video_column_edit_page.col_learning_material_actions')"
        width="110px"
        fixed="right"
        type="operation"
      >
        <template #default="{ rowData }">
          <cuplayer-button link-btn type="operate" @click="handleSort(rowData)">
            {{ t('video_column_edit_page.learning_material_sort_action') }}
          </cuplayer-button>
          <cuplayer-button
            link-btn
            type="operate"
            @click="handleRemove(rowData)"
          >
            {{ t('video_column_edit_page.col_learning_material_delete') }}
          </cuplayer-button>
        </template>
      </pwc-table-column>
    </pwc-table>

    <!-- 空态：结果型（引导动作由工具条主按钮承担，§3.3 / D6） -->
    <div v-else-if="!loading" class="learning-material-empty">
      <img :src="blankImg" class="learning-material-empty-img" alt="" />
      <p class="learning-material-empty-text">
        {{ t('video_column_edit_page.learning_material_empty') }}
      </p>
    </div>

    <!-- 表尾：已选数量 + 批量删除 + 分页条（同「内容管理」tab） -->
    <div v-if="list.length > 0" class="table-footer">
      <div class="batch-actions">
        <span class="selected-count">
          {{
            t('video_column_edit_page.selected_count', {
              count: selection.length
            })
          }}
        </span>
        <plv-button
          type="cancel"
          :disabled="!selection.length"
          @click="handleBatchRemove"
        >
          {{ t('video_column_edit_page.btn_delete') }}
        </plv-button>
      </div>
      <div class="pagination-container">
        <plv-config-provider :locale="polyvPaginationLocale">
          <plv-pagination
            v-model="page"
            :page-size.sync="pageSize"
            :total-record="list.length"
            :layout="['prev', 'pager', 'next', 'total', 'sizes', 'jumper']"
            :page-sizes="[10, 20, 50]"
            @currentChange="handlePageChange"
            @pageSizeChange="handlePageSizeChange"
          />
        </plv-config-provider>
      </div>
    </div>

    <!-- 素材选择弹窗（D2）：复用超级二维码同款，仅 PDF、多选、已选回显 -->
    <material-selector-dialog
      :value="selectorVisible"
      default-type="pdf"
      :allowed-types="['pdf']"
      :pdf-multiple="true"
      :preselected-pdf-items="preselectedPdfItems"
      @input="selectorVisible = $event"
      @select="handleSelectMaterials"
    />

    <!-- 删除二次确认（沿用本页既有删除确认弹层口径） -->
    <plv-dialog
      v-model="showRemoveConfirm"
      :title="
        t('video_column_edit_page.learning_material_remove_confirm_title')
      "
      width="400px"
      append-to-body
    >
      <div class="learning-material-remove-body">
        <div class="learning-material-remove-message">
          {{
            t('video_column_edit_page.learning_material_remove_confirm_desc', {
              title: removeTarget?.title || ''
            })
          }}
        </div>
      </div>
      <template #footer>
        <div class="learning-material-dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="showRemoveConfirm = false"
          >
            {{ t('video_column_edit_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="delete"
            class="confirm-button"
            @click="confirmRemove"
          >
            {{
              t('video_column_edit_page.learning_material_remove_confirm_ok')
            }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <!-- 批量删除二次确认（同「内容管理」tab 批量移除的口径） -->
    <plv-dialog
      v-model="showBatchRemoveConfirm"
      :title="
        t('video_column_edit_page.learning_material_remove_confirm_batch_title')
      "
      width="400px"
      append-to-body
    >
      <div class="learning-material-remove-body">
        <div class="learning-material-remove-message">
          {{
            t(
              'video_column_edit_page.learning_material_remove_confirm_batch_desc',
              { count: selection.length }
            )
          }}
        </div>
      </div>
      <template #footer>
        <div class="learning-material-dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="showBatchRemoveConfirm = false"
          >
            {{ t('video_column_edit_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="delete"
            class="confirm-button"
            @click="confirmBatchRemove"
          >
            {{
              t('video_column_edit_page.learning_material_remove_confirm_ok')
            }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>

    <!-- 排序弹窗（D6：与「内容」tab 一致的输入序号形态） -->
    <plv-dialog
      v-model="showSortDialog"
      :title="t('video_column_edit_page.learning_material_sort_title')"
      width="360px"
      append-to-body
      @close="resetSortDialog"
    >
      <div class="learning-material-sort-body">
        <plv-input
          v-model="sortForm.sortOrder"
          type="number"
          min="1"
          :placeholder="
            t('video_column_edit_page.learning_material_sort_placeholder')
          "
        />
      </div>
      <template #footer>
        <div class="learning-material-dialog-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="showSortDialog = false"
          >
            {{ t('video_column_edit_page.btn_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="normal"
            class="confirm-button"
            @click="confirmSort"
          >
            {{ t('video_column_edit_page.btn_confirm') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import {
  Button as PlvButton,
  Checkbox as PlvCheckbox,
  ConfigProvider as PlvConfigProvider,
  Dialog as PlvDialog,
  Input as PlvInput,
  Pagination as PlvPagination,
  Switch as PlvSwitch,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { PwcTable, PwcTableColumn } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import MaterialSelectorDialog from '@/pages/material/components/material-selector-dialog.vue';
import blankImg from '@/assets/images/blank.png';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';
import {
  getColumnLearningMaterialsApi,
  saveColumnLearningMaterialsApi,
  setColumnLearningMaterialEnabledApi,
  type ColumnLearningMaterialItem
} from '@/apis/video-column';
import type {
  MaterialItem,
  MaterialStatus,
  MaterialType
} from '@/types/material';

const props = defineProps<{
  columnId: string | number;
}>();

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

const loading = ref(false);
const saving = ref(false);
const enabled = ref(true);
const list = ref<ColumnLearningMaterialItem[]>([]);

/* 列表形态对齐「内容管理」tab：客户端分页 + 当前页勾选 + 批量删除 */
const page = ref(1);
const pageSize = ref(10);
const selection = ref<string[]>([]);

const pagedList = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return list.value.slice(start, start + pageSize.value);
});

const isSelected = (materialId: string) => selection.value.includes(materialId);

const isAllSelected = computed(() => {
  if (!pagedList.value.length) return false;
  return pagedList.value.every((item) =>
    selection.value.includes(item.materialId)
  );
});

const handleCheckboxChange = (materialId: string, checked: boolean) => {
  if (checked) {
    if (!selection.value.includes(materialId)) {
      selection.value.push(materialId);
    }
  } else {
    const index = selection.value.indexOf(materialId);
    if (index > -1) {
      selection.value.splice(index, 1);
    }
  }
};

/** 全选/取消全选只作用于当前页（与「内容管理」tab 一致） */
const handleSelectAll = (checked: boolean) => {
  if (checked) {
    pagedList.value.forEach((item) => {
      if (!selection.value.includes(item.materialId)) {
        selection.value.push(item.materialId);
      }
    });
  } else {
    const currentPageIds = pagedList.value.map((item) => item.materialId);
    selection.value = selection.value.filter(
      (id) => !currentPageIds.includes(id)
    );
  }
};

const handlePageChange = () => {
  // 翻页后行已变，清空当前页勾选，避免表尾「已选」出现不可见条目
  selection.value = [];
};

const handlePageSizeChange = (size: number) => {
  pageSize.value = size;
  page.value = 1;
  selection.value = [];
};

const selectorVisible = ref(false);
const showRemoveConfirm = ref(false);
const showBatchRemoveConfirm = ref(false);
const removeTarget = ref<ColumnLearningMaterialItem | null>(null);
const showSortDialog = ref(false);
const sortForm = ref<{ materialId: string; sortOrder: number | string }>({
  materialId: '',
  sortOrder: 1
});

const getRowKey = (row: ColumnLearningMaterialItem) => row.materialId;

/** 失效行不参与回显（素材已软删/丢失） */
const preselectedPdfItems = computed<MaterialItem[]>(() =>
  list.value
    .filter((row) => !row.invalid && !!row.fileUrl)
    .map((row) => ({
      materialId: row.materialId,
      userid: '',
      type: 'pdf' as MaterialType,
      title: row.title,
      originalFilename: row.originalFilename,
      fileSize: row.fileSize,
      fileUrl: row.fileUrl,
      status: 'success' as MaterialStatus
    }))
);

function formatFileSize(bytes: number) {
  if (!bytes) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

async function fetchLearningMaterials() {
  if (!props.columnId) {
    return;
  }
  loading.value = true;
  try {
    const res = await getColumnLearningMaterialsApi(props.columnId);
    // D10：新建专栏默认显示，enabled 缺省时兜底 true
    enabled.value = res?.enabled ?? true;
    list.value = res?.list ?? [];
    selection.value = [];
    page.value = 1;
  } catch (error) {
    Toast.error(t('video_column_edit_page.learning_material_load_failed'));
  } finally {
    loading.value = false;
  }
}

async function handleEnabledChange(value?: boolean) {
  // plv-switch 已通过 v-model 写入新值；这里只负责持久化与失败回滚
  const next = typeof value === 'boolean' ? value : enabled.value;
  enabled.value = next;
  try {
    await setColumnLearningMaterialEnabledApi(props.columnId, next);
    // 改动即保存，给一次明确回执（打开/关闭成功）
    Toast.success(
      t(
        next
          ? 'video_column_edit_page.learning_material_enabled_on_ok'
          : 'video_column_edit_page.learning_material_enabled_off_ok'
      )
    );
  } catch (error) {
    enabled.value = !next;
    Toast.error(t('video_column_edit_page.learning_material_save_failed'));
  }
}

/** 添加 / 删除 / 排序确认后统一走全量替换，即时保存（D6） */
async function persistList(nextList: ColumnLearningMaterialItem[]) {
  saving.value = true;
  try {
    const res = await saveColumnLearningMaterialsApi(
      props.columnId,
      nextList.map((item) => item.materialId)
    );
    enabled.value = res?.enabled ?? enabled.value;
    list.value = res?.list ?? nextList;
    // 删除后原勾选可能已不存在，统一清空并回退到有效页
    selection.value = [];
    const maxPage = Math.max(1, Math.ceil(list.value.length / pageSize.value));
    if (page.value > maxPage) {
      page.value = maxPage;
    }
  } catch (error) {
    Toast.error(t('video_column_edit_page.learning_material_save_failed'));
    await fetchLearningMaterials();
  } finally {
    saving.value = false;
  }
}

async function handleSelectMaterials(payload: MaterialItem | MaterialItem[]) {
  const selected = Array.isArray(payload) ? payload : [payload];
  const nextIds = list.value.map((item) => item.materialId);
  selected.forEach((material) => {
    if (material && !nextIds.includes(material.materialId)) {
      nextIds.push(material.materialId);
    }
  });

  const nextList = nextIds.map((materialId, index) => {
    const existing = list.value.find((item) => item.materialId === materialId);
    if (existing) {
      return { ...existing, sortOrder: index + 1 };
    }
    const picked = selected.find((item) => item.materialId === materialId);
    return {
      materialId,
      title: picked?.title || picked?.originalFilename || '',
      originalFilename: picked?.originalFilename || '',
      fileSize: Number(picked?.fileSize ?? 0) || 0,
      fileUrl: picked?.fileUrl || '',
      sortOrder: index + 1,
      invalid: false
    };
  });

  await persistList(nextList);
}

function handleRemove(row: ColumnLearningMaterialItem) {
  removeTarget.value = row;
  showRemoveConfirm.value = true;
}

async function confirmRemove() {
  const target = removeTarget.value;
  showRemoveConfirm.value = false;
  removeTarget.value = null;
  if (!target) {
    return;
  }
  const nextList = list.value
    .filter((item) => item.materialId !== target.materialId)
    .map((item, index) => ({ ...item, sortOrder: index + 1 }));
  await persistList(nextList);
}

function handleBatchRemove() {
  if (!selection.value.length) {
    return;
  }
  showBatchRemoveConfirm.value = true;
}

async function confirmBatchRemove() {
  showBatchRemoveConfirm.value = false;
  if (!selection.value.length) {
    return;
  }
  const removing = [...selection.value];
  const nextList = list.value
    .filter((item) => !removing.includes(item.materialId))
    .map((item, index) => ({ ...item, sortOrder: index + 1 }));
  await persistList(nextList);
}

function handleSort(row: ColumnLearningMaterialItem) {
  sortForm.value = {
    materialId: row.materialId,
    sortOrder: row.sortOrder
  };
  showSortDialog.value = true;
}

function resetSortDialog() {
  sortForm.value = { materialId: '', sortOrder: 1 };
}

async function confirmSort() {
  const target = Number(sortForm.value.sortOrder);
  if (!Number.isInteger(target) || target <= 0) {
    Toast.warning(t('video_column_edit_page.learning_material_sort_invalid'));
    return;
  }
  showSortDialog.value = false;
  const rows = [...list.value];
  const fromIndex = rows.findIndex(
    (item) => item.materialId === sortForm.value.materialId
  );
  if (fromIndex < 0) {
    resetSortDialog();
    return;
  }
  const [moved] = rows.splice(fromIndex, 1);
  rows.splice(Math.min(target, rows.length + 1) - 1, 0, moved);
  resetSortDialog();
  await persistList(
    rows.map((item, index) => ({ ...item, sortOrder: index + 1 }))
  );
}

onMounted(fetchLearningMaterials);
</script>

<style lang="scss" scoped>
.learning-material-tab {
  padding: 20px 24px 24px;
}

.learning-material-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 16px;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(11, 18, 32, 0.06);
}

.learning-material-switch-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.learning-material-switch-label {
  font-size: 14px;
  line-height: 22px;
  color: rgba(23, 37, 84, 0.8);
}

.table-footer {
  margin-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.batch-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.selected-count {
  font-size: 14px;
  color: #475569;
  line-height: 14px;
  padding: 6px 12px;
}

.pagination-container {
  display: flex;
  justify-content: flex-end;
}

.learning-material-info {
  display: flex;
  align-items: center;

  &.is-invalid {
    .learning-material-icon,
    .learning-material-title,
    .learning-material-size {
      opacity: 0.4;
    }
  }
}

.learning-material-icon {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  margin-right: 12px;
  border-radius: 4px;
  background: #DC2626;
  color: #FFFFFF;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.learning-material-meta {
  min-width: 0;
}

.learning-material-title {
  font-size: 14px;
  line-height: 22px;
  color: #172554;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.learning-material-sub {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  line-height: 18px;
  color: #64748B;
}

.learning-material-invalid-tag {
  height: 24px;
  padding: 0 6px;
  border-radius: 2px;
  font-size: 12px;
  line-height: 24px;
  color: #64748B;
  background: rgba(11, 18, 32, 0.04);
}

.learning-material-empty {
  padding: 48px 0;
  text-align: center;
}

.learning-material-empty-img {
  width: 120px;
  opacity: 0.6;
}

.learning-material-empty-text {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: rgba(11, 18, 32, 0.4);
}

.learning-material-remove-body {
  padding: 4px 0;
}

.learning-material-remove-message {
  font-size: 14px;
  line-height: 22px;
  color: rgba(23, 37, 84, 0.8);
}

.learning-material-sort-body {
  padding: 4px 0;
}

.learning-material-dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
}
</style>
