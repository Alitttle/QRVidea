<template>
  <main-container class="main-container">
    <div class="title">{{ t('video_upload.page_title') }}</div>
    <div class="upload-container">
      <div class="upload-options">
        <div class="option-item">
          <span class="label">
            {{ t('video_upload.label_video_directory') }}
          </span>
          <div class="option-controls">
            <cuplayer-button
              class="upload-category-button"
              type="operate"
              @click="selectCategoryVisible = true"
            >
              {{ displayCategoryLabel }}
            </cuplayer-button>
            <span class="option-action" @click="resetSelect">
              {{ t('video_upload.btn_clear') }}
            </span>
          </div>
        </div>
        <div class="option-item">
          <span class="label">
            {{ t('video_upload.label_courseware_opt') }}
          </span>
          <div class="option-controls">
            <plv-radio-group v-model="luping" size="small">
              <plv-radio :value="false">
                {{ t('video_upload.radio_off') }}
              </plv-radio>
              <plv-radio :value="true">
                {{ t('video_upload.radio_on') }}
              </plv-radio>
            </plv-radio-group>
            <span v-if="lupingDocUrl" class="option-action" @click="openLupingExplain">
              {{ t('video_upload.link_explain') }}
            </span>
          </div>
        </div>
        <div class="option-item option-item--top">
          <span class="label">{{ t('video_upload.label_watermark') }}</span>
          <div class="option-content">
            <span class="option-link" @click="goToWatermarkSetting">
              {{ t('video_upload.link_go_settings') }}
            </span>
            <div v-if="watermarkInfo" class="option-meta">
              <template v-if="watermarkInfo.show === '0'">
                {{ t('video_upload.no_watermark') }}
              </template>
              <template v-else>
                <span class="option-meta-text">{{ watermarkInfo.desc }}</span>
                <div v-if="watermarkInfo.url" class="watermark-preview">
                  <img
                    :src="watermarkInfo.url"
                    :alt="t('video_upload.watermark_preview_alt')"
                  />
                </div>
              </template>
            </div>
          </div>
        </div>
        <div class="option-item option-item--top">
          <span class="label">{{ t('video_upload.label_anti_record') }}</span>
          <div class="option-content">
            <span class="option-link" @click="openAntiRecordDialog">
              {{
                antiRecordConfigured
                  ? t('video_upload.anti_record_configured')
                  : t('video_upload.link_go_settings')
              }}
            </span>
            <div v-if="antiRecordConfigured" class="option-meta">
              {{
                antiRecordExt.marqueeEnabled === 'Y'
                  ? t('video_upload.anti_record_marquee_on')
                  : antiRecordExt.watermarkEnabled === 'Y'
                    ? t('video_upload.anti_record_watermark_on')
                    : t('video_upload.anti_record_off')
              }}
            </div>
            <p class="option-tip">
              {{ t('video_upload.anti_record_enqueue_tip') }}
            </p>
          </div>
        </div>
      </div>
      <div class="upload-right-panel">
        <div v-if="showWarningBanner" class="warning-banner">
          <div class="warning-content">
            <svg
              class="warning-icon"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle cx="8" cy="8" r="7.5" stroke="#C2410C" stroke-width="1" />
              <path
                d="M8 4.5V8M8 11.5H8.01"
                stroke="#C2410C"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
            <span class="warning-text">
              {{ t('video_upload.warning_text') }}
            </span>
          </div>
          <button class="warning-close-btn" @click="closeWarningBanner">
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M1 1L13 13M13 1L1 13"
                stroke="#475569"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
        <cuplayer-upload-video
          ref="uploadRef"
          type="upload"
          :luping="luping"
          :cata-id="videoCategory"
          :category-name="displayCategoryLabel"
          :anti-record-ext="antiRecordExt"
          :need-click="true"
          :need-dragenter="true"
          :can-upload-more="true"
        />
        <div class="upload-tips">
          <p>{{ uploadLimitTip }}</p>
          <p>{{ t('video_upload.tip2_no_doc') }}</p>
          <p>{{ t('video_upload.tip3') }}</p>
        </div>
      </div>
    </div>
    <div class="title">{{ t('video_upload.section_upload_list') }}</div>
    <div class="upload-list-container">
      <div v-if="uploadFiles.length > 0" class="upload-list-header">
        <div class="progress-info">
          <cuplayer-progress :percentage="totalProgress" :status="uploadStatus" :show-text="true" />
        </div>
        <div class="actions">
          <span
            v-if="totalProgress > 0 && totalProgress < 100"
            class="action-btn pause-all"
            @click="pauseAll"
          >
            {{ t('video_upload.pause_all') }}
          </span>
          <span
            v-if="totalProgress > 0 && totalProgress < 100"
            class="action-btn cancel-all"
            @click="cancelAll"
          >
            {{ t('video_upload.cancel_all') }}
          </span>
        </div>
      </div>
      <div class="upload-list-table">
        <div class="table-header">
          <div class="col col-name">{{ t('video_upload.col_name') }}</div>
          <div class="col col-format">{{ t('video_upload.col_format') }}</div>
          <div class="col col-size">{{ t('video_upload.col_size') }}</div>
          <div class="col col-category">
            {{ t('video_upload.col_category') }}
          </div>
          <div class="col col-progress">
            {{ t('video_upload.col_progress') }}
          </div>
          <div class="col col-actions">{{ t('video_upload.col_actions') }}</div>
        </div>
        <div class="table-body">
          <div v-for="file in uploadFiles" :key="file.id" class="table-row">
            <div class="col col-name">{{ file.name }}</div>
            <div class="col col-format">{{ file.format }}</div>
            <div class="col col-size">{{ file.size }}</div>
            <div class="col col-category">{{ file.category }}</div>
            <div class="col col-progress">
              <cuplayer-progress
                :percentage="file.progress"
                :status="file.status"
                :show-text="true"
              />
            </div>
            <div class="col col-actions">
              <span
                v-if="file.status === 'uploading'"
                class="action-btn"
                @click="pause(file.videoPoolId)"
              >
                {{ t('video_upload.btn_pause') }}
              </span>
              <span
                v-if="file.status === 'paused'"
                class="action-btn"
                @click="resume(file.videoPoolId)"
              >
                {{ t('video_upload.btn_resume') }}
              </span>
              <span
                v-if="file.status === 'uploading' || file.status === 'paused'"
                class="action-btn"
                @click="cancel(file.videoPoolId)"
              >
                {{ t('video_upload.btn_cancel') }}
              </span>
              <span v-if="file.status === 'done'" class="action-btn" @click="editVideoInfo(file)">
                {{ t('video_upload.btn_edit') }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- 弹窗选择移动视频的分类 -->
    <category-dialog
      v-model="selectCategoryVisible"
      :title="t('video_upload.dialog_select_dir')"
      @select="selectCategory"
    ></category-dialog>
    <!-- 防录屏设置弹窗（整批统一配置） -->
    <anti-record-settings-dialog
      v-model="antiRecordVisible"
      :initial-ext="antiRecordExt"
      @save="handleAntiRecordSave"
    />
  </main-container>
</template>

<script setup lang="ts">
import MainContainer from '@/layout/components/main-content-index.vue';
import {
  Radio as PlvRadio,
  RadioGroup as PlvRadioGroup,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerProgress from '@/components/base-components/cuplayer-progress.vue';
import { ref, computed, onMounted, onUnmounted, getCurrentInstance } from 'vue';
import { useI18n } from '@/intl/i18n';
import { useUploadVideo } from './upload-video-hooks';
import CuplayerUploadVideo from '@/components/upload-video/index.vue';
import { categoryListStore } from '@/pages/secure-category/use-category-list';
import CategoryDialog from '@/pages/secure-category/category-dialog.vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { getGlobalVideoSettingApi } from '@/apis/secure-video';
import { getWatermarkUrl } from '@/tools/common';
import AntiRecordSettingsDialog from '@/pages/secure-video/components/anti-record-settings-dialog.vue';
import { isAntiRecordEnabled } from '@/pages/secure-video/utils/anti-record-preview';
import { docsUrl } from '@/constants/brand';
import { getTrialStatusApi } from '@/apis/trial';
import type { TrialStatus } from '@/apis/trial';

const {
  videoCategory,
  luping,
  videoWatermark,
  categoryName,
  selectCategoryVisible,
  selectCategory,
  resetSelect
} = useUploadVideo();

const { t } = useI18n();
const trialStatus = ref<TrialStatus | null | undefined>(undefined);
const uploadLimitTip = computed(() => {
  if (trialStatus.value === undefined) return t('video_upload.limit_loading');
  if (!trialStatus.value) return t('video_upload.tip1');
  const limits = trialStatus.value.limits;
  return t('video_upload.trial_limit', { fileMB: limits.fileBytes / 1024 ** 2, totalMB: limits.storageBytes / 1024 ** 2, minutes: limits.videoSeconds / 60 });
});

/** 帮助文档外链：仅在配置了自有文档站（VITE_DOCS_URL）时展示，否则隐藏 */
const lupingDocUrl = docsUrl('effect/base/05273510.html');

const displayCategoryLabel = computed(() =>
  videoCategory.value === '1'
    ? t('video_upload.default_category')
    : categoryName.value
);

const { proxy } = getCurrentInstance()!;
const router = proxy.$router;

// 上传视频组件ref
const uploadRef = ref();

// 通过ref获取上传组件暴露的 uploadFiles和 totalProgress
const uploadFiles = computed(() => uploadRef.value?.uploadFiles ?? []);
const totalProgress = computed(() => uploadRef.value?.totalProgress ?? 0);
const uploadStatus = computed(() => uploadRef.value?.uploadStatus ?? 'ready');

// 警告横幅显示状态
const showWarningBanner = ref(true);

// 关闭警告横幅
function closeWarningBanner() {
  showWarningBanner.value = false;
}

// 水印设置信息
const watermarkInfo = ref<{
  show: string;
  url: string;
  location: string;
  desc: string;
} | null>(null);

const watermarkLocationKeyMap: Record<string, string> = {
  '1': 'video_upload.watermark_pos_tl',
  '2': 'video_upload.watermark_pos_tr',
  '3': 'video_upload.watermark_pos_bl',
  '4': 'video_upload.watermark_pos_br'
};

// 跳转到水印设置页面
function goToWatermarkSetting() {
  router.push('/secure/global-setting/video').then(() => {
    // 等待路由跳转完成后滚动到锚点
    setTimeout(() => {
      const element = document.getElementById('video-watermark');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 300);
  });
}

function pause(videoPoolId: string) {
  uploadRef.value?.pause(videoPoolId);
}
function resume(videoPoolId: string) {
  uploadRef.value?.resume(videoPoolId);
}
function cancel(videoPoolId: string) {
  uploadRef.value?.cancel(videoPoolId);
}
function pauseAll() {
  uploadRef.value?.pauseAll();
}
function cancelAll() {
  uploadRef.value?.cancelAll();
}

function editVideoInfo(file: { status: string; [key: string]: unknown }) {
  if (file.status !== 'done') {
    return;
  }
}

// ===== 防录屏设置（整批统一，入队时写入队列 extra） =====
const antiRecordVisible = ref(false);
const antiRecordExt = ref<Record<string, any> | null>(null);
const antiRecordConfigured = computed(() =>
  isAntiRecordEnabled(antiRecordExt.value)
);

function openAntiRecordDialog() {
  antiRecordVisible.value = true;
}

function handleAntiRecordSave(ext: Record<string, any>) {
  antiRecordExt.value = ext;
  antiRecordVisible.value = false;
  Toast.success(t('video_upload.anti_record_save_ok'));
}

function openLupingExplain() {
  if (!lupingDocUrl) {
    return;
  }
  window.open(lupingDocUrl, '_blank', 'noopener,noreferrer');
}

onMounted(async () => {
  getTrialStatusApi().then(value => { trialStatus.value = value; }).catch(() => { /* Keep the neutral limit message if status cannot be loaded. */ });
  await categoryListStore.initList();
  const result = await getGlobalVideoSettingApi();
  if (result && result.playProfile && result.playProfile.ext) {
    const ext = result.playProfile.ext;
    luping.value = ext.isEdu === '1';

    // 获取水印设置信息
    const watermarkShow = ext.watermark_show ?? '0';
    const watermarkUrl = ext.watermarkurl1 ?? '';
    const watermarkLocation = ext.watermarklocation ?? '2';

    if (watermarkShow === '1' && watermarkUrl) {
      const locKey =
        watermarkLocationKeyMap[watermarkLocation] ||
        'video_upload.watermark_pos_tr';
      const locationText = t(locKey);
      watermarkInfo.value = {
        show: watermarkShow,
        url: getWatermarkUrl(watermarkUrl),
        location: watermarkLocation,
        desc: t('video_upload.watermark_desc', { position: locationText })
      };
    } else {
      watermarkInfo.value = {
        show: watermarkShow,
        url: '',
        location: watermarkLocation,
        desc: ''
      };
    }
  }
});

onUnmounted(async () => {
  await categoryListStore.refreshList();
});
</script>

<style scoped lang="scss">
.main-container {
  padding: 18px 29px;
  display: flex;
  flex-direction: column;
}

.back-up {
  cursor: pointer;
  font-size: 14px;
  color: #0F766E;
  margin-bottom: 20px;
  display: flex;
  align-items: center;

  i {
    margin-right: 5px;
  }
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: #172554;
  padding-bottom: 18px;
  border-bottom: 1px solid #E7F5F3;
  margin-bottom: 20px;
}

.upload-list-header {
  margin-left: 8px;
}

.upload-container {
  display: flex;
  margin-bottom: 20px;
}

.upload-options {
  width: 380px;
  margin-right: 20px;
  font-size: 12px;
  flex-shrink: 0;

  .option-item {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    margin-bottom: 24px;

    &--top {
      align-items: flex-start;
    }

    .label {
      width: 84px;
      flex-shrink: 0;
      line-height: 22px;
      color: #475569;
      line-height: 1.45;
      word-break: break-word;
    }

    .option-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px 14px;
      min-width: 0;
    }

    .option-content {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      line-height: 22px;
    }

    .option-link {
      color: #0F766E;
      cursor: pointer;
    }

    .option-meta {
      color: #475569;
      line-height: 1.5;
    }

    .option-meta-text {
      display: block;
    }

    .option-tip {
      margin: 0;
      font-size: 12px;
      line-height: 1.5;
      color: #64748B;
    }

    .water-mark-setting {
      color: #0F766E;
      cursor: pointer;
    }
  }
}

.option-action {
  color: #0F766E;
  cursor: pointer;
  margin-left: 0;
  flex-shrink: 0;
}

.upload-right-panel {
  flex: 1;

  .warning-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background-color: #FFF7ED;
    border: 1px solid #F97316;
    border-radius: 4px;
    padding: 12px 16px;
    margin-bottom: 16px;
    gap: 12px;

    .warning-content {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      flex: 1;

      .warning-icon {
        flex-shrink: 0;
      }

      .warning-text {
        font-size: 12px;
        color: #475569;
        line-height: 1.6;
      }
    }

    .warning-close-btn {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      border: none;
      background: transparent;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      padding: 0;
      transition: background-color 0.2s;

      &:hover {
        background-color: rgba(11, 18, 32, 0.05);
      }

      svg {
        width: 14px;
        height: 14px;
      }
    }
  }
}

.upload-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1px dashed #94A3B8;
  border-radius: 4px;
  padding: 24px;
  cursor: pointer;
  text-align: center;
  background-color: #FFFFFF;
  min-height: 185px;

  &:hover {
    border-color: #0F766E;
  }

  &.upload-action-hightlight {
    border-color: #0F766E;
  }

  .upload-icon {
    width: 58px;
    height: 58px;
    background-image: url("data:image/svg+xml,%3Csvg width='58' height='58' viewBox='0 0 20 20' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M9.29289 0.292893C9.68342 -0.0976311 10.3166 -0.0976311 10.7071 0.292893C10.7071 0.292893 15.7071 5.29289 15.7071 5.29289C16.0976 5.68342 16.0976 6.31658 15.7071 6.70711C15.3166 7.09763 14.6834 7.09763 14.2929 6.70711C14.2929 6.70711 11 3.41421 11 3.41421C11 3.41421 11 13 11 13C11 13.5523 10.5523 14 10 14C9.44771 14 9 13.5523 9 13C9 13 9 3.41421 9 3.41421C9 3.41421 5.70711 6.70711 5.70711 6.70711C5.31658 7.09763 4.68342 7.09763 4.29289 6.70711C3.90237 6.31658 3.90237 5.68342 4.29289 5.29289C4.29289 5.29289 9.29289 0.292893 9.29289 0.292893C9.29289 0.292893 9.29289 0.292893 9.29289 0.292893ZM1 12C1.55228 12 2 12.4477 2 13C2 13 2 17 2 17C2 17.2652 2.10536 17.5196 2.29289 17.7071C2.48043 17.8946 2.73478 18 3 18C3 18 17 18 17 18C17.2652 18 17.5196 17.8946 17.7071 17.7071C17.8946 17.5196 18 17.2652 18 17C18 17 18 13 18 13C18 12.4477 18.4477 12 19 12C19.5523 12 20 12.4477 20 13C20 13 20 17 20 17C20 17.7957 19.6839 18.5587 19.1213 19.1213C18.5587 19.6839 17.7957 20 17 20C17 20 3 20 3 20C2.20435 20 1.44129 19.6839 0.87868 19.1213C0.31607 18.5587 0 17.7957 0 17C0 17 0 13 0 13C0 12.4477 0.447715 12 1 12C1 12 1 12 1 12Z' fill='%230256FF'/%3E%3C/svg%3E");
    background-size: contain;
    background-repeat: no-repeat;
    background-position: center;
    margin-bottom: 10px;
  }

  .upload-text {
    font-size: 14px;
    color: #475569;
  }

  .upload-text-highlight {
    color: #0F766E;
  }
}

