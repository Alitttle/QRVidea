<template>
  <plv-dialog
    v-model="visible"
    :title="t('user_list.import_dialog_title')"
    width="480px"
    @close="handleClose"
  >
    <div class="import-user-dialog">
      <div class="upload-trigger">
        <cuplayer-button
          type="operate"
          :loading="uploading"
          @click="handleTriggerUpload"
        >
          <pwc-icon-upload class="icon-left" />
          {{ t('user_list.import_upload_file') }}
        </cuplayer-button>
        <input
          ref="fileInputRef"
          type="file"
          accept=".xls,.xlsx,.csv"
          class="hidden-input"
          @change="onFileChange"
        />
      </div>

      <div v-if="currentFile" class="file-item">
        <div class="file-info">
          <div class="file-main">
            <img :src="XlsIcon" alt="xls" class="file-icon" />
            <span class="file-name" :title="currentFile.name">
              {{ currentFile.name }}
            </span>
            <pwc-icon-success-circle-filled
              v-if="importResult && importResult.failCount === 0"
              class="status-icon success"
            />
            <pwc-icon-warning-circle-filled
              v-if="importResult && importResult.failCount > 0"
              class="status-icon error"
            />
          </div>
          <div class="file-ops">
            <span
              v-if="importResult && importResult.failCount > 0"
              class="op-btn download-failed"
              @click="handleDownloadFailed"
            >
              {{ t('user_list.import_download_failed_data') }}
            </span>
            <span
              v-if="uploadStatus === 'error'"
              class="op-btn retry"
              @click="doUpload"
            >
              {{ t('user_list.import_retry') }}
            </span>
          </div>
        </div>
      </div>

      <div class="footer-tips">{{ t('user_list.import_footer_tips') }}</div>

      <div class="import-instructions">
        <div class="instructions-title">
          {{ t('user_list.import_instructions_title') }}
        </div>
        <div class="instructions-list">
          <div class="instruction-item">
            <span class="instruction-text">
              {{ t('user_list.import_instruction_download_then_fill') }}
            </span>
            <a
              href="https://material.cuplayer.net/system/uploadmaterial/20260929/%E5%AF%BC%E5%85%A5%E7%94%A8%E6%88%B7-%E6%A8%A1%E7%89%88.xlsx"
              class="template-link"
              download=""
            >
              {{ t('user_list.import_download_template') }}
            </a>
          </div>
          <div class="instruction-item">
            <span class="instruction-text">
              {{ t('user_list.import_instruction_click_upload') }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </plv-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { Dialog as PlvDialog, Toast } from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import { importWhitelistApi, downloadFailedDataApi } from '@/apis/video-column';
import {
  PwcIconUpload,
  PwcIconWarningCircleFilled,
  PwcIconSuccessCircleFilled
} from '@polyv/vue-components';
import XlsIcon from '@/assets/images/xls-icon.svg';
import { useI18n } from '@/intl/i18n';

const props = defineProps<{
  value: boolean;
}>();

const emit = defineEmits(['input', 'success']);
const { t } = useI18n();

const visible = computed({
  get: () => props.value,
  set: (val) => emit('input', val)
});

const fileInputRef = ref<HTMLInputElement | null>(null);
const currentFile = ref<File | null>(null);
const uploading = ref(false);
const uploadStatus = ref<'none' | 'success' | 'error'>('none');
const importResult = ref<{
  successCount: number;
  failCount: number;
  failList: string[];
  downloadId: string;
} | null>(null);

const handleClose = () => {
  visible.value = false;
};

const clearFile = () => {
  currentFile.value = null;
  uploadStatus.value = 'none';
  importResult.value = null;
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
};

// Reset state when dialog opens
watch(
  () => props.value,
  (val) => {
    if (val) {
      clearFile();
    }
  }
);

const handleTriggerUpload = () => {
  if (uploading.value) return;
  fileInputRef.value?.click();
};

const doUpload = async () => {
  if (!currentFile.value) return;
  uploading.value = true;
  uploadStatus.value = 'none';
  importResult.value = null;

  try {
    const res = await importWhitelistApi(currentFile.value);
    // Assuming backend returns result object
    importResult.value = {
      successCount: res.successCount || 0,
      failCount: res.failedCount || 0,
      failList: res.failList || [],
      downloadId: res.downloadId || ''
    };
    uploadStatus.value = 'success';
    if (importResult.value.failCount === 0) {
      Toast.success(
        t('user_list.import_toast_success_count', {
          count: importResult.value.successCount
        })
      );
      // 延迟关闭弹窗，让用户看到成功提示
      setTimeout(() => {
        visible.value = false;
      }, 500);
    }
    emit('success');
  } catch (error: any) {
    uploadStatus.value = 'error';
    Toast.error(error.message || t('user_list.import_toast_failed'));
  } finally {
    uploading.value = false;
    if (fileInputRef.value) {
      fileInputRef.value.value = '';
    }
  }
};

const onFileChange = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (file) {
    currentFile.value = file;
    doUpload();
  }
};

