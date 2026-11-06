<template>
  <plv-dialog
    v-model="visible"
    :title="t('material_page.selector_dialog_title')"
    width="1000px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div class="material-selector">
      <!-- 素材类型 Tab -->
      <div v-if="displayTabs.length > 1" class="material-tabs">
        <div
          v-for="tab in displayTabs"
          :key="tab.value"
          class="tab-item"
          :class="{ active: activeTab === tab.value }"
          @click="handleTabChange(tab.value)"
        >
          {{ tab.label }}
        </div>
      </div>

      <div class="material-main">
        <!-- 左侧分组栏 -->
        <div class="group-sidebar">
          <div class="group-list">
            <div
              class="group-item"
              :class="{ active: selectedGroupId === null }"
              @click="handleGroupSelect(null)"
            >
              <span class="group-name">
                {{
                  t('material_page.all_with_type', {
                    type: getTabLabel(activeTab)
                  })
                }}
              </span>
              <span class="group-count">{{ totalMaterialCount }}</span>
            </div>
            <div
              v-for="group in groupList"
              :key="group.id"
              class="group-item"
              :class="{ active: selectedGroupId === group.id }"
              @click="handleGroupItemClick(group)"
            >
              <span
                v-if="group.childGroupCount && group.childGroupCount > 0"
                class="group-expand-icon"
                @click.stop="handleToggleGroupExpand(group)"
              >
                <pwc-icon-caret-down v-if="group.isExpanded" />
                <pwc-icon-caret-right v-else />
              </span>
              <span
                class="group-name"
                :title="group.name"
                :style="{ paddingLeft: `${group.level * 16}px` }"
              >
                {{ group.name }}
              </span>
              <span class="group-count">{{ group.materialCount ?? 0 }}</span>
            </div>
          </div>
        </div>

        <!-- 右侧内容区 -->
        <div class="material-content">
          <!-- 筛选栏 -->
          <div class="filter-bar">
            <div class="left-filters">
              <pwc-input
                v-model="searchKeyword"
                :placeholder="t('material_page.search_placeholder')"
                class="search-input"
                suffix-icon="search"
                @keyup.enter="handleSearch"
                @change="handleSearch"
              />
            </div>
            <div class="right-actions">
              <cuplayer-button
                type="new"
                @click="
                  activeTab === 'video'
                    ? handleUploadVideo()
                    : handleUploadClick()
                "
              >
                {{
                  t('material_page.upload_with_type', {
                    type: getTabLabel(activeTab)
                  })
                }}
              </cuplayer-button>
            </div>
          </div>

          <!-- #23526：PDF 素材替换后链接与二维码不变（选择素材时提醒） -->
          <p v-if="activeTab === 'pdf'" class="pdf-replace-hint">
            {{ t('material_page.selector_pdf_replace_hint') }}
          </p>

          <!-- 素材列表 -->
          <div
            v-if="materialList.length === 0 && !listLoading"
            class="empty-state"
          >
            <div class="empty-main">
              <img :src="blankImg" class="empty-img" />
              <p class="empty-text">
                {{
                  t('material_page.empty_with_type', {
                    type: getTabLabel(activeTab)
                  })
                }}
              </p>
              <cuplayer-button
                type="new"
                @click="
                  activeTab === 'video'
                    ? handleUploadVideo()
                    : handleUploadClick()
                "
              >
                {{
                  t('material_page.upload_with_type', {
                    type: getTabLabel(activeTab)
                  })
                }}
              </cuplayer-button>
            </div>
          </div>

          <div v-else class="material-list">
            <pwc-table
              :data="materialList"
              :show-header="true"
              class="material-table"
              :row-key="getRowKey"
              :row-class-name="getMaterialRowClassName"
              :highlight-current-row="activeTab !== 'pdf'"
              @row-click="handleRowClick"
            >
              <!-- 文档支持按场景多选或单选，其他类型单选 -->
              <pwc-table-column width="108">
                <template #header>
                  <div class="col-checkbox">
                    {{ t('material_page.selector_col_select') }}
                  </div>
                </template>
                <template #default="{ rowData }">
                  <div class="col-checkbox" @click.stop>
                    <template v-if="isPdfMultiple">
                      <pwc-checkbox
                        :checked="isPdfRowSelected(rowData)"
                        @change="handlePdfCheckboxChange(rowData, $event)"
                      />
                    </template>
                    <pwc-radio
                      v-else
                      :checked="selectedMaterialId === rowData.materialId"
                      :radio-value="rowData.materialId"
                      @change="handleRadioChange(rowData)"
                    >
                      &nbsp;
                    </pwc-radio>
                  </div>
                </template>
              </pwc-table-column>

              <pwc-table-column
                :title="t('material_page.col_material_info')"
                min-width="300px"
              >
                <template #default="{ rowData }">
                  <div class="material-info">
                    <div class="preview">
                      <img
                        v-if="rowData.type === 'image'"
                        :src="rowData.fileUrl"
                        alt=""
                        class="preview-img"
                      />
                      <div
                        v-else-if="rowData.type === 'video'"
                        class="preview-video"
                      >
                        <img
                          v-if="rowData.firstImage"
                          :src="getCoverUrl(rowData.firstImage || '')"
                          alt=""
                          class="preview-img"
                        />
                        <div v-else class="preview-placeholder video">
                          <plv-icon class="plv-admin-icon-video" />
                        </div>
                      </div>
                      <div
                        v-else-if="rowData.type === 'audio'"
                        class="preview-placeholder audio"
                      >
                        <plv-icon class="plv-admin-icon-audio" />
                      </div>
                      <div
                        v-else-if="rowData.type === 'pdf'"
                        class="preview-placeholder pdf"
                      >
                        <plv-icon class="plv-admin-icon-pdf" />
                      </div>
                    </div>
                    <div class="meta">
                      <div
                        class="title"
                        :title="rowData.title || rowData.originalFilename"
                      >
                        {{ rowData.title || rowData.originalFilename }}
                      </div>
                      <div class="sub-info">
                        <span class="file-size">
                          {{ formatFileSize(rowData.fileSize) }}
                        </span>
                        <span v-if="rowData.groupName" class="group-tag">
                          {{ rowData.groupName }}
                        </span>
                      </div>
                    </div>
                  </div>
                </template>
              </pwc-table-column>

              <pwc-table-column
                :title="t('material_page.col_created_at')"
                min-width="160px"
              >
                <template #default="{ rowData }">
                  <span>{{ formatDate(rowData.ptime) }}</span>
                </template>
              </pwc-table-column>
            </pwc-table>
          </div>

          <!-- 底部栏 -->
          <div class="footer">
            <div class="footer-left"></div>
            <div class="footer-right">
              <plv-config-provider :locale="polyvPaginationLocale">
                <plv-pagination
                  v-model="pageContent.pageNumber"
                  :page-size.sync="pageContent.pageSize"
                  :total-record="pageContent.totalItems"
                  :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
                  :page-sizes="[10, 20, 50]"
                  @currentChange="handleSelectorPaginationPageChange"
                  @pageSizeChange="handleSelectorPaginationSizeChange"
                />
              </plv-config-provider>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <pwc-button @click="handleClose">
          {{ t('material_page.btn_cancel') }}
        </pwc-button>
        <pwc-button
          type="primary"
          :disabled="confirmDisabled"
          @click="handleConfirm"
        >
          {{ t('material_page.btn_ok') }}
        </pwc-button>
      </div>
    </template>

    <!-- 上传弹窗 -->
    <material-upload-dialog
      :value="uploadDialogVisible"
      :material-type="activeTab"
      :group-id="selectedGroupId ?? undefined"
      :group-name="groupList.find((g) => g.id === selectedGroupId)?.name"
      :group-list="groupList"
      @input="uploadDialogVisible = $event"
      @success="handleUploadSuccess"
    />
  </plv-dialog>