.upload-tips {
  margin-top: 16px;
  font-size: 12px;
  color: #64748B;
  text-align: left;

  p {
    margin: 0;
    line-height: 1.8;
  }

  a {
    color: #0F766E;
    text-decoration: none;
  }
}

.upload-list-container {
  .upload-list-header {
    display: flex;
    align-items: center;
    margin-bottom: 20px;
    font-size: 12px;
    color: #475569;

    .progress-info {
      display: flex;
      align-items: center;
      flex-grow: 1;
      margin-right: 25px;

      span {
        margin-right: 10px;
        white-space: nowrap;
      }

      .cuplayer-progress-bar {
        margin: 0 7px;
      }
    }

    .actions {
      .action-btn {
        font-size: 12px;
        cursor: pointer;
        margin: 0 8px;
        border: 1px solid #E2E8F0;
        border-radius: 11px;
        padding: 0 16px;
        height: 22px;
        display: inline-flex;
        align-items: center;
      }

      .pause-all {
        color: #0F766E;
      }

      .cancel-all {
        color: #DC2626;
      }
    }
  }

  .upload-list-table {
    font-size: 12px;

    .table-header,
    .table-row {
      display: flex;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #F8FAFC;
    }

    .table-header {
      color: #475569;
      font-weight: 600;
    }

    .table-row {
      background-color: #F8FAFC;
      padding: 4px 8px;
    }

    .col {
      padding: 0 8px;
    }

    .col-name {
      flex: 3;
    }

    .col-format {
      flex: 1;
    }

    .col-size {
      flex: 1;
    }

    .col-category {
      flex: 1;
    }

    .col-progress {
      flex: 4;
    }

    .col-actions {
      flex: 2;

      .action-btn {
        padding: 0 8px;
        font-size: 12px;
        cursor: pointer;
        color: #475569;
      }
    }
  }
}

