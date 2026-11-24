import { ref, computed, reactive } from 'vue';
import {
  getOssCredentialApi,
  uploadVideoApi,
  uploadVideoSuccessApi,
  uploadVideoFailApi,
  cancelUploadApi,
  uploadHeartBeatApi
} from '@/apis/secure-video';
import {
  createAliOssUploader,
  createRustfsUploader,
  isRustfsUploadCredential
} from '@/components/upload-video/ali-upload';
import { buildUploadedVideoUrl } from '@/components/upload-video/build-uploaded-video-url';
import { formatBytes } from '@/tools/formatBytes';
import type { UploadFile } from '@/types/secure-video';
import { Toast } from '@polyv/polyv-ui/lib-admin';

export function useUploadVideo(options: {
  preValidate?: () => Promise<{
    canUpload: boolean;
    message: string;
  }>;
  canUploadMore: boolean;
}) {
  const { preValidate, canUploadMore } = options;
  /**
   * 上传文件列表
   */
  const uploadFiles = ref<UploadFile[]>([]);
  /**
   * 是否高亮
   */
  const uploadHighlight = ref(false);
  /**
   * 心跳定时器
   */
  let heartbeatTimer: number | null = null;

  /**
   * 总进度
   */
  const totalProgress = computed(() => {
    if (uploadFiles.value.length === 0) {
      return 0;
    }
    const sum = uploadFiles.value.reduce(
      (acc, file) => acc + (file.progress || 0),
      0
    );
    return (sum / (uploadFiles.value.length * 100)) * 100;
  });

  const uploadStatus = computed(() => {
    const files = uploadFiles.value;
    if (files.some(file => file.status === 'error')) return 'error';
    if (files.length && files.every(file => file.status === 'done')) return 'done';
    if (files.some(file => file.status === 'uploading')) return 'uploading';
    if (files.some(file => file.status === 'paused')) return 'paused';
    if (files.length && files.every(file => file.status === 'cancelled')) return 'cancelled';
    return 'ready';
  });

  /**
   * 获取OSS凭证
   */
  async function getOssCredential() {
    const credential = await getOssCredentialApi();
    if (credential) {
      return credential;
    } else {
      throw new Error('获取OSS凭证失败');
    }
  }

  /**
   * 开始心跳
   */
  function startHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    heartbeatTimer = setInterval(async () => {
      const list = uploadFiles.value.filter(
        (f) =>
          ['ready', 'uploading', 'paused'].includes(f.status) && f.videoPoolId
      );
      if (list.length === 0) {
        stopHeartbeat();
        return;
      }
      await uploadHeartBeatApi({
        videos: list.map((f) => ({ videoPoolId: f.videoPoolId! }))
      }).catch(() => undefined);
    }, 2000);
  }

  /**
   * 停止心跳
   */
  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
    }
    heartbeatTimer = null;
  }

  /**
   * 处理文件
   */
  async function handlerFile(options: {
    cataId: string;
    categoryName: string;
    files: FileList | null;
    vid?: string;
    luping?: boolean;
    videoWatermark?: boolean;
    antiRecordExt?: Record<string, unknown> | null;
  }) {
    const {
      cataId,
      categoryName,
      files,
      vid,
      luping,
      videoWatermark,
      antiRecordExt
    } = options;
    if (
      !files ||
      files.length === 0 ||
      cataId === undefined ||
      categoryName === undefined
    ) {
      return;
    }
    // 过滤出视频文件
    const selectedFiles = Array.from(files).filter(file => file.type.startsWith('video/'));
    if (!canUploadMore) selectedFiles.splice(1);
    const videoItems = selectedFiles.map((file) => ({
        title: file.name.split('.').slice(0, -1).join('.'),
        filename: file.name,
        size: file.size,
        cataId,
        vid,
        luping,
        ...(antiRecordExt ? { ext: antiRecordExt } : {})
      }));
    // 如果视频文件为空，则返回
    if (videoItems.length === 0) {
      return;
    }
    // 上传API预上传
    const res = await uploadVideoApi({ videos: videoItems });
    // 将上传结果映射为上传文件列表
    const validFiles = selectedFiles
      .map((file, idx) => {
        const videoPoolId = res[idx];
        if (!videoPoolId) {
          return null;
        }
        return reactive({
          id: uploadFiles.value.length + idx,
          name: file.name.split('.').slice(0, -1).join('.'),
          format: file.type.split('/').pop() || '',
          size: formatBytes(file.size),
          category: categoryName,
          progress: 0,
          status: 'ready',
          raw: file,
          videoPoolId
        }) as UploadFile;
      })
      .filter(Boolean) as UploadFile[];
    uploadFiles.value.push(...validFiles);
    // 上传视频文件到OSS
    for (const fileObj of validFiles) {
      uploadAliOss(fileObj);
    }
    if (validFiles.length > 0) {
      startHeartbeat();
    }
  }

  /**
   * 上传视频文件到 OSS
   * @param fileObj 上传文件对象
   */
  async function uploadAliOss(fileObj: UploadFile) {
    // Controls can change the reactive status while credentials or storage are awaited.
    const currentStatus = () => fileObj.status;
    try {
      fileObj.status = 'uploading';
      const credential = await getOssCredential();
      if (currentStatus() === 'cancelled') return;
      // 生成OSS文件名
      const key = credential.dir + fileObj.videoPoolId + `.${fileObj.format}`;
      // 设置上传文件状态为上传中
      // 私有化 RustFS：S3 PUT；云端：腾讯云 COS SDK（桶名须 appid 格式）
      fileObj.uploader = isRustfsUploadCredential(credential)
        ? createRustfsUploader(fileObj.raw, key, credential)
        : createAliOssUploader(fileObj.raw, key, credential);
      if (currentStatus() === 'paused') fileObj.uploader.pause();
      // onProgress 可能在 100% 时多次触发；成功回调应在 start() resolve 后调用（全部分片已合并完成）
      await fileObj.uploader.start((progress: number) => {
        // Sending all bytes does not confirm storage acceptance or API finalization.
        fileObj.progress = Math.min(99, Math.max(0, Math.floor(progress * 100)));
      });
      if (currentStatus() === 'cancelled') return;
      const filePath = buildUploadedVideoUrl(credential, key);
      await uploadVideoSuccessApi({
        videoPoolId: fileObj.videoPoolId!,
        videoUrl: filePath
      });
      if (currentStatus() !== 'cancelled') {
        fileObj.progress = 100;
        fileObj.status = 'done';
      }
    } catch (error: any) {
      if (fileObj.status === 'cancelled') return;
      fileObj.status = 'error';
      // 上传失败
      if (fileObj.videoPoolId) {
        await uploadVideoFailApi({
          videoPoolId: fileObj.videoPoolId,
          failReason: error.message ? error.message : JSON.stringify(error)
        }).catch(() => undefined); // Keep the original failed state if reporting also fails.
      }
    }
  }

  /**
   * 暂停上传
   * @param fileObj 上传文件对象
   */
  function pause(videoPoolId?: string) {
    if (!videoPoolId) {
      return;
    }
    const fileObj = uploadFiles.value.find(
      (f) => f.videoPoolId === videoPoolId
    );
    if (fileObj && ['ready', 'uploading'].includes(fileObj.status)) {
      fileObj.status = 'paused';
      fileObj.uploader?.pause();
    }
  }

  /**
   * 继续上传
   * @param fileObj 上传文件对象
   */
  function resume(videoPoolId?: string) {
    if (!videoPoolId) {
      return;
    }
    const fileObj = uploadFiles.value.find(
      (f) => f.videoPoolId === videoPoolId
    );
    if (fileObj?.status === 'paused') {
      fileObj.uploader?.resume();
      fileObj.status = 'uploading';
    }
  }

  /**
   * 取消上传
   * @param fileObj 上传文件对象
   */
  function cancel(videoPoolId?: string) {
    if (!videoPoolId) {
      return;
    }
    const fileObj = uploadFiles.value.find(
      (f) => f.videoPoolId === videoPoolId
    );
    if (fileObj && ['ready', 'uploading', 'paused'].includes(fileObj.status)) {
      fileObj.status = 'cancelled';
      fileObj.uploader?.cancel();
      void cancelUploadApi({ videoPoolIdList: [videoPoolId] }).catch(() => undefined);
    }
  }

  /**
   * 暂停所有上传
   */
  function pauseAll() {
    uploadFiles.value.forEach((file) => {
      if (file.status === 'uploading') {
        pause(file.videoPoolId);
      }
    });
    if (!uploadFiles.value.some((f) => f.status === 'uploading')) {
      stopHeartbeat();
    }
  }

  /**
   * 取消所有上传
   */
  function cancelAll() {
    uploadFiles.value.forEach((file) => {
      if (['ready', 'uploading', 'paused'].includes(file.status)) {
        cancel(file.videoPoolId);
      }
    });
    uploadFiles.value = [];
    stopHeartbeat();
  }

  /**
   * 触发文件输入
   * @param options 参数
   */
  async function triggerFileInput(options: {
    cataId: string;
    categoryName: string;
    vid?: string;
    luping?: boolean;
    videoWatermark?: boolean;
    antiRecordExt?: Record<string, unknown> | null;
  }) {
    const { cataId, categoryName, vid, luping, videoWatermark, antiRecordExt } =
      options;
    if (cataId === undefined || categoryName === undefined) {
      return;
    }
    if (preValidate) {
      const { canUpload, message } = await preValidate();
      if (!canUpload) {
        uploadHighlight.value = true;
        Toast.error(message);
        return;
      }
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*';
    // 根据 canUploadMore 控制是否多选
    input.multiple = canUploadMore;
    input.onchange = (e: Event) => {
      const files = (e.target as HTMLInputElement).files ?? null;
      if (files) {
        handlerFile({
          cataId,
          categoryName,
          files,
          vid,
          luping,
          videoWatermark,
          antiRecordExt
        });
      }
    };
    input.click();
  }

  /**
   * 拖拽文件
   * @param options 参数
   */
  async function onDropFiles(options: {
    cataId: string;
    categoryName: string;
    files: FileList | null;
    vid?: string;
    luping?: boolean;
    videoWatermark?: boolean;
    antiRecordExt?: Record<string, unknown> | null;
  }) {
    const {
      cataId,
      categoryName,
      files,
      vid,
      luping,
      videoWatermark,
      antiRecordExt
    } = options;

    if (cataId === undefined || categoryName === undefined || !files) {
      return;
    }
    if (preValidate) {
      const { canUpload, message } = await preValidate();
      if (!canUpload) {
        uploadHighlight.value = true;
        Toast.error(message);
        return;
      }
    }
    handlerFile({
      cataId,
      categoryName,
      files,
      vid,
      luping,
      videoWatermark,
      antiRecordExt
    });
  }

  return {
    uploadFiles,
    uploadHighlight,
    totalProgress,
    uploadStatus,
    handlerFile,
    pause,
    resume,
    cancel,
    pauseAll,
    cancelAll,
    startHeartbeat,
    stopHeartbeat,
    triggerFileInput,
    onDropFiles
  };
}
