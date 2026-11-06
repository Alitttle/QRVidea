<template>
  <pwc-popup
    v-model="dialogVisible"
    :title="popupTitle"
    width="920px"
    :show-footer-btn="false"
    @close="handlePopupClose"
  >
    <template #header-right>
      <div class="popup-header-actions">
        <pwc-button
          v-if="activeTab === 'video'"
          type="primary"
          @click="goAddVideo"
        >
          {{ t('user_video_category.add_video') }}
        </pwc-button>
        <pwc-button
          v-else-if="activeTab === 'column'"
          type="primary"
          @click="goAddColumn"
        >
          {{ t('user_video_category.add_column') }}
        </pwc-button>
        <pwc-button
          v-else-if="activeTab === 'pdf'"
          type="primary"
          @click="goAddMaterial('pdf')"
        >
          {{ t('user_video_category.add_pdf') }}
        </pwc-button>
        <pwc-button
          v-else-if="activeTab === 'audio'"
          type="primary"
          @click="goAddMaterial('audio')"
        >
          {{ t('user_video_category.add_audio') }}
        </pwc-button>
        <pwc-button
          v-else-if="activeTab === 'form'"
          type="primary"
          @click="goCreateFormTemplate"
        >
          {{ t('user_video_category.add_form') }}
        </pwc-button>
      </div>
    </template>
    <div class="add-content-body">
      <p v-if="mode === 'pick-link'" class="pick-link-hint">
        {{ pickLinkHintText }}
      </p>
      <div v-if="showContentTabsBar" class="add-content-tabs">
        <div
          class="tab-item"
          :class="{ active: activeTab === 'video' }"
          @click="activeTab = 'video'"
        >
          {{ t('user_video_category.tab_video') }}
        </div>
        <div
          v-if="effectiveShowColumnTab"
          class="tab-item"
          :class="{ active: activeTab === 'column' }"
          @click="activeTab = 'column'"
        >
          {{ t('user_video_category.tab_column') }}
        </div>
        <div
          v-if="effectiveShowMaterialTabs"
          class="tab-item"
          :class="{ active: activeTab === 'pdf' }"
          @click="activeTab = 'pdf'"
        >
          {{ t('user_video_category.tag_pdf') }}
        </div>
        <div
          v-if="effectiveShowMaterialTabs"
          class="tab-item"
          :class="{ active: activeTab === 'audio' }"
          @click="activeTab = 'audio'"
        >
          {{ t('user_video_category.tag_audio') }}
        </div>
        <div
          v-if="effectiveShowFormTab"
          class="tab-item"
          :class="{ active: activeTab === 'form' }"
          @click="activeTab = 'form'"
        >
          {{ t('user_video_category.tab_form') }}
        </div>
      </div>

      <div v-show="activeTab === 'video'" class="tab-pane-inner">
        <div class="search-row">
          <pwc-input
            v-model="videoKeyword"
            :placeholder="t('user_video_category.search_video_placeholder')"
            class="search-input"
            @enter="searchVideos"
          >
            <template #suffix>
              <span
                class="search-suffix"
                role="button"
                tabindex="0"
                @click="searchVideos"
              >
                <pwc-icon-search />
              </span>
            </template>
          </pwc-input>
        </div>
        <div v-if="videoLoading" class="loading-box">
          <pwc-loading />
          <span>{{ t('user_video_category.loading') }}</span>
        </div>
        <div v-else-if="videoRows.length === 0" class="empty-box">
          {{ t('user_video_category.empty_videos') }}
        </div>
        <div v-else class="list-box">
          <div
            v-for="row in videoRows"
            :key="row.video_pool_id"
            class="list-row"
            :class="{ 'is-disabled': isVideoExcluded(row.video_pool_id) }"
            @click="toggleVideo(row.video_pool_id)"
          >
            <pwc-radio
              v-if="mode === 'pick-link'"
              :checked="selectedVideos.includes(row.video_pool_id)"
              :radio-value="row.video_pool_id"
              :disabled="isVideoExcluded(row.video_pool_id)"
              @change="toggleVideo(row.video_pool_id, $event)"
              @click.native.stop
            />
            <pwc-checkbox
              v-else
              :checked="selectedVideos.includes(row.video_pool_id)"
              :disabled="isVideoExcluded(row.video_pool_id)"
              @change="toggleVideo(row.video_pool_id, $event)"
              @click.native.stop
            />
            <div class="thumb">
              <img :src="getVideoCover(row)" alt="" />
            </div>
            <div class="meta">
              <div class="title">{{ row.title }}</div>
              <div class="sub">{{ row.video_pool_id }}</div>
            </div>
            <div class="extra">{{ row.ext?.duration || '—' }}</div>
          </div>
        </div>
        <div v-if="videoRows.length > 0" class="pager">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="videoPageContent.pageNumber"
              :page-size.sync="videoPageContent.pageSize"
              :total-record="videoPageContent.totalItems"
              :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
              :page-sizes="[10, 20, 50]"
              @currentChange="handleVideoPaginationPageChange"
              @pageSizeChange="handleVideoPaginationSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>

      <div v-show="activeTab === 'column'" class="tab-pane-inner">
        <div class="search-row">
          <pwc-input
            v-model="columnKeyword"
            :placeholder="t('user_video_category.search_column_placeholder')"
            class="search-input"
            @enter="searchColumns"
          >
            <template #suffix>
              <span
                class="search-suffix"
                role="button"
                tabindex="0"
                @click="searchColumns"
              >
                <pwc-icon-search />
              </span>
            </template>
          </pwc-input>
        </div>
        <div v-if="columnLoading" class="loading-box">
          <pwc-loading />
          <span>{{ t('user_video_category.loading') }}</span>
        </div>
        <div v-else-if="columnRows.length === 0" class="empty-box">
          {{ t('user_video_category.empty_columns') }}
        </div>
        <div v-else class="list-box">
          <div
            v-for="row in columnRows"
            :key="row.columnId"
            class="list-row"
            :class="{ 'is-disabled': isColumnExcluded(Number(row.columnId)) }"
            @click="toggleColumn(Number(row.columnId))"
          >
            <pwc-radio
              v-if="mode === 'pick-link'"
              :checked="selectedColumns.includes(Number(row.columnId))"
              :radio-value="String(row.columnId)"
              :disabled="isColumnExcluded(Number(row.columnId))"
              @change="toggleColumn(Number(row.columnId), $event)"
              @click.native.stop
            />
            <pwc-checkbox
              v-else
              :checked="selectedColumns.includes(Number(row.columnId))"
              :disabled="isColumnExcluded(Number(row.columnId))"
              @change="toggleColumn(Number(row.columnId), $event)"
              @click.native.stop
            />
            <div class="thumb column-thumb">
              <img v-if="row.coverUrl" :src="row.coverUrl" alt="" />
            </div>
            <div class="meta">
              <div class="title">{{ row.columnName }}</div>
              <div class="sub">
                {{
                  t('user_video_category.unit_video_count', {
                    count: row.videoCount ?? 0
                  })
                }}
              </div>
            </div>
            <div class="tag-column">
              {{ t('user_video_category.tab_column') }}
            </div>
          </div>
        </div>
        <div v-if="columnRows.length > 0" class="pager">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="columnPageContent.pageNumber"
              :page-size.sync="columnPageContent.pageSize"
              :total-record="columnPageContent.totalItems"
              :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
              :page-sizes="[10, 20, 50]"
              @currentChange="handleColumnPaginationPageChange"
              @pageSizeChange="handleColumnPaginationSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>

      <div
        v-show="
          effectiveShowMaterialTabs &&
          (activeTab === 'pdf' || activeTab === 'audio')
        "
        class="tab-pane-inner"
      >
        <div class="search-row">
          <pwc-input
            v-model="materialKeyword"
            :placeholder="materialSearchPlaceholder"
            class="search-input"
            @enter="searchMaterials"
          >
            <template #suffix>
              <span
                class="search-suffix"
                role="button"
                tabindex="0"
                @click="searchMaterials"
              >
                <pwc-icon-search />
              </span>
            </template>
          </pwc-input>
        </div>
        <div v-if="materialLoading" class="loading-box">
          <pwc-loading />
          <span>{{ t('user_video_category.loading') }}</span>
        </div>
        <div v-else-if="materialRows.length === 0" class="empty-box">
          {{
            activeTab === 'pdf'
              ? t('user_video_category.empty_pdf_materials')
              : t('user_video_category.empty_audio_materials')
          }}
        </div>
        <div v-else class="list-box">
          <div
            v-for="row in materialRows"
            :key="row.materialId"
            class="list-row"
            :class="{ 'is-disabled': !row.fileUrl }"
            @click="toggleMaterial(row)"
          >
            <pwc-radio
              :checked="selectedMaterialId === row.materialId"
              :radio-value="row.materialId"
              :disabled="!row.fileUrl"
              @change="toggleMaterial(row, $event)"
              @click.native.stop
            />
            <div class="meta">
              <div class="title">{{ row.title || row.originalFilename }}</div>
              <div class="sub">{{ row.materialId }}</div>
            </div>
            <div class="tag-column">
              {{
                activeTab === 'pdf'
                  ? t('user_video_category.tag_pdf')
                  : t('user_video_category.tag_audio')
              }}
            </div>
          </div>
        </div>
        <div v-if="materialRows.length > 0" class="pager">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="materialPageContent.pageNumber"
              :page-size.sync="materialPageContent.pageSize"
              :total-record="materialPageContent.totalItems"
              :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
              :page-sizes="[10, 20, 50]"
              @currentChange="handleMaterialPaginationPageChange"
              @pageSizeChange="handleMaterialPaginationSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>

      <div
        v-show="effectiveShowFormTab && activeTab === 'form'"
        class="tab-pane-inner"
      >
        <div class="search-row">
          <pwc-input
            v-model="formKeyword"
            :placeholder="t('user_video_category.search_form_placeholder')"
            class="search-input"
            @enter="searchFormTemplates"
          >
            <template #suffix>
              <span
                class="search-suffix"
                role="button"
                tabindex="0"
                @click="searchFormTemplates"
              >
                <pwc-icon-search />
              </span>
            </template>
          </pwc-input>
        </div>
        <div v-if="formLoading" class="loading-box">
          <pwc-loading />
          <span>{{ t('user_video_category.loading') }}</span>
        </div>
        <div v-else-if="formRows.length === 0" class="empty-box">
          {{ t('user_video_category.empty_forms') }}
        </div>
        <div v-else class="list-box">
          <div
            v-for="row in formRows"
            :key="row.id"
            class="list-row"
            @click="toggleFormTemplate(row)"
          >
            <pwc-radio
              :checked="selectedFormId === String(row.id)"
              :radio-value="String(row.id)"
              @change="toggleFormTemplate(row, $event)"
              @click.native.stop
            />
            <div class="meta">
              <div class="title">{{ row.name }}</div>
              <div class="sub">
                {{
                  t('user_video_category.unit_field_submit', {
                    count: row.fields?.length ?? 0,
                    submitCount: row.submitCount ?? 0
                  })
                }}
              </div>
            </div>
          </div>
        </div>
        <div v-if="formRows.length > 0" class="pager">
          <plv-config-provider :locale="polyvPaginationLocale">
            <plv-pagination
              v-model="formPageContent.pageNumber"
              :page-size.sync="formPageContent.pageSize"
              :total-record="formPageContent.totalItems"
              :layout="['prev', 'pager', 'next', 'sizes', 'jumper']"
              :page-sizes="[10, 20, 50]"
              @currentChange="handleFormPaginationPageChange"
              @pageSizeChange="handleFormPaginationSizeChange"
            />
          </plv-config-provider>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <pwc-button
          type="ordinary"
          :loading="footerBusy"
          :disabled="footerBusy"
          @click="close"
        >
          {{ t('user_video_category.cancel') }}
        </pwc-button>
        <pwc-button
          v-if="mode === 'pick-link'"
          type="ordinary"
          :loading="footerBusy"
          :disabled="footerBusy"
          @click="clearPickLinkSelection"
        >
          {{ t('user_video_category.btn_clear') }}
        </pwc-button>
        <pwc-button
          type="primary"
          :loading="footerBusy"
          :disabled="footerBusy || !canSubmit"
          @click="submit"
        >
          {{ t('user_video_category.confirm') }}
        </pwc-button>
      </div>
    </template>
  </pwc-popup>
