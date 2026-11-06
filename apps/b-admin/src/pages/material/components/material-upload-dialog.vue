<template>
  <plv-dialog
    v-model="visible"
    :title="dialogTitle"
    width="600px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div class="upload-dialog-content">
      <!-- 上传区域 -->
      <div
        class="upload-area"
        :class="{ 'drag-over': isDragOver }"
        @dragover.prevent="handleDragOver"
        @dragleave.prevent="handleDragLeave"
        @drop.prevent="handleDrop"
        @click="handleUploadClick"
      >
        <div class="upload-icon">
          <plv-icon class="plv-admin-icon-upload" />
        </div>
        <div class="upload-text">
          <p>{{ t('material_page.upload_drop_hint') }}</p>
          <p class="upload-hint">
            {{ uploadFormatsHint }}
          </p>
        </div>
        <input
          ref="fileInputRef"
          type="file"
          :accept="getAcceptMime(materialType)"
          multiple
          style="display: none"
          @change="handleFileSelect"
        />
      </div>

      <!-- 分组选择：与左侧导航一致，点击不关下拉框，展开下一级 -->
      <div ref="groupSelectRef" class="group-select">
        <span class="label">{{ t('material_page.upload_to_group') }}</span>
        <div
          class="group-select-trigger"
          :class="{ open: groupSelectOpen }"
          @click="groupSelectOpen = !groupSelectOpen"
        >
          <span class="trigger-text">
            {{ selectedGroupName || t('material_page.upload_pick_group') }}
          </span>
          <plv-icon
            class="plv-admin-icon-arrow-down trigger-arrow"
            :class="{ 'is-reverse': groupSelectOpen }"
          />
        </div>
        <div
          v-show="groupSelectOpen"
          ref="groupDropdownRef"
          class="group-select-dropdown"
        >
          <div class="group-dropdown-list">
            <div
              v-for="group in dialogGroupList"
              :key="group.id"
              class="group-dropdown-item"
              :class="{ selected: selectedGroup === group.id }"
              @click="handleSelectGroupInDropdown(group)"
            >
              <span
                v-if="group.childGroupCount && group.childGroupCount > 0"
                class="group-expand-icon"
                @click.stop="handleToggleExpandInDropdown(group)"
              >
                <pwc-icon-caret-down v-if="group.isExpanded" />
                <pwc-icon-caret-right v-else />
              </span>
              <span v-else class="group-expand-placeholder" />
              <span
                class="group-name"
                :style="{ paddingLeft: `${(group.level ?? 0) * 16}px` }"
              >
                {{ group.name }}
              </span>
              <span class="group-count">{{ group.materialCount ?? 0 }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 上传列表 -->
      <div v-if="uploadList.length > 0" class="upload-list">
        <div class="list-header">
          <span>
            {{
              t('material_page.upload_list_title', {
                count: uploadList.length
              })
            }}
          </span>
          <cuplayer-button
            v-if="hasUploading"
            link-btn
            size="small"
            @click="handleCancelAll"
          >
            {{ t('material_page.upload_cancel_all') }}
          </cuplayer-button>
        </div>
        <div class="list-content">
          <div v-for="item in uploadList" :key="item.id" class="upload-item">
            <div class="item-icon">
              <img
                v-if="item.type === 'image' && item.previewUrl"
                :src="item.previewUrl"
                class="preview-img"
              />
              <plv-icon
                v-else-if="item.type === 'audio'"
                class="plv-admin-icon-audio"
              />
              <plv-icon
                v-else-if="item.type === 'pdf'"
                class="plv-admin-icon-pdf"
              />
            </div>
            <div class="item-info">
              <div class="item-name" :title="item.filename">
                {{ item.filename }}
              </div>
              <div class="item-size">{{ formatFileSize(item.size) }}</div>
            </div>
            <div class="item-status">
              <template v-if="item.status === 'pending'">
                <span class="status-text pending">
                  {{ t('material_page.upload_status_pending') }}
                </span>
              </template>
              <template v-else-if="item.status === 'uploading'">
                <cuplayer-progress :percentage="item.progress" />
              </template>
              <template v-else-if="item.status === 'success'">
                <span class="status-text success">
                  {{ t('material_page.upload_status_done_row') }}
                </span>
              </template>
              <template v-else-if="item.status === 'error'">
                <span class="status-text error" :title="item.errorMessage">
                  {{ t('material_page.upload_status_fail_row') }}
                </span>
              </template>
              <template v-else-if="item.status === 'cancelled'">
                <span class="status-text cancelled">
                  {{ t('material_page.upload_status_cancelled_row') }}
                </span>
              </template>
            </div>
            <div class="item-action">
              <cuplayer-button
                v-if="item.status === 'uploading'"
                link-btn
                size="small"
                @click="handleCancelItem(item)"
              >
                {{ t('material_page.upload_btn_cancel_item') }}
              </cuplayer-button>
              <cuplayer-button
                v-else-if="item.status === 'error'"
                link-btn
                size="small"
                @click="handleRetryItem(item)"
              >
                {{ t('material_page.upload_retry') }}
              </cuplayer-button>
              <cuplayer-button
                v-else-if="
                  ['pending', 'success', 'cancelled'].includes(item.status)
                "
                link-btn
                size="small"
                @click="handleRemoveItem(item)"
              >
                {{ t('material_page.upload_remove') }}
              </cuplayer-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <cuplayer-button type="cancel" @click="handleClose">
          {{ t('material_page.upload_close') }}
        </cuplayer-button>
        <cuplayer-button
          type="new"
          :disabled="!canStartUpload"
          @click="handleStartUpload"
        >
          {{ t('material_page.upload_start') }}
        </cuplayer-button>
      </div>
    </template>
  </plv-dialog>
</template>

<script lang="ts" setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
  type PropType
} from 'vue';
import {
  Dialog as PlvDialog,
  Icon as PlvIcon,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import { PwcIconCaretDown, PwcIconCaretRight } from '@polyv/vue-components';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import CuplayerProgress from '@/components/base-components/cuplayer-progress.vue';
import {
  getMaterialCredentialApi,
  uploadMaterialApi,
  materialUploadHeartbeatApi,
  materialUploadSuccessApi,
  materialUploadFailApi,
  cancelMaterialUploadApi,
  getMaterialGroupListApi
} from '@/apis/material';
import {
  MATERIAL_SIZE_LIMITS,
  MATERIAL_ACCEPT_TYPES,
  getMaterialTypeFromFile,
  type MaterialType,
  type MaterialGroup,
  type UploadItem,
  type MaterialUploadCredential
} from '@/types/material';
import COS from 'cos-js-sdk-v5';
import {
  buildCosPublicUrl,
  createCosClient,
  getCosRegion
} from '@/tools/cos-client';
import {
  isRustfsMaterialUploadCredential,
  isValidMaterialUploadCredential
} from '@/tools/material-upload-credential';
import {
  createRustfsUploader,
  isRustfsUploadCredential
} from '@/components/upload-video/rustfs-upload';
import type { UploadCredential } from '@/types/secure-video';
import { useI18n } from '@/intl/i18n';

const { t } = useI18n();

type MaterialGroupWithLevel = MaterialGroup & {
  level?: number;
  isExpanded?: boolean;
};

const props = defineProps({
  value: { type: Boolean, required: true },
  materialType: { type: String as PropType<MaterialType>, required: true },
  groupId: { type: Number, default: undefined },
  groupName: { type: String, default: undefined },
  groupList: {
    type: Array as PropType<MaterialGroupWithLevel[]>,
    required: true
  }
});

const emit = defineEmits<{
  (e: 'input', value: boolean): void;
  (e: 'success'): void;
}>();

// 状态
const fileInputRef = ref<HTMLInputElement | null>(null);
const isDragOver = ref(false);
const selectedGroup = ref<number | undefined>(undefined);
const uploadList = ref<UploadItem[]>([]);
/** 点击「开始上传」后为 true，上传结束或全部取消后为 false，用于点击后立即禁用按钮 */
const isUploadInProgress = ref(false);
/** 服务端（上传凭证响应）下发的大小上限，优先于本地兜底表（R-F2） */
const serverMaxFileSize = ref<number | null>(null);
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let idCounter = 0;

// 弹窗内部维护的分组列表（支持按需加载子分组）
const dialogGroupList = ref<MaterialGroupWithLevel[]>([]);
const groupSelectOpen = ref(false);
const groupSelectRef = ref<HTMLElement | null>(null);
const groupDropdownRef = ref<HTMLElement | null>(null);

// 计算属性
const hasUploading = computed(() =>
  uploadList.value.some((item) => item.status === 'uploading')
);

// 使用 computed 处理 v-model（上传中禁止关闭弹窗）
const visible = computed({
  get() {
    return props.value;
  },
  set(val) {
    if (!val && hasUploading.value) {
      Toast.warning(t('material_page.upload_warn_busy_close'));
      return;
    }
    emit('input', val);
  }
});

const canStartUpload = computed(
  () =>
    uploadList.value.some((item) => item.status === 'pending') &&
    !isUploadInProgress.value
);

const selectedGroupName = computed(() => {
  if (selectedGroup.value == null) return '';
  const g = dialogGroupList.value.find(
    (x) => Number(x.id) === Number(selectedGroup.value)
  );
  return g?.name ?? props.groupName ?? '';
});

// 获取类型标签
function getTypeLabel(type: MaterialType) {
  const keys: Record<MaterialType, string> = {
    video: 'material_page.type_video',
    image: 'material_page.type_image',
    audio: 'material_page.type_audio',
    pdf: 'material_page.type_document'
  };
  const key = keys[type];
  return key ? t(key) : '';
}

const dialogTitle = computed(() =>
  t('material_page.upload_dialog_title', {
    type: getTypeLabel(props.materialType)
  })
);

const uploadFormatsHint = computed(() =>
  t('material_page.upload_format_line', {
    types: getAcceptTypes(props.materialType) || '—',
    max: getMaxSize(props.materialType) || '—'
  })
);

// 获取接受的文件类型描述
function getAcceptTypes(type: MaterialType) {
  const types: Record<string, string> = {
    image: 'JPG、PNG、GIF、WebP',
    audio: 'MP3、WAV、AAC、M4A',
    pdf: 'PDF'
  };
  return types[type] || '';
}

// 获取接受的 MIME 类型
function getAcceptMime(type: MaterialType) {
  return (
    MATERIAL_ACCEPT_TYPES[type as keyof typeof MATERIAL_ACCEPT_TYPES] || ''
  );
}

// 获取最大文件大小描述
function getMaxSize(type: MaterialType) {
  const sizes: Record<string, string> = {
    image: '50MB',
    audio: '200MB',
    pdf: '100MB'
  };
  return sizes[type] || '';
}

// 格式化文件大小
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

// 拖拽处理
function handleDragOver() {
  isDragOver.value = true;
}

function handleDragLeave() {
  isDragOver.value = false;
}

function handleDrop(event: DragEvent) {
  isDragOver.value = false;
  const files = event.dataTransfer?.files;
  if (files) {
    processFiles(files);
  }
}

// 点击上传
function handleUploadClick() {
  fileInputRef.value?.click();
}

// 文件选择
function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files) {
    processFiles(input.files);
    input.value = ''; // 清空 input，允许重复选择相同文件
  }
}

