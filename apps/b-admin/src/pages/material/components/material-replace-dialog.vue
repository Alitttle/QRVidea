<template>
  <plv-dialog
    v-model="visible"
    :title="t('material_page.replace_dialog_title')"
    width="560px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div v-if="material" class="replace-dialog-content">
      <!-- 关键后果：链接与二维码不变（#23526 验收 3） -->
      <div class="replace-hint">
        {{ t('material_page.replace_hint_link_qr_unchanged') }}
      </div>
      <div class="replace-sub-hint">
        {{ t('material_page.replace_hint_same_extension') }}
      </div>

      <!-- 当前文件 -->
      <div class="replace-row">
        <span class="row-label">
          {{ t('material_page.replace_current_file') }}
        </span>
        <span class="row-value" :title="material.originalFilename">
          {{ material.originalFilename }}
        </span>
      </div>

      <!-- 选择新文件 -->
      <div
        class="replace-picker"
        :class="{ disabled: isUploading }"
        @click="handlePickFile"
      >
        <plv-icon class="plv-admin-icon-upload picker-icon" />
        <div class="picker-text">
          <p class="picker-title">
            {{ t('material_page.replace_pick_file') }}
          </p>
          <p class="picker-hint">
            {{
              t('material_page.replace_format_line', {
                types: acceptTypesText,
                max: maxFileSizeText
              })
            }}
          </p>
        </div>
        <input
          ref="fileInputRef"
          type="file"
          :accept="acceptTypes"
          style="display: none"
          @change="handleFileSelect"
        />
      </div>

      <div v-if="selectedFile" class="replace-row">
        <span class="row-label">
          {{ t('material_page.replace_selected_file') }}
        </span>
        <span class="row-value" :title="selectedFile.name">
          {{ selectedFile.name }}
        </span>
      </div>

      <div v-if="errorMessage" class="replace-error">
        {{ errorMessage }}
      </div>

      <div v-if="isUploading" class="replace-progress">
        <cuplayer-progress :percentage="progress" show-text />
        <span class="progress-text">
          {{
            phase === 'uploading'
              ? t('material_page.replace_uploading', { progress })
              : t('material_page.replace_processing')
          }}
        </span>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button
          type="cancel"
          :disabled="isUploading"
          @click="handleClose"
        >
          {{ t('material_page.btn_cancel') }}
        </cuplayer-button>
        <cuplayer-button
          type="new"
          :disabled="!canSubmit"
          @click="handleSubmit"
        >
          {{ t('material_page.replace_start') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch, type PropType } from 'vue';
import {
  Dialog as PlvDialog,
  Icon as PlvIcon,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CuplayerProgress from '@/components/base-components/cuplayer-progress.vue';
import {
  getMaterialReplaceApi,
  replaceMaterialSuccessApi,
  replaceMaterialCancelApi
} from '@/apis/material';
import { cosUploadFile, createCosClient } from '@/tools/cos-client';
import {
  MATERIAL_ACCEPT_TYPES,
  MATERIAL_SIZE_LIMITS,
  type MaterialItem
} from '@/types/material';
import {
  getMaterialFileExtension,
  isMaterialReplaceSupportedType,
  validateMaterialReplaceFile
} from '@/utils/materialReplace';
import { useI18n } from '@/intl/i18n';

const props = defineProps({
  value: {
    type: Boolean,
    default: false
  },
  material: {
    type: Object as PropType<MaterialItem | null>,
    default: null
  }
});

const emit = defineEmits(['input', 'success']);

const { t } = useI18n();

const visible = computed({
  get: () => props.value,
  set: (value: boolean) => emit('input', value)
});

const fileInputRef = ref<HTMLInputElement | null>(null);
const selectedFile = ref<File | null>(null);
const errorMessage = ref('');
const progress = ref(0);
const phase = ref<'uploading' | 'processing'>('uploading');
const isUploading = ref(false);
/** 已直传成功的临时对象 key，用于取消/失败时清理 */
const uploadedTempKey = ref('');
const uploadedMaterialId = ref('');
/** 服务端（替换凭证响应）下发的大小上限，优先于本地兜底表（R-F2） */
const serverMaxFileSize = ref<number | null>(null);

const materialType = computed(() => props.material?.type ?? '');
const isSupported = computed(() =>
  isMaterialReplaceSupportedType(materialType.value)
);

const acceptTypes = computed(() => {
  if (!isSupported.value) {
    return '';
  }
  return (
    MATERIAL_ACCEPT_TYPES[materialType.value as 'image' | 'audio' | 'pdf'] || ''
  );
});

const acceptTypesText = computed(
  () => acceptTypes.value.replace(/\./g, '') || '-'
);

const maxFileSize = computed(() => {
  if (!isSupported.value) {
    return 0;
  }
  // 优先用服务端下发值（与上传/小程序同一真源），缺失时回退本地兜底表
  if (serverMaxFileSize.value && serverMaxFileSize.value > 0) {
    return serverMaxFileSize.value;
  }
  return (
    MATERIAL_SIZE_LIMITS[materialType.value as 'image' | 'audio' | 'pdf'] || 0
  );
});

const maxFileSizeText = computed(() => formatFileSize(maxFileSize.value));

const canSubmit = computed(
  () => isSupported.value && !!selectedFile.value && !isUploading.value
);

function formatFileSize(bytes: number): string {
  if (!bytes) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(0)} ${units[unitIndex]}`;
}

function resetState() {
  selectedFile.value = null;
  errorMessage.value = '';
  progress.value = 0;
  phase.value = 'uploading';
  isUploading.value = false;
  uploadedTempKey.value = '';
  uploadedMaterialId.value = '';
  serverMaxFileSize.value = null;
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
}

watch(
  () => props.value,
  (open) => {
    if (open) {
      resetState();
    }
  }
);

function handlePickFile() {
  if (isUploading.value) {
    return;
  }
  // 不支持的类型不进选择流程（D1：video 走安全视频替换）
  if (!isSupported.value) {
    errorMessage.value = t('material_page.err_replace_unsupported_type');
    return;
  }
  fileInputRef.value?.click();
}

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  errorMessage.value = '';
  selectedFile.value = null;

  if (!file || !props.material) {
    return;
  }

  const validation = validateMaterialReplaceFile({
    type: props.material.type,
    originalFilename: props.material.originalFilename,
    nextFilename: file.name
  });

  if (!validation.ok) {
    errorMessage.value =
      validation.reason === 'unsupported_type'
        ? t('material_page.err_replace_unsupported_type')
        : t('material_page.err_replace_extension_mismatch', {
            ext: getMaterialFileExtension(props.material.originalFilename)
          });
    if (fileInputRef.value) {
      fileInputRef.value.value = '';
    }
    return;
  }

  if (maxFileSize.value && file.size > maxFileSize.value) {
    errorMessage.value = t('material_page.err_replace_too_large', {
      max: maxFileSizeText.value
    });
    if (fileInputRef.value) {
      fileInputRef.value.value = '';
    }
    return;
  }

  selectedFile.value = file;
}

/** 取消/失败时清理已直传的临时对象（R2），失败不影响主流程 */
async function cleanupTempObject() {
  const materialId = uploadedMaterialId.value;
  const tempKey = uploadedTempKey.value;
  if (!materialId || !tempKey) {
    return;
  }
  try {
    await replaceMaterialCancelApi(materialId, { tempKey });
  } catch {
    // 清理失败不阻塞用户：临时对象不在用户可见路径
  } finally {
    uploadedTempKey.value = '';
    uploadedMaterialId.value = '';
  }
}

async function handleSubmit() {
  const material = props.material;
  const file = selectedFile.value;
  if (!material || !file) {
    errorMessage.value = t('material_page.err_replace_no_file');
    return;
  }

  isUploading.value = true;
  phase.value = 'uploading';
  progress.value = 0;
  errorMessage.value = '';

  try {
    const credential = await getMaterialReplaceApi(material.materialId);
    // R-F2：以服务端下发上限为准再校验一次（本地兜底表可能与后端漂移）
    if (
      typeof credential.maxFileSize === 'number' &&
      credential.maxFileSize > 0
    ) {
      serverMaxFileSize.value = credential.maxFileSize;
      if (file.size > credential.maxFileSize) {
        errorMessage.value = t('material_page.err_replace_too_large', {
          max: maxFileSizeText.value
        });
        return;
      }
    }
    uploadedMaterialId.value = material.materialId;
    uploadedTempKey.value = credential.tempKey;

    const upload = credential.upload;
    const cosCredential = {
      accessKeyId: upload.AccessKeyId,
      accessKeySecret: upload.AccessKeySecret,
      securityToken: upload.SecurityToken,
      bucket: upload.bucket,
      region: upload.region || upload.endpoint,
      endpoint: upload.endpoint,
      domain: upload.domain,
      cdnDomain: upload.cdnDomain
    };
    await cosUploadFile(createCosClient(cosCredential), {
      credential: cosCredential,
      key: credential.tempKey,
      body: file,
      timeout: 30 * 60 * 1000,
      onProgress: (ratio) => {
        progress.value = Math.floor(ratio * 100);
      }
    });

    phase.value = 'processing';
    progress.value = 100;
    await replaceMaterialSuccessApi(material.materialId, {
      tempKey: credential.tempKey,
      fileName: file.name,
      fileSize: file.size
    });
    uploadedTempKey.value = '';
    uploadedMaterialId.value = '';

    Toast.success(t('material_page.replace_success'));
    emit('success');
    visible.value = false;
  } catch {
    await cleanupTempObject();
    errorMessage.value = t('material_page.replace_fail');
  } finally {
    isUploading.value = false;
  }
}

async function handleClose() {
  if (isUploading.value) {
    return;
  }
  await cleanupTempObject();
  visible.value = false;
}
</script>

<style lang="scss" scoped>
.replace-dialog-content {
  font-size: 14px;
  color: rgba(23, 37, 84, 0.8);
}

.replace-hint {
  padding: 8px 12px;
  border-radius: 4px;
  background: #FFF7ED;
  color: rgba(23, 37, 84, 0.8);
  line-height: 22px;
}

.replace-sub-hint {
  margin-top: 8px;
  font-size: 12px;
  line-height: 18px;
  color: rgba(11, 18, 32, 0.4);
}

.replace-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  min-width: 0;

  .row-label {
    flex-shrink: 0;
    color: rgba(11, 18, 32, 0.6);
  }

  .row-value {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.replace-picker {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding: 16px;
  border: 1px dashed rgba(11, 18, 32, 0.1);
  border-radius: 4px;
  cursor: pointer;
  transition: border-color 0.2s ease;

  &:hover {
    border-color: #0F766E;
  }

  &.disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .picker-icon {
    font-size: 24px;
    color: #0F766E;
  }

  .picker-title {
    margin: 0;
    line-height: 22px;
  }

  .picker-hint {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 18px;
    color: rgba(11, 18, 32, 0.4);
  }
}

.replace-error {
  margin-top: 12px;
  font-size: 12px;
  line-height: 18px;
  color: #DC2626;
}

.replace-progress {
  margin-top: 16px;

  .progress-text {
    display: block;
    margin-top: 8px;
    font-size: 12px;
    line-height: 18px;
    color: rgba(11, 18, 32, 0.6);
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
}
</style>