</template>

<script lang="ts" setup>
import { computed, ref, watch, withDefaults } from 'vue';
import {
  ConfigProvider as PlvConfigProvider,
  Pagination as PlvPagination
} from '@polyv/polyv-ui/lib-admin';
import {
  PwcButton,
  PwcCheckbox,
  PwcIconSearch,
  PwcInput,
  PwcLoading,
  PwcPopup,
  PwcRadio,
  useToast,
  type PageContent
} from '@polyv/vue-components';
import { getVideoListApi } from '@/apis/secure-video';
import {
  getVideoColumnListApi,
  type VideoColumnItem
} from '@/apis/video-column';
import {
  getFormTemplateListApi,
  getFormTemplateDetailApi
} from '@/apis/column-form-template';
import type { GetVideoListItem } from '@/types/secure-video';
import type { FormTemplate } from '@/types/column-form-template';
import { getVideoCover, getVideoId } from '@/tools/common';
import {
  addUserCategoryVideosBatchApi,
  addUserCategoryColumnsBatchApi
} from '@/apis/user-video-category';
import { getMaterialListApi } from '@/apis/material';
import { useRouter } from '@/hooks/use-router';
import type { MaterialItem, MaterialType } from '@/types/material';
import { useI18n } from '@/intl/i18n';
import { usePolyvPaginationLocaleFromVideoSelectKeys } from '@/hooks/use-polyv-pagination-locale';

