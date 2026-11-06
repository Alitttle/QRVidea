import { ref, computed } from 'vue';
import {
  getOssCredentialApi,
  uploadVideoApi,
  uploadVideoSuccessApi,
  uploadVideoFailApi,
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
      });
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
    let videoItems = Array.from(files)
      .filter((file) => file.type.startsWith('video/'))
      .map((file) => ({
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
    // 如果不能多选，则只选择第一个视频
    if (!canUploadMore) {
      videoItems = videoItems.slice(0, 1);
    }
    // 上传API预上传
    const res = await uploadVideoApi({ videos: videoItems });
    // 将上传结果映射为上传文件列表
    const validFiles = Array.from(files)
      .map((file, idx) => {
        const videoPoolId = res[idx];
        if (!videoPoolId) {
          return null;
        }
        return {
          id: uploadFiles.value.length + idx,
          name: file.name.split('.').slice(0, -1).join('.'),
          format: file.type.split('/').pop() || '',
          size: formatBytes(file.size),
          category: categoryName,
          progress: 0,
          status: 'ready',
          raw: file,
          videoPoolId
        } as UploadFile;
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
    try {
      const credential = await getOssCredential();
      // 生成OSS文件名
      const key = credential.dir + fileObj.videoPoolId + `.${fileObj.format}`;
      // 设置上传文件状态为上传中
      fileObj.status = 'uploading';
      // 私有化 RustFS：S3 PUT；云端：腾讯云 COS SDK（桶名须 appid 格式）
      fileObj.uploader = isRustfsUploadCredential(credential)
        ? createRustfsUploader(fileObj.raw, key, credential)
        : createAliOssUploader(fileObj.raw, key, credential);
      // onProgress 可能在 100% 时多次触发；成功回调应在 start() resolve 后调用（全部分片已合并完成）
      await fileObj.uploader.start((progress: number) => {
        fileObj.progress = Math.floor(progress * 100);
      });
      const filePath = buildUploadedVideoUrl(credential, key);
      await uploadVideoSuccessApi({
        videoPoolId: fileObj.videoPoolId!,
        videoUrl: filePath
      });
      fileObj.progress = 100;
      fileObj.status = 'done';
    } catch (error: any) {
      fileObj.status = 'error';
      // 上传失败
      if (fileObj.videoPoolId) {
        uploadVideoFailApi({
          videoPoolId: fileObj.videoPoolId,
          failReason: error.message ? error.message : JSON.stringify(error)
        });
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
    if (fileObj) {
      fileObj.uploader?.pause();
      fileObj.status = 'paused';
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
    if (fileObj) {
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
    if (fileObj) {
      fileObj.uploader?.cancel();
      fileObj.status = 'cancelled';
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
      if (file.status === 'uploading' || file.status === 'paused') {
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
