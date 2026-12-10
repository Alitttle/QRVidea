<template>
  <div class="video-edit-page">
    <secure-page-panel>
      <page-section-header :title="t('video_edit.page_title')" />
      <div class="content">
        <div class="form-container">
          <plv-form
            label-position="left"
            label-width="180px"
            :model="videoInfo"
          >
            <plv-form-item :label="t('video_edit.field_title')">
              <plv-input
                v-model="videoInfo.title"
                :placeholder="t('video_edit.placeholder_title')"
              />
            </plv-form-item>
            <!-- <plv-form-item label="视频封面">
              <plv-image-upload
                v-model="videoInfo.cover"
                preview
                preview-width="83px"
                preview-height="59px"
                :data="{ vid: videoId }"
              />
            </plv-form-item> -->
            <plv-form-item
              :label="t('video_edit.field_intro')"
              class="intro_editor"
            >
              <plv-editor
                v-if="isDataLoaded"
                v-model="videoInfo.intro"
                :upload-image-action="handleUploadImageAction"
              />
            </plv-form-item>
            <plv-form-item :label="t('video_edit.field_logo')">
              <image-selector
                v-model="videoInfo.logoimage"
                style="width: 59px; height: 59px"
              />
            </plv-form-item>
            <plv-form-item :label="t('video_edit.field_initial_plays')">
              <div class="switch__input">
                <plv-switch v-model="videoInfo.enableInitialPlays" />
                <plv-input-number
                  v-model="videoInfo.initialPlays"
                  class="count-input"
                  size="small"
                />
              </div>
            </plv-form-item>
            <plv-form-item :label="t('video_edit.field_initial_likes')">
              <div class="switch__input">
                <plv-switch v-model="videoInfo.enableInitialLikes" />
                <plv-input-number
                  v-model="videoInfo.initialLikes"
                  class="count-input"
                  size="small"
                />
              </div>
            </plv-form-item>
            <plv-form-item :label="t('video_edit.field_related_doc')">
              <div class="pdf-selector">
                <div class="pdf-upload-placeholder" @click="openPdfSelector">
                  <div class="pdf-upload-icon">
                    <pwc-icon-add />
                  </div>
                </div>
                <span v-if="videoInfo.pdfTitle" class="pdf-title">
                  {{ videoInfo.pdfTitle }}
                </span>
                <cuplayer-button
                  v-if="videoInfo.pdfMaterialId"
                  class="pdf-clear-btn"
                  size="small"
                  type="normal"
                  link-btn
                  @click="clearPdfSelection"
                >
                  {{ t('video_edit.btn_clear') }}
                </cuplayer-button>
              </div>
            </plv-form-item>
          </plv-form>
          <div class="action-buttons">
            <cuplayer-button @click="save">
              {{ t('video_edit.btn_save') }}
            </cuplayer-button>
          </div>
        </div>
        <div class="preview-container">
          <video-preview-placeholder :video-id="videoId" owner-preview />
        </div>
      </div>
      <material-selector-dialog
        :value="pdfSelectorVisible"
        default-type="pdf"
        :allowed-types="['pdf']"
        :pdf-multiple="false"
        @input="pdfSelectorVisible = $event"
        @select="handlePdfSelect"
      />
    </secure-page-panel>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  Form as PlvForm,
  FormItem as PlvFormItem,
  Input as PlvInput,
  Switch as PlvSwitch,
  InputNumber as PlvInputNumber,
  Editor as PlvEditor,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { PwcIconAdd } from '@polyv/vue-components';
import {
  getVideoInfoApi,
  saveVideoConfigApi,
  uploadImageApi
} from '@/apis/secure-video';
import { getMaterialDetailApi } from '@/apis/material';
import VideoPreviewPlaceholder from './components/video-preview-placeholder.vue';
import { useRoute } from '@/hooks/use-router';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import ImageSelector from '@/components/image-selector/image-selector.vue';
import MaterialSelectorDialog from '@/pages/material/components/material-selector-dialog.vue';
import type { MaterialItem } from '@/types/material';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();
const route = useRoute();
const videoId = route.params.id;
const isDataLoaded = ref(false);
const pdfSelectorVisible = ref(false);

const videoInfo = ref({
  title: '',
  // cover: '',
  intro: '',
  logoimage: '',
  enableInitialPlays: false,
  initialPlays: 0,
  enableInitialLikes: false,
  initialLikes: 0,
  pdfMaterialId: '',
  pdfTitle: ''
});

async function handleUploadImageAction(
  files: File[],
  cb: (url: string) => void
) {
  try {
    // Do not pass vid: cover-upload with vid overwrites first_image and uses China OSS.
    const url = await uploadImageApi({
      image: files[0],
      data: {}
    });
    cb(url);
  } catch (error) {
    console.error('视频简介图片上传失败:', error);
    Toast.error(t('video_edit.toast_upload_fail'));
  }
}