export type AddContentPickLinkPayload =
  | { type: 'video'; videoPoolId: string }
  | { type: 'column'; rid: string }
  | {
      type: 'material';
      materialType: 'pdf' | 'audio';
      materialId: string;
      url: string;
    }
  | {
      type: 'viewer-form';
      templateId: number;
      templateName: string;
      schema: string;
    };

export type AddContentPickVideosPayload = {
  type: 'videos';
  videoPoolIds: string[];
};

/** 使用 `categoryId?: number`（不用 `| null`），避免 Vue 2 将 `null` 当作 prop 类型构造器导致控制台告警 */
const props = withDefaults(
  defineProps<{
    visible: boolean;
    /** 未选中分类时不要传或传 `undefined`，勿传 `null` */
    categoryId?: number;
    excludedVideoIds?: string[];
    excludedColumnIds?: number[];
    /** add-to-category：批量加入分类；pick-link：仅选择一项并 emit pick */
    mode?: 'add-to-category' | 'pick-link' | 'pick-videos';
    /** 覆盖弹窗标题；不传则按 mode 使用默认文案 */
    dialogTitle?: string;
    /** 是否显示「信息采集」Tab；内容分类等场景可设为 false */
    showFormTab?: boolean;
    /** 是否显示 PDF / 音频（素材库）Tab；内容分类添加内容时仅视频+专栏可设为 false */
    showMaterialTabs?: boolean;
    /** 是否显示「专栏」Tab */
    showColumnTab?: boolean;
  }>(),
  {
    categoryId: undefined,
    excludedVideoIds: () => [],
    excludedColumnIds: () => [],
    mode: 'add-to-category',
    dialogTitle: undefined,
    showFormTab: true,
    showMaterialTabs: true,
    showColumnTab: true
  }
);

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'success'): void;
  (e: 'pick', payload: AddContentPickLinkPayload): void;
  (e: 'pick-videos', payload: AddContentPickVideosPayload): void;
}>();

