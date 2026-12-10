<template>
  <div
    class="material-page"
    role="region"
    :aria-label="t('nav_sidebar.material')"
  >
    <secure-page-panel>
      <page-section-header :title="t('nav_sidebar.material')" />
      <div class="page-content">
        <!-- 素材类型 Tab -->
        <div class="material-tabs">
          <div
            v-for="tab in materialTabs"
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
            <div class="group-header">
              <span>{{ t('nav_sidebar.material_categories') }}</span>
              <button
                type="button"
                class="add-group-btn"
                :aria-label="t('material_page.group_create')"
                :title="t('material_page.group_create')"
                @click="handleAddGroup()"
              >
                <PwcIconAdd />
              </button>
            </div>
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
                <div class="group-action-wrap" @click.stop>
                  <span
                    class="group-action-btn always-visible"
                    @click="handleAddGroup()"
                  >
                    <PwcIconAdd />
                  </span>
                </div>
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
                <div class="group-action-wrap" @click.stop>
                  <span class="group-action-btn" @click="handleAddGroup(group)">
                    <PwcIconAdd />
                  </span>
                  <pwc-dropdown trigger="click" placement="bottom-end">
                    <span class="group-action-btn">
                      <PwcIconMore />
                    </span>
                    <template #dropdown>
                      <pwc-dropdown-menu>
                        <pwc-dropdown-item @click="handleEditGroup(group)">
                          {{ t('material_page.group_edit') }}
                        </pwc-dropdown-item>
                        <pwc-dropdown-item
                          type="danger"
                          @click="handleDeleteGroup(group)"
                        >
                          {{ t('material_page.group_delete') }}
                        </pwc-dropdown-item>
                      </pwc-dropdown-menu>
                    </template>
                  </pwc-dropdown>
                </div>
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
              >
                <pwc-table-column width="48">
                  <template #header>
                    <div class="col-checkbox">
                      <pwc-checkbox
                        :checked="isAllSelected"
                        @change="handleSelectAll"
                      />
                    </div>
                  </template>
                  <template #default="{ rowData }">
                    <div class="col-checkbox">
                      <pwc-checkbox
                        :checked="isSelected(rowData.materialId)"
                        @change="
                          handleCheckboxChange(rowData.materialId, $event)
                        "
                      />
                    </div>
                  </template>
                </pwc-table-column>

                <pwc-table-column
                  :title="t('material_page.col_material_info')"
                  min-width="340px"
                  :show-edit-icon="canRenameMaterialCell"
                  @click-edit-icon="handleMaterialTitleEditIconClick"
                >
                  <template #default="{ rowData }">
                    <div class="material-info">
                      <div class="preview" @click="handlePreview(rowData)">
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
                          <div class="play-icon">
                            <plv-icon class="plv-admin-icon-play" />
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
                          v-if="isEditingMaterialTitle(rowData)"
                          class="title-rename-wrap"
                          @keydown.esc="cancelMaterialTitleEdit"
                        >
                          <pwc-input
                            v-model="materialTitleDraft"
                            class="title-rename-input"
                            :maxlength="200"
                            :disabled="savingMaterialTitle"
                            size="small"
                            :placeholder="t('material_page.rename_placeholder')"
                            @enter="saveMaterialTitle(rowData)"
                            @blur="handleMaterialTitleBlur"
                          />
                        </div>
                        <div
                          v-else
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
                  :title="t('material_page.col_material_id')"
                  min-width="200px"
                >
                  <template #default="{ rowData }">
                    <div class="material-id">
                      <span class="id-text" :title="rowData.materialId">
                        {{ rowData.materialId }}
                      </span>
                      <cuplayer-button
                        link-btn
                        size="small"
                        @click="handleCopyId(rowData.materialId)"
                      >
                        {{ t('material_page.copy') }}
                      </cuplayer-button>
                    </div>
                  </template>
                </pwc-table-column>

                <pwc-table-column
                  :title="t('material_page.col_creator')"
                  min-width="100px"
                >
                  <template #default="{ rowData }">
                    <span>{{ rowData.userid || '-' }}</span>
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

                <pwc-table-column
                  :title="t('material_page.col_upload_status')"
                  min-width="100px"
                >
                  <template #default="{ rowData }">
                    <span
                      class="status-tag"
                      :class="`status-${rowData.status}`"
                    >
                      {{ formatMaterialStatus(rowData.status) }}
                    </span>
                  </template>
                </pwc-table-column>

                <pwc-table-column
                  :title="t('material_page.col_tags')"
                  min-width="160px"
                >
                  <template #default="{ rowData }">
                    <div
                      v-if="rowData.tags && rowData.tags.length > 0"
                      class="material-tags-cell"
                      @click="handleEditTag(rowData)"
                    >
                      <span
                        v-for="tag in rowData.tags"
                        :key="tag.tagId"
                        class="material-tag-chip"
                      >
                        {{ tag.name }}
                      </span>
                      <span class="material-tags-edit">
                        <plv-icon class="plv-admin-icon-edit" />
                      </span>
                    </div>
                    <cuplayer-button
                      v-else
                      link-btn
                      size="small"
                      @click="handleEditTag(rowData)"
                    >
                      {{ t('material_page.link_tags') }}
                    </cuplayer-button>
                  </template>
                </pwc-table-column>

                <pwc-table-column
                  :title="t('material_page.col_actions')"
                  fixed="right"
                  :width="compactViewport ? '132px' : '300px'"
                  type="operation"
                >
                  <template #default="{ rowData }">
                    <div class="action-buttons mobile-table-actions">
                      <!-- 非视频素材：分享/替换是主操作；下载与危险动作收进「更多」，不抢行内位（R5） -->
                      <template v-if="rowData.type !== 'video'">
                        <cuplayer-button link-btn @click="handleShare(rowData)">
                          {{ t('material_page.copy_link') }}
                        </cuplayer-button>
                        <cuplayer-button
                          link-btn
                          @click="handleGenerateQr(rowData)"
                        >
                          {{ t('material_page.generate_qrcode') }}
                        </cuplayer-button>
                        <cuplayer-button
                          link-btn
                          @click="handleReplace(rowData)"
                        >
                          {{ t('material_page.replace') }}
                        </cuplayer-button>
                        <pwc-dropdown trigger="click" placement="bottom-end">
                          <cuplayer-button link-btn class="more-btn">
                            <PwcIconMore />
                          </cuplayer-button>
                          <template #dropdown>
                            <pwc-dropdown-menu>
                              <pwc-dropdown-item
                                @click="handleDownload(rowData)"
                              >
                                {{ t('material_page.download') }}
                              </pwc-dropdown-item>
                              <pwc-dropdown-item
                                type="danger"
                                @click="handleDelete(rowData)"
                              >
                                {{ t('material_page.delete') }}
                              </pwc-dropdown-item>
                            </pwc-dropdown-menu>
                          </template>
                        </pwc-dropdown>
                      </template>
                      <template v-else>
                        <cuplayer-button
                          link-btn
                          @click="handleDownload(rowData)"
                        >
                          {{ t('material_page.download') }}
                        </cuplayer-button>
                        <cuplayer-button
                          link-btn
                          @click="handleDelete(rowData)"
                        >
                          {{ t('material_page.delete') }}
                        </cuplayer-button>
                      </template>
                    </div>
                  </template>
                </pwc-table-column>
              </pwc-table>
            </div>

            <!-- 底部栏 -->
            <div v-if="materialList.length > 0" class="footer">
              <div class="footer-left">
                {{
                  t('material_page.selected_count', { count: selectionCount })
                }}
                <pwc-button
                  :type="'ordinary'"
                  :disabled="!selectionCount"
                  @click="handleBatchMove"
                >
                  {{ t('material_page.move') }}
                </pwc-button>
                <pwc-button
                  :type="'danger'"
                  :disabled="!selectionCount"
                  outline
                  @click="handleBatchDelete"
                >
                  {{ t('material_page.delete') }}
                </pwc-button>
              </div>
              <div class="footer-right">
                <plv-config-provider :locale="polyvPaginationLocale">
                  <plv-pagination
                    v-model="pageContent.pageNumber"
                    :page-size.sync="pageContent.pageSize"
                    :total-record="pageContent.totalItems"
                    :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
                    :page-sizes="[10, 20, 50]"
                    @currentChange="handleMaterialListPaginationPageChange"
                    @pageSizeChange="handleMaterialListPaginationSizeChange"
                  />
                </plv-config-provider>
              </div>
            </div>
          </div>
        </div>
      </div>
    </secure-page-panel>

    <!-- 上传弹窗 -->
    <material-upload-dialog
      v-model="uploadDialogVisible"
      :material-type="activeTab"
      :group-id="selectedGroupId ?? undefined"
      :group-name="groupList.find((g) => g.id === selectedGroupId)?.name"
      :group-list="groupList"
      @success="handleUploadSuccess"
    />

    <!-- 编辑素材弹窗 -->
    <material-edit-dialog
      :value="editDialogVisible"
      :material="editingMaterial"
      @input="editDialogVisible = $event"
      @success="handleEditSuccess"
    />

    <!-- 贴标签弹窗（素材标签接口） -->
    <material-tag-dialog
      :value="materialTagDialogVisible"
      :selected-tags="dialogSelectedTags"
      @input="materialTagDialogVisible = $event"
      @selectSuccess="handleMaterialTagSelectSuccess"
    />

    <!-- 移动分组弹窗 -->
    <material-move-dialog
      :value="moveDialogVisible"
      :material-ids="movingMaterialIds"
      :material-type="activeTab"
      :group-list="groupList"
      @input="moveDialogVisible = $event"
      @success="handleMoveSuccess"
    />

    <!-- 新建/编辑分组弹窗：编辑时传入当前分组名称作为初始值，支持新建子分组 -->
    <add-item-dialog
      v-model="groupDialogVisible"
      :title="
        editingGroup
          ? t('material_page.group_dialog_edit')
          : creatingParentGroup
            ? t('material_page.group_dialog_new_child')
            : t('material_page.group_dialog_new')
      "
      :placeholder="t('material_page.group_name_placeholder')"
      :initial-value="editingGroup?.name ?? ''"
      :confirm-text="
        editingGroup
          ? t('material_page.group_save')
          : t('material_page.group_create')
      "
      :maxlength="30"
      :show-length-limit="true"
      @confirm="handleGroupConfirm"
    />

    <!-- 非视频素材预览弹窗（图片/音频/文档） -->
    <material-preview-dialog
      v-model="previewDialogVisible"
      :material="previewingMaterial"
    />

    <!-- 视频预览弹窗（复用安全视频组件） -->
    <video-preview-dialog
      v-model="videoPreviewVisible"
      :video="previewVideo || undefined"
      @edit="handleEditVideoByPreview"
    />

    <!-- 视频二维码美化弹窗（仅视频素材使用） -->
    <plv-dialog
      v-if="qrTargetMaterial && qrPreviewUrl"
      v-model="qrVisible"
      width="1100px"
      :title="t('material_page.qrcode_style_title')"
    >
      <cp-qr-code
        :url="qrPreviewUrl"
        :data="{
          vid: qrTargetMaterial.videoPoolId || ''
        }"
      />
    </plv-dialog>

    <!-- 素材替换弹窗（非视频素材） -->
    <material-replace-dialog
      v-model="replaceDialogVisible"
      :material="replacingMaterial"
      @success="handleReplaceSuccess"
    />

    <!-- 素材被专栏学习资料引用时的删除提醒（PQYO-23574 §5.4 / D11） -->
    <plv-dialog
      v-model="referencedDialogVisible"
      :title="t('material_page.delete_referenced_title')"
      width="480px"
      append-to-body
    >
      <div class="delete-referenced-body">
        <p class="delete-referenced-desc">
          {{
            t('material_page.delete_referenced_desc', {
              columns: referencedColumnText
            })
          }}
        </p>
      </div>
      <template #footer>
        <div class="delete-referenced-footer">
          <cuplayer-button
            type="cancel"
            class="cancel-button"
            @click="handleReferencedCancel"
          >
            {{ t('material_page.delete_referenced_cancel') }}
          </cuplayer-button>
          <cuplayer-button
            type="delete"
            class="confirm-button"
            @click="handleReferencedForce"
          >
            {{ t('material_page.delete_referenced_force') }}
          </cuplayer-button>
        </div>
      </template>
    </plv-dialog>
  </div>