/**
 * 上传大小上限（R-F2 单一来源）：优先用服务端下发值（凭证响应的 maxFileSize，与替换/小程序同一真源），
 * 缺失时回退本地兜底表（后端未升级时不至于无校验）。
 */
function resolveMaxFileSize(): number {
  if (serverMaxFileSize.value && serverMaxFileSize.value > 0) {
    return serverMaxFileSize.value;
  }
  return (
    MATERIAL_SIZE_LIMITS[
      props.materialType as keyof typeof MATERIAL_SIZE_LIMITS
    ] || 0
  );
}

/**
 * 是否素材三类（image/audio/pdf）：只有它们才向服务端要类型大小上限；
 * 其它类型不传 type，保持凭证响应形状不变。
 */
const isSizeLimitedType = computed(
  () =>
    props.materialType === 'image' ||
    props.materialType === 'audio' ||
    props.materialType === 'pdf'
);

// 处理文件
function processFiles(files: FileList) {
  const validFiles: UploadItem[] = [];
  const maxSize = resolveMaxFileSize();

  for (const file of Array.from(files)) {
    const fileType = getMaterialTypeFromFile(file);

    // 检查文件类型
    if (fileType !== props.materialType) {
      Toast.warning(
        t('material_page.upload_warn_bad_type', { name: file.name })
      );
      continue;
    }

    // 检查文件大小
    if (maxSize && file.size > maxSize) {
      Toast.warning(
        t('material_page.upload_warn_too_large', { name: file.name })
      );
      continue;
    }

    // 创建上传项
    const uploadItem: UploadItem = {
      id: `upload-${++idCounter}`,
      file,
      title: file.name.split('.').slice(0, -1).join('.'),
      filename: file.name,
      size: file.size,
      type: fileType,
      groupId: selectedGroup.value,
      status: 'pending',
      progress: 0
    };

    // 如果是图片，创建预览
    if (fileType === 'image') {
      uploadItem.previewUrl = URL.createObjectURL(file);
    }

    validFiles.push(uploadItem);
  }

  uploadList.value.push(...validFiles);

  // 选完文件后自动开始上传，避免停留在「等待上传」
  if (validFiles.length > 0 && !isUploadInProgress.value) {
    void nextTick(() => {
      void handleStartUpload();
    });
  }
}