</template>

<script lang="ts" setup>
import {
  Icon as PlvIcon,
  Toast,
  Dialog as PlvDialog,
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcTable,
  PwcTableColumn,
  PwcInput,
  type PageContent,
  PwcButton,
  PwcIconCaretDown,
  PwcIconCaretRight,
  PwcRadio,
  PwcCheckbox
} from '@polyv/vue-components';
import { ref, onMounted, computed, watch, nextTick, type PropType } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import MaterialUploadDialog from '@/pages/material/components/material-upload-dialog.vue';
import { getMaterialListApi, getMaterialGroupListApi } from '@/apis/material';
import { getCoverUrl, resolveMaterialFileUrl } from '@/tools/common';
import type {
  MaterialItem,
  MaterialGroup,
  MaterialType
} from '@/types/material';
import blankImg from '@/assets/images/blank.png';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t, currentLang } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();
import { useRouter } from '@/hooks/use-router';

interface MaterialGroupWithLevel extends MaterialGroup {
  level: number;
  isExpanded?: boolean;
}

const router = useRouter();

const props = defineProps({
  value: {
    type: Boolean,
    required: true
  },
  defaultType: {
    type: String as PropType<MaterialType>,
    default: 'video' as unknown as MaterialType
  },
  /** 允许显示的素材类型，如果不传则显示所有类型 */
  allowedTypes: {
    type: Array as PropType<MaterialType[]>,
    default: undefined
  },
  /** 文档是否多选，默认多选以兼容现有使用场景 */
  pdfMultiple: {
    type: Boolean,
    default: true
  },
  /**
   * 文档多选场景的已选项回显（打开弹窗时预选）。
   * 仅用于 pdfMultiple 场景，不传时行为与既有使用方完全一致。
   */
  preselectedPdfItems: {
    type: Array as PropType<MaterialItem[]>,
    default: undefined
  }
});

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  /** 文档类型为多选时为数组，其余类型为单条 */
  (e: 'select', material: MaterialItem | MaterialItem[]): void;
}>();