.c-upload-options-select {
  width: 96px;
}

.upload-category-button {
  display: block;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.watermark-preview {
  width: 100px;
  height: 100px;
  margin-top: 4px;
  border: 1px solid #F1F5F9;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #FFFFFF;
  overflow: hidden;

  img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
}
@media (max-width: 1100px) {
  .upload-container {
    flex-direction: column;
    gap: 24px;
  }

  .upload-options {
    width: 100%;
    margin-right: 0;

    .option-item .option-content {
      width: 100%;
    }
  }

  .upload-right-panel {
    min-width: 0;
    width: 100%;
  }

  .upload-list-table {
    overflow-x: auto;

    .table-header,
    .table-row {
      min-width: 680px;
    }
  }
}

@media (max-width: 720px) {
  .main-container {
    padding: 12px;
  }

  .upload-options .option-item .label {
    width: auto;
  }

  .upload-list-container {
    .upload-list-header {
      flex-wrap: wrap;
      gap: 8px;
      margin-left: 0;

      .progress-info {
        flex-basis: 100%;
        margin-right: 0;
      }
    }

    .upload-list-table {
      overflow-x: visible;

      .table-header {
        display: none;
      }

      .table-row {
        display: grid;
        grid-template-columns: auto auto minmax(0, 1fr);
        min-width: 0;
        gap: 8px;
        padding: 12px 8px;
        overflow-wrap: anywhere;
      }

      .col {
        min-width: 0;
        padding: 0;
      }

      .col-name,
      .col-progress,
      .col-actions {
        grid-column: 1 / -1;
      }

      .col-name {
        font-weight: 600;
      }
    }
  }
}
</style>