const { t } = useI18n();
const { polyvPaginationLocale } = usePolyvPaginationLocaleFromVideoSelectKeys();

/** 专栏编辑等场景：仅批量选安全视频，不展示专栏 / 素材库 PDF·音频 / 表单 */
const isPickVideosMode = computed(() => props.mode === 'pick-videos');

const effectiveShowMaterialTabs = computed(
  () => props.showMaterialTabs && !isPickVideosMode.value
);
const effectiveShowFormTab = computed(
  () => props.showFormTab && !isPickVideosMode.value
);
const effectiveShowColumnTab = computed(
  () => props.showColumnTab && !isPickVideosMode.value
);

/** pick-videos 仅一种内容，不展示 Tab 条 */
const showContentTabsBar = computed(() => !isPickVideosMode.value);

const popupTitle = computed(() => {
  if (props.dialogTitle) return props.dialogTitle;
  return props.mode === 'pick-link'
    ? t('user_video_category.pick_link_title')
    : t('user_video_category.add_content_title');
});

const pickLinkHintText = computed(() => {
  if (!props.showMaterialTabs && !props.showFormTab) {
    return t('user_video_category.pick_link_hint_no_form');
  }
  if (!props.showMaterialTabs && props.showFormTab) {
    return t('user_video_category.pick_link_hint_with_form');
  }
  if (props.showMaterialTabs && !props.showFormTab) {
    return t('user_video_category.pick_link_hint_material_no_form');
  }
  return t('user_video_category.pick_link_hint_material_with_form');
});

const { toast } = useToast();
const router = useRouter();

const dialogVisible = computed({
  get: () => props.visible,
  set: (v: boolean) => emit('update:visible', v)
});

const activeTab = ref<'video' | 'column' | 'pdf' | 'audio' | 'form'>('video');

const materialSearchPlaceholder = computed(() =>
  activeTab.value === 'pdf'
    ? t('user_video_category.search_pdf_placeholder')
    : t('user_video_category.search_audio_placeholder')
);

function handlePopupClose() {
  emit('update:visible', false);
}

function goAddVideo() {
  emit('update:visible', false);
  const { href } = router.resolve('/secure/upload');
  window.open(href, '_blank', 'noopener,noreferrer');
}

function goAddColumn() {
  emit('update:visible', false);
  const { href } = router.resolve('/secure/video-column/create');
  window.open(href, '_blank', 'noopener,noreferrer');
}

function goAddMaterial(type: Extract<MaterialType, 'pdf' | 'audio'>) {
  emit('update:visible', false);
  const { href } = router.resolve({
    path: '/secure/material',
    query: { type }
  });
  window.open(href, '_blank', 'noopener,noreferrer');
}

function goCreateFormTemplate() {
  const { href } = router.resolve({
    path: '/secure/user-messages/create'
  });
  window.open(href, '_blank', 'noopener,noreferrer');
}

const videoKeyword = ref('');
const videoPageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});
const videoRows = ref<GetVideoListItem[]>([]);
const videoLoading = ref(false);
const selectedVideos = ref<string[]>([]);