function formatUploadFlowError(error: unknown): string {
  const message = (error as Error)?.message || '';
  if (/forbidden|403/i.test(message)) {
    return t('material_page.upload_err_auth');
  }
  return message || t('material_page.upload_status_fail_row');
}

function markUploadItemsError(items: UploadItem[], message: string) {
  items.forEach((item) => {
    if (item.status === 'pending') {
      item.status = 'error';
      item.errorMessage = message;
    }
  });
}

// 开始上传
async function handleStartUpload() {
  const pendingItems = uploadList.value.filter(
    (item) => item.status === 'pending'
  );

  if (pendingItems.length === 0) return;

  // 点击后立即禁用「开始上传」按钮，避免素材多时重复点击
  isUploadInProgress.value = true;

  try {
    // 获取上传凭证（素材三类带 type → 服务端下发该类型大小上限，R-F2 单一真源）
    const credential = await getMaterialCredentialApi({
      ...(isSizeLimitedType.value
        ? { type: props.materialType as 'image' | 'audio' | 'pdf' }
        : {})
    });
    if (!credential) {
      Toast.error(t('material_page.upload_err_credential'));
      return;
    }

    // 服务端上限到手后按同一规则复核（本地兜底表可能与后端漂移）
    if (
      typeof credential.maxFileSize === 'number' &&
      credential.maxFileSize > 0
    ) {
      serverMaxFileSize.value = credential.maxFileSize;
    }
    const maxSize = resolveMaxFileSize();
    const oversizeItems = pendingItems.filter(
      (item) => maxSize > 0 && item.size > maxSize
    );
    if (oversizeItems.length > 0) {
      oversizeItems.forEach((item) => {
        item.status = 'error';
        item.errorMessage = t('material_page.upload_warn_too_large', {
          name: item.filename
        });
      });
      Toast.warning(
        t('material_page.upload_warn_too_large', {
          name: oversizeItems.map((item) => item.filename).join('、')
        })
      );
    }
    const itemsToUpload = pendingItems.filter(
      (item) => item.status === 'pending'
    );
    if (itemsToUpload.length === 0) {
      return;
    }

    // 创建上传任务
    const materials = itemsToUpload.map((item) => ({
      title: item.title,
      filename: item.filename,
      size: item.size,
      type: item.type,
      groupId: selectedGroup.value
    }));

    const materialIds = await uploadMaterialApi({ materials });
    if (!materialIds || materialIds.length !== itemsToUpload.length) {
      Toast.error(t('material_page.upload_err_create_task'));
      return;
    }

    // 关联 materialId
    itemsToUpload.forEach((item, index) => {
      item.materialId = materialIds[index];
    });

    if (itemsToUpload.length === 0) {
      Toast.error(t('material_page.upload_err_create_task'));
      return;
    }

    // 启动心跳
    startHeartbeat();

    // 并发上传（限制并发数为 3）
    const concurrency = 3;
    let index = 0;

    async function uploadNext() {
      while (index < itemsToUpload.length) {
        const item = itemsToUpload[index++];
        if (item.status === 'cancelled') continue;
        await uploadSingleFile(item, credential);
      }
    }

    const workers = Array(Math.min(concurrency, itemsToUpload.length))
      .fill(null)
      .map(() => uploadNext());

    await Promise.all(workers);

    // 停止心跳
    stopHeartbeat();

    // 根据最终状态给出结果提示
    const hasSuccess = uploadList.value.some(
      (item) => item.status === 'success'
    );
    const hasError = uploadList.value.some((item) => item.status === 'error');
    const hasUploadingOrPending = uploadList.value.some(
      (item) => item.status === 'uploading' || item.status === 'pending'
    );

    // 有成功、且没有失败/未结束，才认为整体上传完成
    if (hasSuccess && !hasError && !hasUploadingOrPending) {
      Toast.success(t('material_page.upload_done_ok'));
      emit('success');
    }
  } catch (error) {
    console.error('素材上传流程失败:', error);
    const message = formatUploadFlowError(error);
    markUploadItemsError(pendingItems, message);
    Toast.error(message);
    stopHeartbeat();
  } finally {
    // 上传流程结束（成功、失败或全部完成）后恢复按钮可点击状态
    isUploadInProgress.value = false;
  }
}