</template>

<script lang="ts" setup>
import { useCompactViewport } from '@/hooks/use-compact-viewport';
import {
  Icon as PlvIcon,
  Toast,
  Dialog as PlvDialog,
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcCheckbox,
  PwcTable,
  PwcTableColumn,
  PwcInput,
  type PageContent,
  PwcDropdown,
  PwcDropdownMenu,
  PwcDropdownItem,
  PwcButton,
  PwcIconCaretDown,
  PwcIconCaretRight,
  PwcIconMore,
  PwcIconAdd
} from '@polyv/vue-components';
import { ref, onMounted, computed, watch, nextTick } from 'vue';
import { useRoute } from '@/hooks/use-router';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import AddItemDialog from '@/components/AddItemDialog.vue';
import MaterialUploadDialog from './components/material-upload-dialog.vue';
import MaterialEditDialog from './components/material-edit-dialog.vue';
import MaterialMoveDialog from './components/material-move-dialog.vue';
import MaterialPreviewDialog from './components/material-preview-dialog.vue';
import MaterialReplaceDialog from './components/material-replace-dialog.vue';
import MaterialTagDialog from './components/material-tag-dialog.vue';
import CpQrCode from '@/pages/secure-video/qr-code/index.vue';
import VideoPreviewDialog from '@/pages/secure-video/video-preview/indev.vue';
import type { GetVideoListItem } from '@/types/secure-video';
import {
  getMaterialListApi,
  getMaterialGroupListApi,
  createMaterialGroupApi,
  updateMaterialGroupApi,
  deleteMaterialGroupApi,
  batchDeleteMaterialApi,
  batchDeleteMaterialRawApi,
  getMaterialTagsApi,
  addTagsToMaterialApi,
  removeTagsFromMaterialApi,
  updateMaterialApi
} from '@/apis/material';
import { deleteVideoApi, getVideoInfoApi } from '@/apis/secure-video';
import {
  getPreviewLink,
  getCoverUrl,
  resolveMaterialFileUrl,
  copyTextToClipboard
} from '@/tools/common';
import { appendQrcodeEntryParam } from '@/utils/qrcode-entry';
import type {
  MaterialItem,
  MaterialGroup,
  MaterialType,
  MaterialStatus,
  MaterialTag,
  BatchDeleteMaterialRawResponse,
  MaterialReferencedColumn
} from '@/types/material';
import { plvConfirm } from '@/tools/components';
import blankImg from '@/assets/images/blank.png';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