const columnKeyword = ref('');
const columnPageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});
const allPublishedColumns = ref<VideoColumnItem[]>([]);
const columnLoading = ref(false);
const selectedColumns = ref<number[]>([]);

const formKeyword = ref('');
const formPageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});
const formRows = ref<FormTemplate[]>([]);
const formLoading = ref(false);
const selectedFormId = ref('');

const materialKeyword = ref('');
const materialPageContent = ref<PageContent>({
  pageNumber: 1,
  pageSize: 10,
  totalItems: 0,
  totalPages: 0,
  contents: []
});
const materialRows = ref<MaterialItem[]>([]);
const materialLoading = ref(false);
const selectedMaterialId = ref('');

const columnRows = computed(() => {
  const pc = columnPageContent.value;
  const start = (pc.pageNumber - 1) * pc.pageSize;
  return allPublishedColumns.value.slice(start, start + pc.pageSize);
});

const pickLinkSelectionValid = computed(() => {
  const oneVideo =
    selectedVideos.value.length === 1 &&
    selectedColumns.value.length === 0 &&
    !selectedFormId.value;
  const oneColumn =
    selectedColumns.value.length === 1 &&
    selectedVideos.value.length === 0 &&
    !selectedFormId.value;
  const oneForm =
    props.showFormTab &&
    Boolean(selectedFormId.value) &&
    selectedVideos.value.length === 0 &&
    selectedColumns.value.length === 0;
  const oneMaterial =
    props.showMaterialTabs &&
    Boolean(selectedMaterialId.value) &&
    selectedVideos.value.length === 0 &&
    selectedColumns.value.length === 0 &&
    !selectedFormId.value;
  return oneVideo || oneColumn || oneForm || oneMaterial;
});

const canSubmit = computed(() => {
  if (props.mode === 'pick-link') {
    return pickLinkSelectionValid.value;
  }
  if (props.mode === 'pick-videos') {
    return selectedVideos.value.length > 0;
  }
  return (
    selectedVideos.value.length + selectedColumns.value.length > 0 &&
    props.categoryId != null
  );
});

/** 底部按钮：点击确定/取消后立即 loading，避免重复提交 */
const footerBusy = ref(false);

function close() {
  footerBusy.value = true;
  emit('update:visible', false);
}

function clearPickLinkSelection() {
  selectedVideos.value = [];
  selectedColumns.value = [];
  selectedFormId.value = '';
  selectedMaterialId.value = '';
}

function toggleFormTemplate(row: FormTemplate, checked?: boolean) {
  if (props.mode !== 'pick-link') return;
  selectedVideos.value = [];
  selectedColumns.value = [];
  selectedMaterialId.value = '';
  const id = String(row.id);
  if (typeof checked === 'boolean') {
    selectedFormId.value = checked ? id : '';
  } else {
    selectedFormId.value = selectedFormId.value === id ? '' : id;
  }
}

function toggleMaterial(row: MaterialItem, checked?: boolean) {
  if (props.mode !== 'pick-link' || !row.fileUrl) return;
  selectedVideos.value = [];
  selectedColumns.value = [];
  selectedFormId.value = '';
  if (typeof checked === 'boolean') {
    selectedMaterialId.value = checked ? row.materialId : '';
  } else {
    selectedMaterialId.value =
      selectedMaterialId.value === row.materialId ? '' : row.materialId;
  }
}

async function loadMaterials() {
  if (activeTab.value !== 'pdf' && activeTab.value !== 'audio') {
    return;
  }
  materialLoading.value = true;
  try {
    const mc = materialPageContent.value;
    const res = await getMaterialListApi({
      type: activeTab.value,
      keyword: materialKeyword.value.trim() || undefined,
      page: mc.pageNumber,
      pageSize: mc.pageSize
    });
    materialRows.value = res.list || [];
    const total = res.total || 0;
    materialPageContent.value = {
      ...mc,
      totalItems: total,
      totalPages: Math.max(1, Math.ceil(total / mc.pageSize))
    };
  } catch {
    materialRows.value = [];
    materialPageContent.value = {
      ...materialPageContent.value,
      totalItems: 0,
      totalPages: 0
    };
  } finally {
    materialLoading.value = false;
  }
}

function searchMaterials() {
  materialPageContent.value = {
    ...materialPageContent.value,
    pageNumber: 1
  };
  loadMaterials();
}

function handleMaterialPaginationPageChange() {
  loadMaterials();
}

function handleMaterialPaginationSizeChange(size: number) {
  materialPageContent.value.pageSize = size;
  materialPageContent.value.pageNumber = 1;
  loadMaterials();
}

function handleColumnPaginationPageChange() {
  handleColumnPageChange({ ...columnPageContent.value });
}