const visible = computed({
  get() {
    return props.value;
  },
  set(val) {
    emit('input', val);
  }
});

// Tab 配置
const materialTabs = computed(() => [
  { label: t('material_page.type_video'), value: 'video' as MaterialType },
  { label: t('material_page.type_image'), value: 'image' as MaterialType },
  { label: t('material_page.type_document'), value: 'pdf' as MaterialType },
  { label: t('material_page.type_audio'), value: 'audio' as MaterialType }
]);

// 根据 allowedTypes 过滤显示的 tab
const displayTabs = computed(() => {
  if (props.allowedTypes && props.allowedTypes.length > 0) {
    return materialTabs.value.filter((tab) =>
      props.allowedTypes!.includes(tab.value)
    );
  }
  return materialTabs.value;
});

const activeTab = ref<MaterialType>('video');
const searchKeyword = ref('');
const selectedGroupId = ref<number | null>(null);
const materialList = ref<MaterialItem[]>([]);
const groupList = ref<MaterialGroupWithLevel[]>([]);
const listLoading = ref(false);
const totalMaterialCount = ref(0);

// 分页
const pageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});

// 选择状态
const selectedMaterial = ref<MaterialItem | null>(null);
const selectedMaterialId = computed(() => selectedMaterial.value?.materialId);
/** 文档（PDF）多选 */
const selectedPdfMaterials = ref<MaterialItem[]>([]);
const isPdfMultiple = computed(
  () => activeTab.value === 'pdf' && props.pdfMultiple
);

const confirmDisabled = computed(() => {
  if (activeTab.value === 'pdf') {
    if (props.pdfMultiple) {
      return selectedPdfMaterials.value.length === 0;
    }
    return !selectedMaterial.value;
  }
  return !selectedMaterial.value;
});

// 弹窗状态
const uploadDialogVisible = ref(false);

function getTabLabel(type: MaterialType) {
  const tab = materialTabs.value.find((item) => item.value === type);
  return tab?.label || '';
}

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