const { t, currentLang } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

interface MaterialGroupWithLevel extends MaterialGroup {
  level: number;
  /** 是否已展开（仅用于前端展示） */
  isExpanded?: boolean;
}

// Tab 配置（随语言切换）
const materialTabs = computed(() => [
  { label: t('material_page.type_video'), value: 'video' as MaterialType },
  { label: t('material_page.type_image'), value: 'image' as MaterialType },
  { label: t('material_page.type_document'), value: 'pdf' as MaterialType },
  { label: t('material_page.type_audio'), value: 'audio' as MaterialType }
]);

// 状态
const activeTab = ref<MaterialType>('video');
const route = useRoute();
const searchKeyword = ref('');
const selectedGroupId = ref<number | null>(null);
const materialList = ref<MaterialItem[]>([]);
const groupList = ref<MaterialGroupWithLevel[]>([]);
const listLoading = ref(false);
const compactViewport = useCompactViewport();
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
const selection = ref<string[]>([]);
const selectionCount = computed(() => selection.value.length);
const isAllSelected = computed(() => {
  if (!materialList.value.length) return false;
  return materialList.value.every((item) =>
    selection.value.includes(item.materialId)
  );
});

// 弹窗状态
const uploadDialogVisible = ref(false);
const editDialogVisible = ref(false);
const moveDialogVisible = ref(false);
const groupDialogVisible = ref(false);
const previewDialogVisible = ref(false);
const videoPreviewVisible = ref(false);
const qrVisible = ref(false);
const materialTagDialogVisible = ref(false);
const replaceDialogVisible = ref(false);

// 编辑/预览/二维码状态
const editingMaterial = ref<MaterialItem | null>(null);
const editingGroup = ref<MaterialGroupWithLevel | null>(null);
const currentMaterialForTag = ref<MaterialItem | null>(null);
const dialogSelectedTags = ref<MaterialTag[]>([]);
const movingMaterialIds = ref<string[]>([]);
const previewingMaterial = ref<MaterialItem | null>(null);
const previewVideo = ref<GetVideoListItem | null>(null);
const qrTargetMaterial = ref<MaterialItem | null>(null);
const qrPreviewUrl = ref('');
const replacingMaterial = ref<MaterialItem | null>(null);

// 列表行内改名（D8/D9/D10）：仅非 video 行可改名
const editingMaterialId = ref('');
const materialTitleDraft = ref('');
const savingMaterialTitle = ref(false);

// 新建分组时的父级分组（用于多级分组）
const creatingParentGroupId = ref<number | null>(null);
const creatingParentGroup = computed<MaterialGroupWithLevel | null>(() => {
  if (creatingParentGroupId.value == null) return null;
  return (
    groupList.value.find((g) => g.id === creatingParentGroupId.value) || null
  );
});

// 获取 Tab 标签
function getTabLabel(type: MaterialType) {
  const tab = materialTabs.value.find((item) => item.value === type);
  return tab?.label || '';
}

// 格式化文件大小（接口 fileSize 可能是字符串）
function formatFileSize(bytes: number | string | null | undefined) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = n;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

// 格式化日期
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