function handleColumnPaginationSizeChange(size: number) {
  columnPageContent.value.pageSize = size;
  columnPageContent.value.pageNumber = 1;
  handleColumnPageChange({ ...columnPageContent.value });
}

async function emitPickLinkPayload() {
  if (selectedVideos.value.length === 1) {
    emit('pick', {
      type: 'video',
      videoPoolId: selectedVideos.value[0]
    });
    return;
  }
  if (selectedColumns.value.length === 1) {
    const selectedColumnId = selectedColumns.value[0];
    const selectedRow = allPublishedColumns.value.find(
      (row) => Number(row.columnId) === selectedColumnId
    );
    if (selectedRow?.rid) {
      emit('pick', {
        type: 'column',
        rid: selectedRow.rid
      });
    }
    return;
  }
  if (props.showMaterialTabs && selectedMaterialId.value) {
    const selected = materialRows.value.find(
      (row) => row.materialId === selectedMaterialId.value
    );
    if (selected?.fileUrl) {
      emit('pick', {
        type: 'material',
        materialType: selected.type === 'pdf' ? 'pdf' : 'audio',
        materialId: selected.materialId,
        url: selected.fileUrl
      });
      return;
    }
  }
  if (!selectedFormId.value || !props.showFormTab) return;
  const { template } = await getFormTemplateDetailApi(
    Number(selectedFormId.value)
  );
  const schema = encodeURIComponent(
    JSON.stringify({ fields: template.fields || [] })
  );
  emit('pick', {
    type: 'viewer-form',
    templateId: template.id,
    templateName: (
      template.name || t('user_video_category.default_form_name')
    ).trim(),
    schema
  });
}

async function loadFormTemplates() {
  formLoading.value = true;
  try {
    const fc = formPageContent.value;
    const res = await getFormTemplateListApi({
      page: fc.pageNumber,
      pageSize: fc.pageSize,
      keyword: formKeyword.value.trim() || undefined
    });
    formRows.value = res.list || [];
    const total = res.total || 0;
    formPageContent.value = {
      ...fc,
      totalItems: total,
      totalPages: Math.max(1, Math.ceil(total / fc.pageSize))
    };
  } catch {
    formRows.value = [];
    formPageContent.value = {
      ...formPageContent.value,
      totalItems: 0,
      totalPages: 0
    };
  } finally {
    formLoading.value = false;
  }
}

function searchFormTemplates() {
  formPageContent.value = {
    ...formPageContent.value,
    pageNumber: 1
  };
  loadFormTemplates();
}

function handleFormPaginationPageChange() {
  loadFormTemplates();
}

function handleFormPaginationSizeChange(size: number) {
  formPageContent.value.pageSize = size;
  formPageContent.value.pageNumber = 1;
  loadFormTemplates();
}

/** 与列表中 `getVideoId(r.video_pool_id)` 一致，避免分类里存的 id 与列表展示 id 格式不同导致无法匹配 */
function isVideoExcluded(id: string) {
  if (!id) {
    return false;
  }
  const normalized = getVideoId(id);
  return props.excludedVideoIds.some((ex) => {
    if (ex == null || ex === '') {
      return false;
    }
    return getVideoId(String(ex)) === normalized;
  });
}

function isColumnExcluded(id: number) {
  const n = Number(id);
  return props.excludedColumnIds.some((ex) => Number(ex) === n);
}

function toggleVideo(id: string, checked?: boolean) {
  if (isVideoExcluded(id)) {
    return;
  }
  if (props.mode === 'pick-link') {
    selectedColumns.value = [];
    selectedFormId.value = '';
    selectedMaterialId.value = '';
    if (typeof checked === 'boolean') {
      selectedVideos.value = checked ? [id] : [];
    } else {
      const cur = selectedVideos.value[0];
      selectedVideos.value = cur === id ? [] : [id];
    }
    return;
  }
  const set = new Set(selectedVideos.value);
  if (typeof checked === 'boolean') {
    if (checked) {
      set.add(id);
    } else {
      set.delete(id);
    }
  } else {
    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
  }
  selectedVideos.value = [...set];
}

function toggleColumn(id: number, checked?: boolean) {
  if (isColumnExcluded(id)) {
    return;
  }
  if (props.mode === 'pick-link') {
    selectedVideos.value = [];
    selectedFormId.value = '';
    selectedMaterialId.value = '';
    if (typeof checked === 'boolean') {
      selectedColumns.value = checked ? [id] : [];
    } else {
      const cur = selectedColumns.value[0];
      selectedColumns.value = cur === id ? [] : [id];
    }
    return;
  }
  const set = new Set(selectedColumns.value);
  if (typeof checked === 'boolean') {
    if (checked) {
      set.add(id);
    } else {
      set.delete(id);
    }
  } else {
    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
  }
  selectedColumns.value = [...set];
}