function formatDate(dateString?: string) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString(currentLang.value.replace('_', '-'), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getRowKey(rowData: MaterialItem) {
  return rowData.materialId;
}

function getMaterialRowClassName({ rowData }: { rowData: MaterialItem }) {
  if (activeTab.value === 'pdf') {
    if (props.pdfMultiple) {
      return isPdfRowSelected(rowData) ? 'material-table__row--selected' : '';
    }
    return selectedMaterialId.value === rowData.materialId
      ? 'material-table__row--selected'
      : '';
  }
  return selectedMaterialId.value === rowData.materialId
    ? 'material-table__row--selected'
    : '';
}

function isPdfRowSelected(row: MaterialItem) {
  return selectedPdfMaterials.value.some(
    (m) => m.materialId === row.materialId
  );
}

function handlePdfCheckboxChange(row: MaterialItem, checked: boolean) {
  if (!props.pdfMultiple) {
    selectedPdfMaterials.value = checked ? [row] : [];
    return;
  }
  if (checked) {
    if (!isPdfRowSelected(row)) {
      selectedPdfMaterials.value = selectedPdfMaterials.value.concat([row]);
    }
  } else {
    selectedPdfMaterials.value = selectedPdfMaterials.value.filter(
      (m) => m.materialId !== row.materialId
    );
  }
}

function togglePdfMaterialRow(row: MaterialItem) {
  if (!props.pdfMultiple) {
    selectedPdfMaterials.value = isPdfRowSelected(row) ? [] : [row];
    return;
  }
  if (isPdfRowSelected(row)) {
    selectedPdfMaterials.value = selectedPdfMaterials.value.filter(
      (m) => m.materialId !== row.materialId
    );
  } else {
    selectedPdfMaterials.value = selectedPdfMaterials.value.concat([row]);
  }
}

// 获取素材列表
async function fetchMaterialList() {
  try {
    listLoading.value = true;
    const res = await getMaterialListApi({
      type: activeTab.value,
      groupId: selectedGroupId.value ?? undefined,
      keyword: searchKeyword.value || undefined,
      page: pageContent.value.pageNumber,
      pageSize: pageContent.value.pageSize,
      status: 'success'
    });
    materialList.value = (res.list || []).map((item) => ({
      ...item,
      fileUrl: resolveMaterialFileUrl(item.fileUrl),
      fileSize: Number.isFinite(Number(item.fileSize))
        ? Number(item.fileSize)
        : item.fileSize
    }));
    pageContent.value.totalItems = res.total || 0;
    pageContent.value.totalPages = Math.ceil(
      res.total / pageContent.value.pageSize
    );

    // 清空选择
    selectedMaterial.value = null;

    if (!selectedGroupId.value) {
      totalMaterialCount.value = res.total || 0;
    }
  } finally {
    listLoading.value = false;
  }
}

// 获取分组列表
async function fetchGroupList() {
  try {
    const res = await getMaterialGroupListApi({
      type: activeTab.value,
      status: 'success'
    });
    groupList.value = (res || []).map((g) => ({
      ...g,
      id: Number(g.id),
      level: 0,
      isExpanded: false
    }));
  } catch (error) {
    console.error('获取分组列表失败:', error);
  }
}

async function handleToggleGroupExpand(group: MaterialGroupWithLevel) {
  if (!group.childGroupCount || group.childGroupCount <= 0) {
    return;
  }

  const index = groupList.value.findIndex((g) => g.id === group.id);
  if (index === -1) return;

  if (group.isExpanded) {
    const parentLevel = group.level;
    let removeCount = 0;
    for (let i = index + 1; i < groupList.value.length; i++) {
      const item = groupList.value[i];
      if (item.level <= parentLevel) break;
      removeCount++;
    }
    if (removeCount > 0) {
      groupList.value.splice(index + 1, removeCount);
    }
    group.isExpanded = false;
    return;
  }

  try {
    const res = await getMaterialGroupListApi({
      type: activeTab.value,
      parentId: group.id,
      status: 'success'
    });
    const children: MaterialGroupWithLevel[] = (res || []).map((child) => ({
      ...child,
      id: Number(child.id),
      level: group.level + 1,
      isExpanded: false
    }));
    if (children.length) {
      groupList.value.splice(index + 1, 0, ...children);
    }
    group.isExpanded = true;
  } catch (error) {
    console.error('获取子分组失败:', error);
  }
}

function handleTabChange(tab: MaterialType) {
  activeTab.value = tab;
  selectedGroupId.value = null;
  searchKeyword.value = '';
  pageContent.value.pageNumber = 1;
  fetchMaterialList();
  fetchGroupList();
}

async function handleGroupSelect(groupId: number | null) {
  selectedGroupId.value = groupId;
  pageContent.value.pageNumber = 1;
  await fetchMaterialList();
}

async function handleGroupItemClick(group: MaterialGroupWithLevel) {
  await handleGroupSelect(group.id);
  if (group.childGroupCount && group.childGroupCount > 0) {
    await handleToggleGroupExpand(group);
  }
}

function handleSearch() {
  pageContent.value.pageNumber = 1;
  fetchMaterialList();
}

function handleSelectorPaginationPageChange() {
  fetchMaterialList();
}

function handleSelectorPaginationSizeChange(size: number) {
  pageContent.value.pageSize = size;
  pageContent.value.pageNumber = 1;
  fetchMaterialList();
}

function handleRowClick(row: MaterialItem) {
  if (activeTab.value === 'pdf') {
    if (props.pdfMultiple) {
      togglePdfMaterialRow(row);
    } else {
      selectedMaterial.value = row;
    }
  } else {
    selectedMaterial.value = row;
  }
}

function handleRadioChange(row: MaterialItem) {
  selectedMaterial.value = row;
}

function handleUploadClick() {
  uploadDialogVisible.value = true;
}

function handleUploadVideo() {
  const { href } = router.resolve('/secure/upload');
  window.open(href, '_blank', 'noopener,noreferrer');
}

function handleUploadSuccess() {
  fetchMaterialList();
  fetchGroupList();
}

/** 文档多选回显：打开弹窗 / 切到文档 tab 时预选已配资料 */
function seedPreselectedPdfItems() {
  const items = props.preselectedPdfItems ?? [];
  if (!items.length) {
    return;
  }
  selectedPdfMaterials.value = [...items];
}

function handleClose() {
  visible.value = false;
}

function handleConfirm() {
  if (activeTab.value === 'pdf') {
    if (props.pdfMultiple && selectedPdfMaterials.value.length === 0) {
      Toast.warning(t('material_page.selector_confirm_pick_doc'));
      return;
    }
    if (props.pdfMultiple) {
      emit('select', [...selectedPdfMaterials.value]);
    } else if (selectedMaterial.value) {
      emit('select', selectedMaterial.value);
    } else {
      Toast.warning(t('material_page.selector_confirm_pick_doc'));
      return;
    }
    handleClose();
    return;
  }
  if (selectedMaterial.value) {
    emit('select', selectedMaterial.value);
    handleClose();
  } else {
    Toast.warning(t('material_page.selector_confirm_pick_one'));
  }
}

watch(
  () => props.defaultType,
  (val) => {
    if (val) {
      // 如果 defaultType 不在 allowedTypes 中，则使用 allowedTypes 的第一个
      if (props.allowedTypes && props.allowedTypes.length > 0) {
        if (props.allowedTypes.includes(val)) {
          activeTab.value = val;
        } else {
          activeTab.value = props.allowedTypes[0];
        }
      } else {
        activeTab.value = val;
      }
    }
  },
  { immediate: true }
);

watch(
  () => props.value,
  async (val) => {
    if (val) {
      if (props.defaultType) {
        // 如果 defaultType 不在 allowedTypes 中，则使用 allowedTypes 的第一个
        if (props.allowedTypes && props.allowedTypes.length > 0) {
          if (props.allowedTypes.includes(props.defaultType)) {
            activeTab.value = props.defaultType;
          } else {
            activeTab.value = props.allowedTypes[0];
          }
        } else {
          activeTab.value = props.defaultType;
        }
      } else if (props.allowedTypes && props.allowedTypes.length > 0) {
        activeTab.value = props.allowedTypes[0];
      }
      selectedGroupId.value = null;
      searchKeyword.value = '';
      pageContent.value.pageNumber = 1;
      selectedMaterial.value = null;
      selectedPdfMaterials.value = [];
      fetchMaterialList();
      fetchGroupList();
      // activeTab 变化可能触发它自己的 watch 清空选择，回显放下一帧执行
      await nextTick();
      if (activeTab.value === 'pdf') {
        seedPreselectedPdfItems();
      }
    }
  }
);

watch(activeTab, (tab) => {
  selectedMaterial.value = null;
  selectedPdfMaterials.value = [];
  if (tab === 'pdf') {
    seedPreselectedPdfItems();
  }
});

onMounted(() => {
  // Lazy load on open
});
</script>

<style lang="scss" scoped>
.material-selector {
  height: 600px;
  display: flex;
  flex-direction: column;
  border: 1px solid #F1F5F9;
  border-radius: 4px;
}

.material-tabs {
  display: flex;
  padding: 0 16px;
  border-bottom: 1px solid #F1F5F9;

  .tab-item {
    padding: 12px 24px;
    cursor: pointer;
    font-size: 14px;
    color: #475569;
    border-bottom: 2px solid transparent;

    &:hover {
      color: #0F766E;
    }

    &.active {
      color: #0F766E;
      border-bottom-color: #0F766E;
      font-weight: 500;
    }
  }
}

.material-main {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.group-sidebar {
  width: 200px;
  border-right: 1px solid #F1F5F9;
  display: flex;
  flex-direction: column;

  .group-list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 0;

    .group-item {
      display: flex;
      align-items: center;
      padding: 10px 16px;
      cursor: pointer;
      transition: background 0.2s;

      &:hover {
        background: #F1F5F9;
      }

      &.active {
        background: #F1F5F9;
        color: #0F766E;
      }

      .group-expand-icon {
        margin-right: 4px;
        font-size: 12px;
        color: #64748B;
      }

      .group-name {
        flex: 1;
        font-size: 14px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .group-count {
        font-size: 12px;
        color: #64748B;
        margin-left: 8px;
      }
    }
  }
}

.material-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 16px;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .search-input {
    width: 240px;
  }
}

.pdf-replace-hint {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 18px;
  color: rgba(11, 18, 32, 0.6);
}

.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;

  .empty-main {
    text-align: center;

    .empty-img {
      width: 120px;
      margin-bottom: 16px;
    }

    .empty-text {
      color: #64748B;
      margin-bottom: 16px;
    }
  }
}