onMounted(async () => {
  if (videoId) {
    try {
      const info = await getVideoInfoApi(videoId);

      // 适配新结构，info.videoInfo为后端数据，info.secureJs为js数据
      const data = info?.videoInfo;
      if (!data) {
        Toast.error(t('video_edit.toast_load_fail'));
        return;
      }
      const ext =
        data.ext && typeof data.ext === 'object' ? data.ext : ({} as any);

      videoInfo.value = {
        title: ext.title || data.title || '',
        // cover:
        //   getVideoCover(ext.coverimage) ||
        //   getVideoCover(ext.first_image) ||
        //   '',
        intro: ext.intro || '',
        logoimage: ext.logoimage || '',
        enableInitialPlays: ext.showViewersEnabled === 'Y',
        initialPlays: ext.baseviewers || 0,
        enableInitialLikes: ext.showLikesEnabled === 'Y',
        initialLikes: ext.baselikes || 0,
        pdfMaterialId: data.pdf_material_id || '',
        pdfTitle: ''
      };
      await loadPdfMaterialTitle(videoInfo.value.pdfMaterialId);
    } catch (error) {
      Toast.error(t('video_edit.toast_load_fail'));
      console.error('Failed to fetch video info:', error);
    }
  }
  isDataLoaded.value = true;
});

async function save() {
  try {
    const payload = {
      vid: videoId,
      title: videoInfo.value.title,
      // videoCoverImg: videoInfo.value.cover,
      intro: videoInfo.value.intro,
      logoImage: videoInfo.value.logoimage,
      showViewersEnabled: videoInfo.value.enableInitialPlays
        ? ('Y' as const)
        : ('N' as const),
      baseViewers: videoInfo.value.initialPlays,
      showLikesEnabled: videoInfo.value.enableInitialLikes
        ? ('Y' as const)
        : ('N' as const),
      baseLikes: videoInfo.value.initialLikes,
      pdfMaterialId: videoInfo.value.pdfMaterialId || undefined
    };
    await saveVideoConfigApi(payload);
    Toast.success(t('video_edit.toast_save_ok'));
  } catch (error) {
    Toast.error(t('video_edit.toast_save_fail'));
    console.error('保存视频配置失败:', error);
  }
}

async function loadPdfMaterialTitle(materialId?: string) {
  if (!materialId) {
    videoInfo.value.pdfTitle = '';
    return;
  }
  try {
    const material = await getMaterialDetailApi(materialId);
    if (material.type === 'pdf') {
      videoInfo.value.pdfTitle =
        material.title || material.originalFilename || '';
      return;
    }
    videoInfo.value.pdfTitle = '';
  } catch (error) {
    videoInfo.value.pdfTitle = '';
  }
}

function openPdfSelector() {
  pdfSelectorVisible.value = true;
}

function clearPdfSelection() {
  videoInfo.value.pdfMaterialId = '';
  videoInfo.value.pdfTitle = '';
}

function handlePdfSelect(material: MaterialItem | MaterialItem[]) {
  const selected = Array.isArray(material) ? material[0] : material;
  if (!selected || selected.type !== 'pdf') return;
  videoInfo.value.pdfMaterialId = selected.materialId;
  videoInfo.value.pdfTitle = selected.title || selected.originalFilename || '';
  pdfSelectorVisible.value = false;
}
</script>

<style lang="scss" scoped>
.video-edit-page {
  background-color: #F8FAFC;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;

  :deep(.secure-page-panel) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
}

.content {
  display: flex;
  justify-content: space-between;
}

.form-container {
  width: 780px;

  .count-input {
    margin-left: 16px;
  }

  .plv-form-item {
    align-items: center;
  }
}

.cover-uploader {
  display: flex;
  align-items: center;
}

.cover-preview {
  width: 83px;
  height: 59px;
  margin-right: 20px;
  border-radius: 2px;
}

.cover-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.action-buttons {
  margin-top: 20px;
  margin-left: 100px;
}

.preview-container {
  width: 278px;
  height: 575px;
  margin: 0 20px;
}

.video-preview-placeholder {
  width: 100%;
  height: 100%;
  background-color: #F1F5F9;
  background-image: url('@/assets/images/preview-phone-bg.png');
  background-size: cover;
  background-position: center;
}

.switch__input {
  display: flex;
  align-items: center;
}

.pdf-selector {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pdf-upload-placeholder {
  width: 59px;
  height: 59px;
  border: 1px dashed #E2E8F0;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color 0.3s;
  background: #F8FAFC;

  &:hover {
    border-color: #0F766E;
  }
}

.pdf-upload-icon {
  font-size: 28px;
  color: #64748B;
}

.pdf-title {
  max-width: 360px;
  color: #172554;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pdf-clear-btn {
  margin-left: 2px;
}

.intro_editor {
  :deep(.plv-form-item__content) {
    min-width: 0;
  }
}

:deep(img) {
  max-width: 100% !important;
}

:deep(p) {
  word-break: break-all;
}

@media (max-width: 900px) {
  .video-edit-page,
  .video-edit-page :deep(.secure-page-panel) {
    height: auto;
  }

  .content {
    flex-direction: column;
    gap: 24px;
  }

  .form-container {
    width: 100%;

    :deep(.plv-form-item) {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
    }

    :deep(.plv-form-item__label) {
      width: auto !important;
      flex: none;
    }

    :deep(.plv-form-item__content) {
      min-width: 0;
      margin-left: 0 !important;
    }
  }

  .action-buttons {
    margin-left: 0;
  }

  .preview-container {
    width: min(278px, 100%);
    height: auto;
    aspect-ratio: 278 / 575;
    margin: 0 auto;
  }
}
</style>