async function loadVideos() {
  videoLoading.value = true;
  try {
    const vc = videoPageContent.value;
    const res = await getVideoListApi({
      page: vc.pageNumber,
      size: vc.pageSize,
      keyword: videoKeyword.value || undefined,
      excludedDeleted: true
    });
    videoRows.value = (res.list || []).map((r) => ({
      ...r,
      video_pool_id: getVideoId(r.video_pool_id)
    }));
    const total = res.total || 0;
    videoPageContent.value = {
      ...vc,
      totalItems: total,
      totalPages: Math.max(1, Math.ceil(total / vc.pageSize))
    };
  } catch {
    videoRows.value = [];
    videoPageContent.value = {
      ...videoPageContent.value,
      totalItems: 0,
      totalPages: 0
    };
  } finally {
    videoLoading.value = false;
  }
}

async function loadColumns() {
  columnLoading.value = true;
  try {
    const res = await getVideoColumnListApi({
      page: 1,
      pageSize: 500,
      keyword: columnKeyword.value || undefined
    });
    allPublishedColumns.value = (res.list || []).filter(
      (c) => c.shelfStatus === 1
    );
    const cc = columnPageContent.value;
    const total = allPublishedColumns.value.length;
    const totalPages = Math.max(1, Math.ceil(total / cc.pageSize));
    const pageNumber = Math.min(cc.pageNumber, totalPages);
    columnPageContent.value = {
      ...cc,
      pageNumber,
      totalItems: total,
      totalPages
    };
  } catch {
    allPublishedColumns.value = [];
    columnPageContent.value = {
      ...columnPageContent.value,
      totalItems: 0,
      totalPages: 0,
      pageNumber: 1
    };
  } finally {
    columnLoading.value = false;
  }
}

function searchVideos() {
  videoPageContent.value = {
    ...videoPageContent.value,
    pageNumber: 1
  };
  loadVideos();
}

function handleVideoPaginationPageChange() {
  loadVideos();
}

function handleVideoPaginationSizeChange(size: number) {
  videoPageContent.value.pageSize = size;
  videoPageContent.value.pageNumber = 1;
  loadVideos();
}

function searchColumns() {
  columnPageContent.value = {
    ...columnPageContent.value,
    pageNumber: 1
  };
  loadColumns();
}

/** 专栏列表前端分页：同步总数与页码（接口一次拉全量后本地切片） */
function handleColumnPageChange(value: PageContent) {
  const total = allPublishedColumns.value.length;
  const totalPages = Math.max(1, Math.ceil(total / value.pageSize));
  columnPageContent.value = {
    ...value,
    pageNumber: Math.min(value.pageNumber, totalPages),
    totalItems: total,
    totalPages
  };
}

async function submit() {
  if (!canSubmit.value) {
    return;
  }
  if (props.mode === 'pick-videos') {
    footerBusy.value = true;
    try {
      emit('pick-videos', {
        type: 'videos',
        videoPoolIds: [...new Set(selectedVideos.value)]
      });
      emit('update:visible', false);
    } finally {
      footerBusy.value = false;
    }
    return;
  }
  if (props.mode === 'pick-link') {
    footerBusy.value = true;
    try {
      await emitPickLinkPayload();
      emit('update:visible', false);
    } finally {
      footerBusy.value = false;
    }
    return;
  }
  if (props.categoryId == null) {
    return;
  }
  footerBusy.value = true;
  const videoPoolIds = [...new Set(selectedVideos.value)];
  const columnIds = [...new Set(selectedColumns.value)];

  try {
    let videoItemsLen = 0;
    let columnItemsLen = 0;
    const failed: string[] = [];

    if (videoPoolIds.length) {
      const res = await addUserCategoryVideosBatchApi({
        categoryId: props.categoryId,
        videoPoolIds
      });
      videoItemsLen = res.items?.length ?? 0;
      for (const f of res.failed ?? []) {
        failed.push(`${f.videoPoolId}: ${f.message}`);
      }
    }

    if (columnIds.length) {
      const res = await addUserCategoryColumnsBatchApi({
        categoryId: props.categoryId,
        columnIds
      });
      columnItemsLen = res.items?.length ?? 0;
      for (const f of res.failed ?? []) {
        const id = f.columnId != null ? String(f.columnId) : '—';
        failed.push(`${id}: ${f.message}`);
      }
    }

    const okCount = videoItemsLen + columnItemsLen;
    if (okCount > 0 && failed.length === 0) {
      toast.success(t('user_video_category.toast_add_success'));
      emit('success');
      emit('update:visible', false);
    } else if (okCount > 0 && failed.length > 0) {
      const sep = t('user_video_category.punctuation_semicolon');
      const more =
        failed.length > 3 ? t('user_video_category.punctuation_ellipsis') : '';
      toast.warning(
        t('user_video_category.toast_add_partial', {
          okCount,
          failedCount: failed.length,
          failedPreview: failed.slice(0, 3).join(sep),
          more
        })
      );
      emit('success');
      emit('update:visible', false);
    } else if (failed.length > 0) {
      const sep = t('user_video_category.punctuation_semicolon');
      const more =
        failed.length > 3 ? t('user_video_category.punctuation_ellipsis') : '';
      toast.error(
        t('user_video_category.toast_add_all_failed', {
          failedPreview: failed.slice(0, 3).join(sep),
          more
        })
      );
    }
  } catch {
    // Toast from request plugin
  } finally {
    footerBusy.value = false;
  }
}