.material-list {
  flex: 1;
  overflow: auto;
  border: 1px solid #F1F5F9;

  :deep(th) {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :deep(.material-table__row--selected) {
    background-color: #F1F5F9;
  }
}

.material-info {
  display: flex;
  align-items: center;

  .preview {
    width: 80px;
    height: 45px;
    background: #F8FAFC;
    border-radius: 4px;
    margin-right: 12px;
    overflow: hidden;
    flex-shrink: 0;

    .preview-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .preview-video,
    .preview-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;

      :deep(.plv-icon) {
        font-size: 20px;
        color: #64748B;
      }
    }
    .preview-placeholder.audio {
      background: #F8FAFC;
      :deep(.plv-icon) {
        color: #0F766E;
      }
    }
    .preview-placeholder.pdf {
      background: #FFF7ED;
      :deep(.plv-icon) {
        color: #DC2626;
      }
    }
    .preview-placeholder.video {
      background: #F8FAFC;
      :deep(.plv-icon) {
        color: #0F766E;
      }
    }
  }

  .meta {
    flex: 1;
    overflow: hidden;

    .title {
      font-size: 14px;
      color: #172554;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 4px;
    }

    .sub-info {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #64748B;
    }
  }
}

.col-checkbox {
  display: flex;
  justify-content: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.footer {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