// 上传单个文件
async function uploadSingleFile(
  item: UploadItem,
  credential: MaterialUploadCredential
) {
  if (!item.materialId) {
    item.status = 'error';
    item.errorMessage = t('material_page.upload_err_create_task');
    return;
  }

  item.status = 'uploading';
  item.progress = 0;

  const TIMEOUT = 12 * 60 * 60 * 1000;
  try {
    const ext = item.filename.split('.').pop() || '';
    const key = `${credential.dir}${item.materialId}.${ext}`;

    item.ossCheckpoint = undefined;

    // 私有化 RustFS：S3 path-style PUT（与视频上传一致）
    if (
      isRustfsMaterialUploadCredential(credential) ||
      isRustfsUploadCredential(credential as UploadCredential)
    ) {
      const uploader = createRustfsUploader(
        item.file,
        key,
        credential as UploadCredential
      );
      item.ossClient = uploader as unknown as COS;
      await uploader.start((p) => {
        item.progress = Math.floor(Math.min(1, Math.max(0, p)) * 100);
      });
    } else {
      const client = createCosClient(credential);
      item.ossClient = client;

      await new Promise<void>((resolve, reject) => {
        client.uploadFile(
          {
            Bucket: credential.bucket,
            Region: getCosRegion(credential),
            Key: key,
            Body: item.file,
            Timeout: TIMEOUT,
            SliceSize: 1024 * 1024,
            onTaskReady: (taskId: string) => {
              item.ossCheckpoint = taskId;
            },
            onProgress: (info) => {
              if (info.total > 0) {
                item.progress = Math.floor((info.loaded / info.total) * 100);
              }
            }
          },
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    const fileUrl = buildCosPublicUrl(credential, key);

    // 取消必须先于成功上报，否则后端会把记录写成 success 并出现在素材库
    if ((item.status as string) === 'cancelled') {
      item.ossClient = undefined;
      item.ossCheckpoint = undefined;
      if (item.materialId) {
        try {
          await cancelMaterialUploadApi({
            materialIdList: [item.materialId]
          });
        } catch (error) {
          console.error('取消上传失败:', error);
        }
      }
      return;
    }

    await materialUploadSuccessApi({
      materialId: item.materialId,
      fileUrl
    });

    item.status = 'success';
    item.progress = 100;
    item.ossClient = undefined;
    item.ossCheckpoint = undefined;
  } catch (error: any) {
    console.error('文件上传失败:', error);

    // 如果是用户主动取消导致的错误，则不再按失败处理
    if ((item.status as string) === 'cancelled') {
      item.ossClient = undefined;
      item.ossCheckpoint = undefined;
      return;
    }

    item.status = 'error';
    item.errorMessage =
      error.message || t('material_page.upload_status_fail_row');

    // 通知上传失败
    if (item.materialId) {
      await materialUploadFailApi({
        materialId: item.materialId,
        failReason: item.errorMessage
      });
    }
  }
}

// 心跳
function startHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
  }
  heartbeatTimer = setInterval(async () => {
    const uploadingItems = uploadList.value.filter(
      (item) => item.status === 'uploading' && item.materialId
    );
    if (uploadingItems.length === 0) {
      stopHeartbeat();
      return;
    }
    try {
      await materialUploadHeartbeatApi({
        materials: uploadingItems.map((item) => ({
          materialId: item.materialId!
        }))
      });
    } catch (error) {
      console.error('心跳发送失败:', error);
    }
  }, 10000);
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

// 中断 COS / RustFS 上传
async function abortOssUpload(item: UploadItem) {
  const client = item.ossClient as
    | (COS & { cancel?: () => void })
    | undefined;
  const taskId = item.ossCheckpoint as string | undefined;

  if (!client) {
    return;
  }

  try {
    if (typeof client.cancel === 'function') {
      // RustFS uploader
      client.cancel();
    } else if (taskId && typeof client.cancelTask === 'function') {
      client.cancelTask(taskId);
    }
  } catch (error) {
    console.error('中断上传失败:', error);
  } finally {
    item.ossClient = undefined;
    item.ossCheckpoint = undefined;
  }
}

// 取消单个
async function handleCancelItem(item: UploadItem) {
  item.status = 'cancelled';
  // 先尝试中断 OSS 正在上传的流
  await abortOssUpload(item);

  if (item.materialId) {
    try {
      await cancelMaterialUploadApi({
        materialIdList: [item.materialId]
      });
    } catch (error) {
      console.error('取消上传失败:', error);
    }
  }
}

// 取消全部
async function handleCancelAll() {
  const uploadingItems = uploadList.value.filter(
    (item) => item.status === 'uploading'
  );
  const pendingItems = uploadList.value.filter(
    (item) => item.status === 'pending'
  );

  // 正在上传的：标记为已取消并中断 OSS 流
  for (const item of uploadingItems) {
    item.status = 'cancelled';
    abortOssUpload(item);
  }

  // 等待上传的：仅标记为已取消，后续上传 worker 会跳过这些任务
  for (const item of pendingItems) {
    item.status = 'cancelled';
  }

  const materialIds = [...uploadingItems, ...pendingItems]
    .filter((item) => item.materialId)
    .map((item) => item.materialId!);

  if (materialIds.length > 0) {
    try {
      await cancelMaterialUploadApi({ materialIdList: materialIds });
    } catch (error) {
      console.error('取消上传失败:', error);
    }
  }

  stopHeartbeat();
  isUploadInProgress.value = false;
}

// 重试
async function handleRetryItem(item: UploadItem) {
  item.status = 'pending';
  item.progress = 0;
  item.errorMessage = undefined;
  item.materialId = undefined;
  // 重新开始上传
  handleStartUpload();
}

// 移除
function handleRemoveItem(item: UploadItem) {
  const index = uploadList.value.findIndex((i) => i.id === item.id);
  if (index > -1) {
    // 释放图片预览 URL
    if (item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
    uploadList.value.splice(index, 1);
  }
}

// 关闭弹窗
function handleClose() {
  // 如果有正在上传的，提示用户
  if (hasUploading.value) {
    Toast.warning(t('material_page.upload_warn_busy_close'));
    return;
  }

  // 清理资源
  uploadList.value.forEach((item) => {
    if (item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
  });
  uploadList.value = [];
  stopHeartbeat();
  isUploadInProgress.value = false;

  emit('input', false);
}

// 监听 groupId 变化
watch(
  () => props.groupId,
  (newVal) => {
    selectedGroup.value = newVal ?? undefined;
  },
  { immediate: true }
);

// 监听外部传入的分组列表变化，初始化/重置弹窗内部的分组列表
watch(
  () => props.groupList,
  (newList) => {
    dialogGroupList.value = (newList || []).map((g) => ({
      ...g,
      isExpanded: false
    }));
  },
  { immediate: true }
);

// 展开/折叠子分组（点击箭头，下拉不关闭）
async function handleToggleExpandInDropdown(group: MaterialGroupWithLevel) {
  if (!group.childGroupCount || group.childGroupCount <= 0) return;

  const index = dialogGroupList.value.findIndex((g) => g.id === group.id);
  if (index === -1) return;

  const parentLevel = group.level ?? 0;

  if (group.isExpanded) {
    let removeCount = 0;
    for (let i = index + 1; i < dialogGroupList.value.length; i++) {
      const item = dialogGroupList.value[i];
      if ((item.level ?? 0) <= parentLevel) break;
      removeCount++;
    }
    if (removeCount > 0) {
      dialogGroupList.value.splice(index + 1, removeCount);
    }
    group.isExpanded = false;
    return;
  }

  try {
    const res = await getMaterialGroupListApi({
      type: props.materialType,
      parentId: group.id
    });
    const children: MaterialGroupWithLevel[] = (res || []).map((child) => ({
      ...child,
      id: Number(child.id),
      level: parentLevel + 1,
      isExpanded: false
    }));
    if (children.length) {
      dialogGroupList.value.splice(index + 1, 0, ...children);
    }
    group.isExpanded = true;
  } catch (error) {
    // 获取子分组失败时保持收起
  }
}

// 点击分组行：选中该分组；若有子分组则展开并加载，下拉不关闭
async function handleSelectGroupInDropdown(group: MaterialGroupWithLevel) {
  selectedGroup.value = Number(group.id);

  if (group.childGroupCount && group.childGroupCount > 0 && !group.isExpanded) {
    await handleToggleExpandInDropdown(group);
  }
}

// 下拉位置更新：使用 fixed 悬浮在视口上，避免撑高弹窗内容
function updateDropdownPosition() {
  const dropdownEl = groupDropdownRef.value;
  const selectEl = groupSelectRef.value;

  if (!dropdownEl || !selectEl) return;

  const triggerEl = selectEl.querySelector(
    '.group-select-trigger'
  ) as HTMLElement | null;
  const targetEl = triggerEl || selectEl;
  const rect = targetEl.getBoundingClientRect();

  const top = rect.bottom + 4;
  const left = rect.left;

  dropdownEl.style.position = 'fixed';
  dropdownEl.style.top = `${top}px`;
  dropdownEl.style.left = `${left}px`;
  dropdownEl.style.minWidth = `${rect.width}px`;
}

function removeDropdownPositionListeners() {
  window.removeEventListener('resize', updateDropdownPosition);
  window.removeEventListener('scroll', updateDropdownPosition, true);
}

// 点击外部关闭分组下拉
function onDocumentClick(e: MouseEvent) {
  if (
    groupSelectOpen.value &&
    groupSelectRef.value &&
    !groupSelectRef.value.contains(e.target as Node)
  ) {
    groupSelectOpen.value = false;
  }
}

// 分组下拉打开时监听 document 点击以关闭，并更新位置
watch(groupSelectOpen, (open) => {
  if (open) {
    setTimeout(() => {
      document.addEventListener('click', onDocumentClick);
    }, 0);

    nextTick(() => {
      updateDropdownPosition();
      window.addEventListener('resize', updateDropdownPosition);
      window.addEventListener('scroll', updateDropdownPosition, true);
    });
  } else {
    document.removeEventListener('click', onDocumentClick);
    removeDropdownPositionListeners();
  }
});

// 弹窗关闭时收起分组下拉
watch(
  () => props.value,
  (newVal) => {
    if (!newVal) {
      groupSelectOpen.value = false;
      document.removeEventListener('click', onDocumentClick);
      removeDropdownPositionListeners();
      // 清理
      uploadList.value.forEach((item) => {
        if ((item as { previewUrl?: string }).previewUrl) {
          URL.revokeObjectURL((item as { previewUrl: string }).previewUrl);
        }
      });
      uploadList.value = [];
      stopHeartbeat();
    }
  }
);

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
  removeDropdownPositionListeners();
});
</script>

<style lang="scss" scoped>
.upload-dialog-content {
  padding: 0 16px;
}

.upload-area {
  border: 2px dashed #E2E8F0;
  border-radius: 8px;
  padding: 40px 20px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;

  &:hover,
  &.drag-over {
    border-color: #0F766E;
    background: #F8FAFC;
  }

  .upload-icon {
    margin-bottom: 16px;

    :deep(.plv-icon) {
      font-size: 48px;
      color: #0F766E;
    }
  }

  .upload-text {
    p {
      margin: 0;
      font-size: 14px;
      color: #172554;

      &.upload-hint {
        margin-top: 8px;
        font-size: 12px;
        color: #64748B;
      }
    }
  }
}

.group-select {
  position: relative;
  display: flex;
  align-items: center;
  margin-top: 16px;

  .label {
    font-size: 14px;
    color: #475569;
    margin-right: 8px;
  }

  .group-select-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 200px;
    min-height: 32px;
    padding: 4px 12px;
    font-size: 14px;
    color: #172554;
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 4px;
    cursor: pointer;
    transition: border-color 0.2s;

    &:hover {
      border-color: #94A3B8;
    }

    &.open {
      border-color: #0F766E;
    }

    .trigger-text {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: #475569;

      &:not(:empty) {
        color: #172554;
      }
    }

    .trigger-arrow {
      margin-left: 8px;
      font-size: 12px;
      color: #64748B;
      transition: transform 0.2s;

      &.is-reverse {
        transform: rotate(180deg);
      }
    }
  }

  .group-select-dropdown {
    position: fixed;
    z-index: 3000;
    max-height: 280px;
    overflow-y: auto;
    background: #FFFFFF;
    border: 1px solid #E7F5F3;
    border-radius: 4px;
    box-shadow: 0 2px 12px 0 rgba(11, 18, 32, 0.1);
  }

  .group-dropdown-list {
    padding: 4px 0;
  }

  .group-dropdown-item {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    cursor: pointer;
    transition: background 0.2s;

    &:hover {
      background: #F1F5F9;
    }

    &.selected {
      background: #F1F5F9;
      color: #0F766E;
    }

    .group-expand-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      margin-right: 4px;
      cursor: pointer;
      color: #475569;
      flex-shrink: 0;

      &:hover {
        color: #0F766E;
      }
    }

    .group-expand-placeholder {
      display: inline-block;
      width: 24px;
      margin-right: 0;
      flex-shrink: 0;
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

.upload-list {
  margin-top: 16px;

  .list-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;

    span {
      font-size: 14px;
      font-weight: 500;
      color: #172554;
    }
  }

  .list-content {
    max-height: 300px;
    overflow-y: auto;
  }

  .upload-item {
    display: flex;
    align-items: center;
    padding: 12px;
    border: 1px solid #F1F5F9;
    border-radius: 4px;
    margin-bottom: 8px;

    &:last-child {
      margin-bottom: 0;
    }

    .item-icon {
      width: 40px;
      height: 40px;
      background: #F8FAFC;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-right: 12px;
      overflow: hidden;

      .preview-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      :deep(.plv-icon) {
        font-size: 20px;
        color: #64748B;
      }
    }

    .item-info {
      flex: 1;
      overflow: hidden;
      margin-right: 12px;

      .item-name {
        font-size: 14px;
        color: #172554;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .item-size {
        font-size: 12px;
        color: #64748B;
        margin-top: 4px;
      }
    }

    .item-status {
      width: 120px;
      margin-right: 12px;

      .status-text {
        font-size: 12px;

        &.pending {
          color: #64748B;
        }

        &.success {
          color: #0F766E;
        }

        &.error {
          color: #DC2626;
        }

        &.cancelled {
          color: #64748B;
        }
      }
    }

    .item-action {
      width: 60px;
      text-align: right;
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