// const downloadTemplate = () => {
//   // 模板已迁至素材桶，见 template 中 .template-link 的 href
//   window.open(
//     'https://material.cuplayer.net/system/uploadmaterial/20260929/%E5%AF%BC%E5%85%A5%E7%94%A8%E6%88%B7-%E6%A8%A1%E7%89%88.xlsx',
//     '_blank'
//   );
// };

const handleDownloadFailed = async () => {
  if (!importResult.value?.downloadId) {
    Toast.error(t('user_list.import_toast_missing_download_id'));
    return;
  }

  try {
    const blob = await downloadFailedDataApi(importResult.value.downloadId);
    // 创建下载链接
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = t('user_list.import_failed_filename', {
      id: importResult.value.downloadId
    });
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    Toast.success(t('user_list.import_toast_download_success'));
  } catch (error: any) {
    Toast.error(error.message || t('user_list.import_toast_download_failed'));
  }
};
</script>

<style lang="scss" scoped>
.import-user-dialog {
  padding: 0 0 24px;
  display: flex;
  flex-direction: column;
  align-items: center;

  .upload-trigger {
    margin-bottom: 24px;
    width: 100%;
    display: flex;
    justify-content: flex-start;
    .hidden-input {
      display: none;
    }
    .icon-left {
      margin-right: 8px;
    }
  }

  .file-item {
    width: 100%;
    background: #F8FAFC;
    border-radius: 4px;
    padding: 12px 16px;
    margin-bottom: 24px;

    .file-info {
      display: flex;
      justify-content: space-between;
      align-items: center;

      .file-main {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 1;
        overflow: hidden;

        .file-icon {
          width: 24px;
          height: 24px;
          flex-shrink: 0;
        }

        .file-name {
          font-size: 14px;
          color: #172554;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .status-icon {
          font-size: 16px;
          flex-shrink: 0;
          width: 16px;
          height: 16px;
          &.success {
            color: #0F766E;
          }
          &.error {
            color: #DC2626;
          }
        }
      }

      .file-ops {
        display: flex;
        align-items: center;
        gap: 16px;
        margin-left: 12px;

        .op-btn {
          font-size: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          &.download-failed {
            color: #0F766E;
            &:hover {
              text-decoration: underline;
            }
          }
          &.retry {
            color: #0F766E;
          }
          &.delete {
            color: #64748B;
            display: flex;
            align-items: center;
            &:hover {
              color: #DC2626;
            }
          }
        }
      }
    }

    .import-result {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid #F1F5F9;

      .result-summary {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        color: #172554;

        .warning-icon {
          color: #C2410C;
          font-size: 16px;
        }
      }

      .fail-list {
        margin-top: 8px;
        padding-left: 24px;
        font-size: 12px;
        color: #64748B;
        line-height: 1.6;
        word-break: break-all;
      }
    }
  }

  .footer-tips {
    font-size: 14px;
    color: #64748B;
    align-self: flex-start;
    margin-bottom: 24px;
  }

  .import-instructions {
    width: 100%;
    align-self: flex-start;
    background: #F8FAFC;
    padding: 16px;
    border-radius: 8px;

    .instructions-title {
      font-size: 14px;
      color: #172554;
      font-weight: 500;
      margin-bottom: 12px;
    }

    .instructions-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
      position: relative;
      padding-left: 20px;

      .instruction-item {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 14px;
        color: #172554;
        padding-left: 20px;
        position: relative;
        padding-top: 2px;

        &::before {
          content: '';
          position: absolute;
          left: -20px;
          top: 4px;
          width: 9px;
          height: 9px;
          opacity: 1;
          background: #F8FAFC;
          box-sizing: border-box;
          border: 1px solid #0F766E;
          border-radius: 50%;
        }

        &:not(:last-child)::after {
          content: '';
          position: absolute;
          left: -16px;
          top: 13px;
          width: 0;
          height: calc(100% - 4px);
          opacity: 1;
          border-left: 1px solid #E2E8F0;
        }

        .instruction-text {
          line-height: 1.5;
        }

        .template-link {
          color: #0F766E;
          text-decoration: none;
          align-self: flex-start;
          &:hover {
            text-decoration: underline;
          }
        }
      }
    }
  }
}
</style>