function formatMaterialStatus(status?: MaterialStatus) {
  if (!status) return '-';
  const map: Record<MaterialStatus, string> = {
    preuploading: 'material_page.status_preuploading',
    success: 'material_page.status_success',
    error: 'material_page.status_error',
    deleted: 'material_page.status_deleted',
    cancelled: 'material_page.status_cancelled'
  };
  const key = map[status];
  return key ? t(key) : status;
}

// 获取行 key
function getRowKey(rowData: MaterialItem) {
  return rowData.materialId;
}

function normalizeMaterialItem(item: MaterialItem): MaterialItem {
  const fileSize = Number(item.fileSize);
  return {
    ...item,
    fileUrl: resolveMaterialFileUrl(item.fileUrl),
    fileSize: Number.isFinite(fileSize) ? fileSize : item.fileSize
  };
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
    materialList.value = (res.list || []).map(normalizeMaterialItem);
    pageContent.value.totalItems = res.total || 0;
    pageContent.value.totalPages = Math.ceil(
      res.total / pageContent.value.pageSize
    );

    // 清空选择
    selection.value = [];

    if (!selectedGroupId.value) {
      totalMaterialCount.value = res.total || 0;
    }
  } finally {
    listLoading.value = false;
  }
}

// 获取顶层分组列表（不传 parentId 仅返回顶层分组），子分组按需懒加载
async function fetchGroupList() {
  try {
    const res = await getMaterialGroupListApi({
      type: activeTab.value
    });
    groupList.value = (Array.isArray(res) ? res : []).map((g) => ({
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

  // 已展开则折叠：移除所有子级（包含多级）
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

  // 展开：按需拉取子分组
  try {
    const res = await getMaterialGroupListApi({
      type: activeTab.value,
      parentId: group.id
    });
    const children: MaterialGroupWithLevel[] = (
      Array.isArray(res) ? res : []
    ).map((child) => ({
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

// Tab 切换
function handleTabChange(tab: MaterialType) {
  activeTab.value = tab;
  selectedGroupId.value = null;
  searchKeyword.value = '';
  pageContent.value.pageNumber = 1;
  fetchMaterialList();
  fetchGroupList();
}

function syncTabFromRouteQuery() {
  const type = String(route.query?.type || '');
  if (
    type === 'video' ||
    type === 'image' ||
    type === 'pdf' ||
    type === 'audio'
  ) {
    activeTab.value = type;
  }
}

// 分组选择（接口可能返回 string 的 id，统一转为 number | null）
async function handleGroupSelect(groupId: number | string | null) {
  selectedGroupId.value =
    groupId === null || groupId === undefined ? null : Number(groupId);
  pageContent.value.pageNumber = 1;
  await fetchMaterialList();
}

// 点击分组行：选中分组并按需加载子分组
async function handleGroupItemClick(group: MaterialGroupWithLevel) {
  await handleGroupSelect(group.id);
  if (group.childGroupCount && group.childGroupCount > 0) {
    await handleToggleGroupExpand(group);
  }
}

// 搜索
function handleSearch() {
  pageContent.value.pageNumber = 1;
  fetchMaterialList();
}

function handleMaterialListPaginationPageChange() {
  fetchMaterialList();
}

function handleMaterialListPaginationSizeChange(size: number) {
  pageContent.value.pageSize = size;
  pageContent.value.pageNumber = 1;
  fetchMaterialList();
}

// 选择相关
function isSelected(materialId: string) {
  return selection.value.includes(materialId);
}

function handleCheckboxChange(materialId: string, checked: boolean) {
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
}

function handleSelectAll(checked: boolean) {
  if (checked) {
    materialList.value.forEach((item) => {
      if (!selection.value.includes(item.materialId)) {
        selection.value.push(item.materialId);
      }
    });
  } else {
    const currentPageIds = materialList.value.map((item) => item.materialId);
    selection.value = selection.value.filter(
      (id) => !currentPageIds.includes(id)
    );
  }
}

// 上传
function handleUploadClick() {
  uploadDialogVisible.value = true;
}

function handleUploadVideo() {
  router.push('/secure/upload');
}

function handleUploadSuccess() {
  fetchMaterialList();
  fetchGroupList();
}

// 预览
async function handlePreview(material: MaterialItem) {
  if (material.type === 'video') {
    // 视频素材：请求 get-video-info 获取视频信息后使用安全视频的预览弹窗
    if (material.videoPoolId) {
      try {
        const { videoInfo } = await getVideoInfoApi(material.videoPoolId);
        previewVideo.value = videoInfo;
        videoPreviewVisible.value = true;
      } catch {
        Toast.error(t('material_page.toast_video_info_fail'));
      }
    }
    return;
  }

  // 非视频素材：走原有素材预览弹窗
  previewingMaterial.value = material;
  previewDialogVisible.value = true;
}

// 编辑
function handleEdit(material: MaterialItem) {
  editingMaterial.value = material;
  editDialogVisible.value = true;
}

function handleEditSuccess() {
  fetchMaterialList();
}

// 视频编辑：跳转到安全视频编辑页
function handleEditVideo(material: MaterialItem) {
  if (material.videoPoolId) {
    router.push(`/secure/video/edit/${material.videoPoolId}`);
    return;
  }
  handleEdit(material);
}

// 视频预览弹窗内部的“编辑内容”回调
function handleEditVideoByPreview(video: GetVideoListItem) {
  if (video.video_pool_id) {
    router.push(`/secure/video/edit/${video.video_pool_id}`);
    return;
  }
}

// D1：video 素材不加二维码/替换入口（视频分享走安全视频观看链接）
function isNonVideoMaterial(material: MaterialItem) {
  return material.type !== 'video';
}

// 生成二维码：非视频素材用服务端下发的预览页 link，扫码入口带 entry=qrcode（#23525）
function handleGenerateQr(material: MaterialItem) {
  if (!isNonVideoMaterial(material)) {
    return;
  }
  if (!material.shareUrl) {
    Toast.error(t('material_page.toast_no_share_link'));
    return;
  }

  qrTargetMaterial.value = material;
  qrPreviewUrl.value = appendQrcodeEntryParam(material.shareUrl);
  qrVisible.value = true;
}

// 替换文件（非视频素材，链接与二维码不变，D3）
function handleReplace(material: MaterialItem) {
  if (!isNonVideoMaterial(material)) {
    return;
  }
  replacingMaterial.value = material;
  replaceDialogVisible.value = true;
}

function handleReplaceSuccess() {
  fetchMaterialList();
}

// 下载
function handleDownload(material: MaterialItem) {
  if (material.type === 'video') {
    const fileUrl = getPreviewLink(material.videoPoolId as string);
    if (!fileUrl) {
      Toast.error(t('material_page.toast_no_preview_link'));
      return;
    }
    window.open(fileUrl, '_blank');
    return;
  }
  if (!material.fileUrl) {
    Toast.error(t('material_page.toast_no_download_file'));
    return;
  }
  try {
    window.open(material.fileUrl, '_blank');
  } catch {
    Toast.error(t('material_page.toast_open_download_fail'));
  }
}

// 复制链接：复制预览页链接（D4，不带 entry=qrcode），素材直链只服务下载
function handleShare(material: MaterialItem) {
  if (!material.shareUrl) {
    Toast.error(t('material_page.toast_no_share_link'));
    return;
  }

  copyTextToClipboard(material.shareUrl).then((ok) => {
    if (ok) {
      Toast.success(t('material_page.toast_share_copied'));
    } else {
      Toast.error(t('material_page.toast_share_copy_fail'));
    }
  });
}

// 贴标签（素材标签接口：获取素材已有标签，选择后调用打标签/移除标签接口）
async function handleEditTag(material: MaterialItem) {
  currentMaterialForTag.value = material;
  dialogSelectedTags.value = [];
  try {
    const tags = await getMaterialTagsApi(material.materialId);
    dialogSelectedTags.value = Array.isArray(tags) ? tags : [];
  } catch {
    dialogSelectedTags.value = [];
  }
  materialTagDialogVisible.value = true;
}

async function handleMaterialTagSelectSuccess(payload: {
  toAdd: string[];
  toRemove: string[];
  selectedTags: MaterialTag[];
}) {
  const material = currentMaterialForTag.value;
  if (!material) return;
  try {
    if (payload.toAdd.length > 0) {
      await addTagsToMaterialApi({
        materialId: material.materialId,
        tagIds: payload.toAdd
      });
    }
    if (payload.toRemove.length > 0) {
      await removeTagsFromMaterialApi({
        materialId: material.materialId,
        tagIds: payload.toRemove
      });
    }
    Toast.success(t('material_page.toast_tags_updated'));
    fetchMaterialList();
    materialTagDialogVisible.value = false;
    currentMaterialForTag.value = null;
  } catch {
    Toast.error(t('material_page.toast_tags_update_fail'));
  }
}

// 移动分组
function handleMove(material: MaterialItem) {
  movingMaterialIds.value = [material.materialId];
  moveDialogVisible.value = true;
}

function handleBatchMove() {
  if (selection.value.length === 0) return;
  movingMaterialIds.value = [...selection.value];
  moveDialogVisible.value = true;
}

function handleMoveSuccess() {
  fetchMaterialList();
  fetchGroupList();
  selection.value = [];
}

// 删除（视频素材走安全视频删除，其他素材走素材删除）

/** 专栏学习资料引用信息（服务端删除拦截时返回，§4.3.3 / D11） */
const referencedDialogVisible = ref(false);
const referencedColumns = ref<MaterialReferencedColumn[]>([]);
let pendingForceDelete: (() => Promise<void>) | null = null;

/** 弹层正文里的专栏名（>5 个折叠为「等 N 个专栏」） */
const referencedColumnText = computed(() => {
  const names = Array.from(
    new Set(
      referencedColumns.value.map((item) => item.columnName).filter(Boolean)
    )
  );
  if (names.length > 5) {
    return `${names.slice(0, 5).join('、')} ${t(
      'material_page.delete_referenced_more',
      { count: names.length }
    )}`;
  }
  return names.join('、');
});

/**
 * 删除接口被专栏学习资料关联拦截时弹确认弹层；返回 true 表示已拦截（需用户确认强制删除）。
 * 单个删除与批量删除两个入口共用。
 *
 * 引用列表来源：`batchDeleteMaterialRawApi` 的原始响应体（见 throwIfDeleteReferenced）；
 * 同时兼容 axios 风格 `response.data` 形状，避免上层封装变化后静默失效。
 */
function handleDeleteReferenced(
  error: unknown,
  retryForceDelete: () => Promise<void>
): boolean {
  const err = error as {
    referenced?: MaterialReferencedColumn[];
    response?: { data?: { referenced?: MaterialReferencedColumn[] } };
    data?: { referenced?: MaterialReferencedColumn[] };
  };
  const referenced =
    err?.referenced ?? err?.response?.data?.referenced ?? err?.data?.referenced;
  if (!Array.isArray(referenced) || referenced.length === 0) {
    return false;
  }
  referencedColumns.value = referenced;
  pendingForceDelete = retryForceDelete;
  referencedDialogVisible.value = true;
  return true;
}

/**
 * 素材删除接口原始响应 → 命中专栏引用时抛带 referenced 的错误，
 * 由 catch 中的 handleDeleteReferenced 接管弹层；其余失败照常抛错走原有失败提示。
 */
function throwIfDeleteReferenced(res?: BatchDeleteMaterialRawResponse) {
  if (!res || res.success !== false) {
    return;
  }
  const referenced = res.data?.referenced;
  const error = new Error(res.message || 'delete material failed') as Error & {
    referenced?: MaterialReferencedColumn[];
  };
  if (Array.isArray(referenced) && referenced.length > 0) {
    error.referenced = referenced;
  }
  throw error;
}

function handleReferencedCancel() {
  referencedDialogVisible.value = false;
  referencedColumns.value = [];
  pendingForceDelete = null;
}

async function handleReferencedForce() {
  const retry = pendingForceDelete;
  referencedDialogVisible.value = false;
  referencedColumns.value = [];
  pendingForceDelete = null;
  if (retry) {
    await retry();
  }
}

async function handleDelete(material: MaterialItem) {
  try {
    await plvConfirm({
      message: t('material_page.confirm_delete_named', {
        kind:
          material.type === 'video'
            ? t('material_page.word_video')
            : t('material_page.word_asset'),
        name: material.title || material.originalFilename || ''
      }),
      width: '400px'
    });

    // 当前页是否只剩这一条，且不是第一页：删除后自动跳到上一页（新的最后一页）
    const shouldGoPrevPage =
      pageContent.value.pageNumber > 1 && materialList.value.length === 1;

    if (material.type === 'video' && material.videoPoolId) {
      // 视频：调用安全视频删除接口，服务端会同步删除素材
      await deleteVideoApi({
        isDeleteAll: false,
        videoPoolIdList: [material.videoPoolId],
        cataid: ''
      });
    } else {
      // 其他类型：仍然调用素材删除接口（原始响应体，便于读取专栏引用拦截，D11）
      const res = await batchDeleteMaterialRawApi({
        materialIds: [material.materialId]
      });
      throwIfDeleteReferenced(res);
    }

    Toast.success(t('material_page.toast_delete_ok'));

    if (shouldGoPrevPage) {
      pageContent.value.pageNumber -= 1;
    }

    await fetchMaterialList();
    await fetchGroupList();
  } catch (error: unknown) {
    // 被专栏学习资料引用：先弹确认弹层，用户确认后再带 force 重试（D11）
    if (
      handleDeleteReferenced(error, async () => {
        await batchDeleteMaterialApi({
          materialIds: [material.materialId],
          force: true
        });
        Toast.success(t('material_page.toast_delete_ok'));
        if (
          pageContent.value.pageNumber > 1 &&
          materialList.value.length === 1
        ) {
          pageContent.value.pageNumber -= 1;
        }
        await fetchMaterialList();
        await fetchGroupList();
      })
    ) {
      return;
    }
    if (error && typeof error === 'object' && 'isCancelBtn' in error) {
      return;
    }
    Toast.error(t('material_page.toast_delete_fail'));
  }
}

async function handleBatchDelete() {
  if (selection.value.length === 0) return;
  try {
    await plvConfirm({
      message: t('material_page.confirm_delete_batch', {
        count: selection.value.length
      }),
      width: '400px'
    });

    // 根据素材类型拆分删除逻辑：
    // - 视频素材：调用安全视频删除接口（服务端会同步删除素材）
    // - 其他素材：调用素材删除接口
    const selectedMaterials = materialList.value.filter((item) =>
      selection.value.includes(item.materialId)
    );

    // 如果当前页所有数据都在本次删除范围内，且不是第一页，
    // 删除后自动跳到上一页（新的最后一页）
    const shouldGoPrevPage =
      pageContent.value.pageNumber > 1 &&
      selectedMaterials.length === materialList.value.length;

    const videoPoolIdList = selectedMaterials
      .filter((item) => item.type === 'video' && item.videoPoolId)
      .map((item) => item.videoPoolId as string);

    const materialIds = selectedMaterials
      .filter((item) => !(item.type === 'video' && item.videoPoolId))
      .map((item) => item.materialId);

    if (videoPoolIdList.length > 0) {
      await deleteVideoApi({
        isDeleteAll: false,
        videoPoolIdList,
        cataid: ''
      });
    }

    if (materialIds.length > 0) {
      // 原始响应体，便于读取专栏引用拦截（D11）
      const res = await batchDeleteMaterialRawApi({
        materialIds
      });
      throwIfDeleteReferenced(res);
    }

    Toast.success(t('material_page.toast_batch_delete_ok'));
    selection.value = [];

    if (shouldGoPrevPage) {
      pageContent.value.pageNumber -= 1;
    }

    await fetchMaterialList();
    await fetchGroupList();
  } catch (error: unknown) {
    // 被专栏学习资料引用：先弹确认弹层，用户确认后再带 force 重试（D11）
    const selectedForRetry = materialList.value.filter((item) =>
      selection.value.includes(item.materialId)
    );
    const retryMaterialIds = selectedForRetry
      .filter((item) => !(item.type === 'video' && item.videoPoolId))
      .map((item) => item.materialId);
    const retryGoPrevPage =
      pageContent.value.pageNumber > 1 &&
      selectedForRetry.length === materialList.value.length;
    if (
      handleDeleteReferenced(error, async () => {
        if (retryMaterialIds.length > 0) {
          await batchDeleteMaterialApi({
            materialIds: retryMaterialIds,
            force: true
          });
        }
        Toast.success(t('material_page.toast_batch_delete_ok'));
        selection.value = [];
        if (retryGoPrevPage) {
          pageContent.value.pageNumber -= 1;
        }
        await fetchMaterialList();
        await fetchGroupList();
      })
    ) {
      return;
    }
    if (error && typeof error === 'object' && 'isCancelBtn' in error) {
      return;
    }
    Toast.error(t('material_page.toast_batch_delete_fail'));
  }
}

// 复制 ID
function handleCopyId(id: string) {
  copyTextToClipboard(id).then((ok) => {
    if (ok) {
      Toast.success(t('material_page.toast_id_copied'));
    } else {
      Toast.error(t('material_page.toast_copy_fail'));
    }
  });
}

// 行内改名（D8/D9/D10）
// 仅 pdf / audio / image 开放；video 走安全视频自己的配置流程。
function canRenameMaterial(rowData: MaterialItem) {
  return rowData.type !== 'video';
}

// pwc-table-column 的 show-edit-icon / click-edit-icon 回调入参是 cellParams：
// { rowIndex, columnIndex, rowData, cellData }（行 hover 时组件自行显示图标）。
function canRenameMaterialCell(cell: { rowData?: MaterialItem }) {
  if (!cell?.rowData) return false;
  // 编辑中不再显示图标，避免再次点击把已输入内容重置回原值
  return (
    canRenameMaterial(cell.rowData) && !isEditingMaterialTitle(cell.rowData)
  );
}

function handleMaterialTitleEditIconClick(cell: { rowData?: MaterialItem }) {
  if (!cell?.rowData) return;
  startEditMaterialTitle(cell.rowData);
}

function isEditingMaterialTitle(rowData: MaterialItem) {
  return editingMaterialId.value === rowData.materialId;
}

/**
 * 表格会同时渲染真实表与一个 0 尺寸的镜像表，直接给输入框加 auto-focus 会让两份输入框互相抢焦点。
 * 这里只聚焦真正可见的那一个。
 */
function focusMaterialTitleInput() {
  nextTick(() => {
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement>(
        '.material-info .title-rename-input input'
      )
    );
    const visibleInput = inputs.find((input) => {
      const rect = input.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    (visibleInput ?? inputs[0])?.focus();
  });
}

function startEditMaterialTitle(rowData: MaterialItem) {
  if (!canRenameMaterial(rowData) || savingMaterialTitle.value) return;
  editingMaterialId.value = rowData.materialId;
  materialTitleDraft.value = (
    rowData.title ||
    rowData.originalFilename ||
    ''
  ).trim();
  focusMaterialTitleInput();
}

function closeMaterialTitleEditor() {
  editingMaterialId.value = '';
  materialTitleDraft.value = '';
}

// Esc → 取消，恢复原值（不失焦保存）
function cancelMaterialTitleEdit() {
  if (savingMaterialTitle.value) return;
  closeMaterialTitleEditor();
}

// 失焦 → 取消（保存中除外，避免回车提交被随后的失焦打断）
function handleMaterialTitleBlur() {
  if (savingMaterialTitle.value) return;
  cancelMaterialTitleEdit();
}

// 回车保存；服务端会自动唯一化重名，成功后重新拉列表回显最终名称
async function saveMaterialTitle(rowData: MaterialItem) {
  if (savingMaterialTitle.value) return;
  if (editingMaterialId.value !== rowData.materialId) return;

  const nextTitle = (materialTitleDraft.value || '').trim();
  const currentTitle = (rowData.title || rowData.originalFilename || '').trim();

  if (nextTitle === currentTitle) {
    closeMaterialTitleEditor();
    return;
  }
  if (!nextTitle) {
    Toast.error(t('material_page.rename_empty'));
    closeMaterialTitleEditor();
    return;
  }

  savingMaterialTitle.value = true;
  try {
    await updateMaterialApi(rowData.materialId, { title: nextTitle });
    Toast.success(t('material_page.rename_success'));
    closeMaterialTitleEditor();
    await fetchMaterialList();
  } catch (error: unknown) {
    // 失败保留编辑态，便于修正后重试
    const err = error as { message?: string };
    Toast.error(err?.message || t('material_page.rename_fail'));
  } finally {
    savingMaterialTitle.value = false;
  }
}

// 分组管理（支持多级分组）
function handleAddGroup(parentGroup?: MaterialGroupWithLevel) {
  editingGroup.value = null;
  creatingParentGroupId.value = parentGroup ? parentGroup.id : null;
  groupDialogVisible.value = true;
}

function handleEditGroup(group: MaterialGroupWithLevel) {
  editingGroup.value = group;
  creatingParentGroupId.value = null;
  groupDialogVisible.value = true;
}

async function handleDeleteGroup(group: MaterialGroup) {
  try {
    await plvConfirm({
      message: t('material_page.confirm_delete_group', { name: group.name }),
      width: '400px'
    });

    await deleteMaterialGroupApi(group.id);
    Toast.success(t('material_page.toast_delete_group_ok'));

    if (selectedGroupId.value === group.id) {
      selectedGroupId.value = null;
    }
    fetchGroupList();
    fetchMaterialList();
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'isCancelBtn' in error) {
      return;
    }
    Toast.error(t('material_page.toast_delete_group_fail'));
  }
}

async function handleGroupConfirm(name: string) {
  try {
    if (editingGroup.value) {
      await updateMaterialGroupApi(editingGroup.value.id, { name });
      Toast.success(t('material_page.toast_edit_group_ok'));
    } else {
      const parentId = creatingParentGroupId.value ?? undefined;
      await createMaterialGroupApi({
        name,
        parentId,
        // 顶层分组必须传素材类型；子分组后端自动继承父分组类型，无需传
        ...(parentId == null ? { type: activeTab.value } : {})
      });
      Toast.success(t('material_page.toast_create_group_ok'));
    }
    creatingParentGroupId.value = null;
    fetchGroupList();
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err?.response?.data?.message || err?.message;
    if (msg === '分组名称已存在') {
      Toast.error(t('material_page.err_group_name_exists'));
    } else if (msg === '分组素材类型不能为空') {
      Toast.error(t('material_page.err_group_type_required'));
    } else {
      Toast.error(
        editingGroup.value
          ? t('material_page.err_edit_group_fail')
          : t('material_page.err_create_group_fail')
      );
    }
  }
}

// 监听 Tab 变化
watch(activeTab, () => {
  selection.value = [];
});

// 初始化
onMounted(() => {
  syncTabFromRouteQuery();
  fetchMaterialList();
  fetchGroupList();
});
</script>

<style lang="scss" scoped>
.material-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.material-page :deep(.secure-page-panel) {
  flex: 1;
  min-height: 0;
}

.page-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.material-tabs {
  display: flex;
  padding: 0 16px;
  border-bottom: 1px solid #F1F5F9;

  .tab-item {
    padding: 16px 24px;
    cursor: pointer;
    font-size: 14px;
    color: #475569;
    border-bottom: 2px solid transparent;
    transition: all 0.2s;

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

  .group-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px;
    border-bottom: 1px solid #F1F5F9;

    span {
      font-size: 14px;
      font-weight: 500;
      color: #172554;
    }

    .add-group-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: 1px solid #E7F5F3;
      border-radius: 8px;
      background: #FFFFFF;
      color: #64748B;
      cursor: pointer;
      transition:
        color 0.2s,
        border-color 0.2s,
        background 0.2s;

      :deep(.plv-icon) {
        font-size: 14px;
      }

      &:hover {
        border-color: #14B8A6;
        background: #F1F5F9;
        color: #0F766E;
      }

      &:focus-visible {
        outline: 2px solid #0F766E;
        outline-offset: 2px;
      }
    }
  }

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

        .group-action-btn {
          opacity: 1;
        }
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

      .group-action-wrap {
        flex-shrink: 0;
        display: flex;
        align-items: center;
      }

      .group-action-btn {
        opacity: 0;
        padding: 4px;
        margin-left: 4px;
        cursor: pointer;
        transition: opacity 0.2s;

        &.always-visible {
          opacity: 1;
        }

        :deep(.plv-icon) {
          font-size: 14px;
          color: #64748B;
        }

        &:hover :deep(.plv-icon) {
          color: #0F766E;
        }
      }
    }
  }
}

.material-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 16px 24px;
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

  .material-table {
    :deep(thead tr) {
      height: 54px;
      th {
        background-color: #F8FAFC;
        font-weight: 500;
        color: #172554;
      }
    }

    :deep(tbody tr) {
      height: 88px;
    }
  }
}

.col-checkbox {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.material-info {
  // 名称列由 pwc-table-column 的 show-edit-icon 在 __inner 之后渲染行尾图标
  // （inline-flex，margin-left 4px）。这里必须用 inline-flex 收窄为内容宽，
  // 并预留 20px（14px 图标 + 4px 间距 + 2px 余量），否则块级 flex 占满整行，
  // 图标会被挤到下一行、落在缩略图左下。
  display: inline-flex;
  max-width: calc(100% - 20px);
  align-items: center;

  .preview {
    width: 100px;
    height: 60px;
    background: #F8FAFC;
    border-radius: 4px;
    margin-right: 12px;
    overflow: hidden;
    flex-shrink: 0;
    cursor: pointer;
    position: relative;

    .preview-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .preview-video {
      width: 100%;
      height: 100%;
      position: relative;

      .play-icon {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 24px;
        height: 24px;
        background: rgba(11, 18, 32, 0.5);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;

        :deep(.plv-icon) {
          color: #FFFFFF;
          font-size: 12px;
        }
      }
    }

    .preview-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;

      :deep(.plv-icon) {
        font-size: 24px;
        color: #64748B;
      }

      &.audio {
        background: #F8FAFC;
        :deep(.plv-icon) {
          color: #0F766E;
        }
      }

      &.pdf {
        background: #FFF7ED;
        :deep(.plv-icon) {
          color: #DC2626;
        }
      }

      &.video {
        background: #F8FAFC;
        :deep(.plv-icon) {
          color: #0F766E;
        }
      }
    }
  }

  .meta {
    flex: 1;

    // inline-flex 下 flex:1 的子项需把自身最小宽度归零，省略号才对长名称生效
    min-width: 0;
    overflow: hidden;

    .title {
      margin-bottom: 4px;
      font-size: 14px;
      font-weight: 500;
      color: #172554;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .title-rename-wrap {
      width: 180px;
      max-width: 100%;
      margin-bottom: 4px;

      .title-rename-input {
        width: 100%;
      }
    }

    .sub-info {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #64748B;

      .group-tag {
        background: #F1F5F9;
        padding: 2px 6px;
        border-radius: 2px;
      }
    }
  }
}

.material-id {
  display: flex;
  align-items: center;
  gap: 8px;

  .id-text {
    font-size: 12px;
    color: #475569;
    max-width: 140px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.material-tags-cell {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  min-height: 24px;

  &:hover .material-tags-edit {
    opacity: 1;
  }
}

.material-tag-chip {
  font-size: 12px;
  line-height: 18px;
  border-radius: 2px;
  text-overflow: ellipsis;
  white-space: nowrap;

  background-color: #F8FAFC;
  border-color: #F8FAFC;
  max-width: 106px;
  height: 20px;
  padding: 1px 4px;
  line-height: 16px;
  display: inline-block;
  overflow: hidden;
}

.material-tags-edit {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  color: #0F766E;
  opacity: 0;
  transition: opacity 0.2s;

  .plv-icon {
    font-size: 14px;
  }
}

.tag-link {
  color: #0F766E;
  cursor: pointer;

  &:hover {
    opacity: 0.8;
  }
}

.status-tag {
  display: inline-block;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 2px;
  line-height: 20px;

  &.status-success {
    background: #E7F5F3;
    color: #0F766E;
  }

  &.status-preuploading {
    background: #F8FAFC;
    color: #0F766E;
  }

  &.status-error {
    background: #FFF7ED;
    color: #DC2626;
  }

  &.status-deleted,
  &.status-cancelled {
    background: #F8FAFC;
    color: #64748B;
  }
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  white-space: nowrap;

  .more-btn {
    padding: 4px;
  }
}

.footer {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 16px;
  border-top: 1px solid #F1F5F9;

  .footer-left {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 13px;
    color: #475569;
  }

  .footer-right {
    display: flex;
    justify-content: flex-end;
  }
}
.delete-referenced-footer {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
}

.delete-referenced-body {
  padding: 4px 0;
}

.delete-referenced-desc {
  margin: 0;
  font-size: 14px;
  line-height: 22px;
  color: rgba(23, 37, 84, 0.8);
}

@media (width <= 720px) {
  .material-tabs {
    overflow-x: auto;
    padding: 0 8px;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    .tab-item {
      flex: none;
      padding: 14px 18px;
      font-size: 12px;
      white-space: nowrap;
    }
  }

  .material-main {
    flex-direction: column;
    overflow: auto;
  }

  .group-sidebar {
    width: 100%;
    max-height: 220px;
    flex: none;
    border-right: 0;
    border-bottom: 1px solid #E7F5F3;

    .group-header {
      padding: 12px 14px;
    }

    .group-list {
      max-height: 148px;
    }
  }

  .material-content {
    min-height: 360px;
    padding: 12px;
    overflow: visible;
  }

  .filter-bar {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;

    .search-input {
      width: 100%;
    }

    :deep(button) {
      width: 100%;
    }
  }

  .material-list {
    overflow: auto;

    .material-table {
      min-width: 0;
    }
  }

  .action-buttons {
    flex-wrap: wrap;
  }

  .footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }
}
</style>