watch(
  () => props.showFormTab,
  (show) => {
    if (!show) {
      if (activeTab.value === 'form') {
        activeTab.value = 'video';
      }
      selectedFormId.value = '';
    }
  }
);

watch(
  () => props.showMaterialTabs,
  (show) => {
    if (!show) {
      if (activeTab.value === 'pdf' || activeTab.value === 'audio') {
        activeTab.value = 'video';
      }
      selectedMaterialId.value = '';
    }
  }
);

watch(
  () => props.showColumnTab,
  (show) => {
    if (!show && activeTab.value === 'column') {
      activeTab.value = 'video';
      selectedColumns.value = [];
    }
  }
);

watch(
  () => props.visible,
  (v) => {
    if (!v) {
      footerBusy.value = false;
      return;
    }
    footerBusy.value = false;
    activeTab.value = 'video';
    selectedVideos.value = [];
    selectedColumns.value = [];
    selectedFormId.value = '';
    selectedMaterialId.value = '';
    formKeyword.value = '';
    formPageContent.value = {
      pageNumber: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 0,
      contents: []
    };
    formRows.value = [];
    materialKeyword.value = '';
    materialPageContent.value = {
      pageNumber: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 0,
      contents: []
    };
    materialRows.value = [];
    videoKeyword.value = '';
    videoPageContent.value = {
      pageNumber: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 0,
      contents: []
    };
    columnKeyword.value = '';
    columnPageContent.value = {
      pageNumber: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 0,
      contents: []
    };
    allPublishedColumns.value = [];
    loadVideos();
  }
);

watch(activeTab, (tab) => {
  if (tab === 'column' && props.visible) {
    loadColumns();
  }
  if (
    effectiveShowMaterialTabs.value &&
    (tab === 'pdf' || tab === 'audio') &&
    props.visible
  ) {
    selectedFormId.value = '';
    selectedColumns.value = [];
    selectedVideos.value = [];
    materialKeyword.value = '';
    materialPageContent.value = {
      ...materialPageContent.value,
      pageNumber: 1
    };
    loadMaterials();
  }
  if (tab === 'form' && props.visible) {
    loadFormTemplates();
  }
});
</script>

<style lang="scss" scoped>
.pick-link-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: #64748B;
  line-height: 1.5;
}

.popup-header-actions {
  display: flex;
  align-items: center;
  margin-right: 8px;
}

.add-content-body {
  min-height: 400px;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.add-content-tabs {
  display: flex;
  margin: 0 0 12px;
  padding: 0;
  border-bottom: 1px solid #F1F5F9;

  .tab-item {
    padding: 10px 20px;
    cursor: pointer;
    font-size: 14px;
    color: #64748B;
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

.search-suffix {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  color: #64748B;

  &:hover {
    color: #0F766E;
  }
}

.tab-pane-inner {
  min-height: 360px;
  min-width: 0;
}

.search-row {
  margin-bottom: 12px;
}

.search-input {
  width: 100%;
  max-width: 360px;
}

.loading-box,
.empty-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 48px 0;
  color: #64748B;
}

.list-box {
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  overflow: hidden;
}

.list-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-bottom: 1px solid #F1F5F9;
  cursor: pointer;

  &:last-child {
    border-bottom: none;
  }

  &.is-disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.thumb {
  width: 72px;
  height: 40px;
  border-radius: 4px;
  overflow: hidden;
  background: #F8FAFC;
  flex-shrink: 0;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.column-thumb {
  width: 56px;
  height: 56px;
}

.meta {
  flex: 1;
  min-width: 0;
}

.title {
  font-size: 14px;
  color: #172554;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sub {
  font-size: 12px;
  color: #64748B;
  margin-top: 4px;
}

.extra {
  font-size: 12px;
  color: #475569;
  flex-shrink: 0;
}

.tag-column {
  font-size: 12px;
  color: #0F766E;
  flex-shrink: 0;
}

.pager {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
  min-width: 0;

  :deep(.pwc-pagination),
  :deep(.plv-pagination) {
    max-width: 100%;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
