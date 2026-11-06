import { BaseRestfulAPI } from '@/request/index';
import { ref } from 'vue';
import { isNil } from 'es-toolkit';

import PlvVideoUpload from '@polyv/vod-upload-js-sdk';
import { choiceFile, Toast, confirm } from '@polyv/polyv-ui/lib-admin';

export interface UploaderToken {
  hash: string;
  sign: string;
  timestamp: number;
  userId: string;
  videoPoolId: string;
}

/**
 * 文件上传配置信息
 */
export interface FileUploadConfig {
  /** 标题 (通常为文件名) */
  title: string;
  /** 描述信息 */
  desc: string;
  /** 上传分类目录ID (字符串类型标识) */
  cataid: string;
  /** 标签信息 */
  tag: string;
  /**
   * 录屏优化处理标志
   * @remarks
   * 0 - 不开启视频优化处理
   * 1 - 开启录屏类视频清晰度优化
   */
  luping: 0 | 1;
  /**
   * 源文件处理方式
   * @remarks
   * 0 - 对视频进行编码处理
   * 1 - 保持源文件不编码
   */
  keepsource: 0 | 1;
  /**
   * 用户自定义透传字段
   * @description
   * 服务端上传完成回调时会原样返回此字段
   */
  state: string;
}

export interface FileUploadResponse {
  firstImage: string;
  title: string;
  duration: string;
  uploading: boolean;
  /** 文件上传成功后的唯一标识符 */
  uploaderid: string;
  /** 文件进度 */
  progress: string;
  status: 'uploading' | 'pause' | 'success' | 'failed';
  type?: string;
}

export interface UploaderParams {
  fileConfig: FileUploadConfig;
  file: File;
  onProgress: (fileList: FileUploadResponse[]) => void;
  onSuccess: (response: FileUploadResponse[]) => void;
  onError: (error: any) => void;
  onComplete: () => void;
}

export const useFilesUploader = () => {
  const secureVideoApi = new BaseRestfulAPI();
  const uploadFileList = ref<FileUploadResponse[]>([]);
  let uploaderToken: UploaderToken | null = null;
  let uploader: PlvVideoUpload | null = null;

  const getUploaderToken = async () => {
    uploaderToken = await secureVideoApi.get<UploaderToken, undefined>(
      '/v3/video/getUploaderToken',
      undefined
    );
  };

  const initUploadFile = async (params: UploaderParams): Promise<void> => {
    if (isNil(uploaderToken)) {
      await getUploaderToken();
      return initUploadFile(params);
    }
    if (isNil(uploader)) {
      uploader = new PlvVideoUpload({
        events: {
          Error: (err: any) => {
            const code = err.code;
            if (code === 110) {
              Toast.warning('上传文件重复');
            } else if (code === 102) {
              confirm({
                message:
                  '上传失败！点播服务存储空间已满<br />请登录点播后台清理不需要的视频或联系客服处理',
                useHtmlString: true
              });
            }
          }
        }
      });
      uploader.updateUserData({
        userid: uploaderToken?.userId,
        hash: uploaderToken?.hash,
        sign: uploaderToken?.sign,
        ptime: uploaderToken?.timestamp
      });
    }
  };

  // 暂停上传
  const stopFile = (uploaderid: string) => {
    if (!uploader) return;

    uploader.stopFile(uploaderid);
  };

  // 开始、继续上传
  const resumeFile = (uploaderid: string) => {
    if (!uploader) return;

    uploader.resumeFile(uploaderid);
  };

  // 删除指定上传文件
  const removeFile = (uploaderid: string) => {
    if (!uploader) return;
    uploadFileList.value = uploadFileList.value.filter(
      (item) => item.uploaderid !== uploaderid
    );
    uploader.removeFile(uploaderid);
  };
  const handleUploadListStatus = (data: FileUploadResponse) => {
    const { uploaderid, progress, type } = data;
    const index = uploadFileList.value.findIndex(
      (item) => item.uploaderid === uploaderid
    );
    if (index === -1) return;

    switch (type) {
      case 'FileProgress':
        uploadFileList.value[index].progress =
          `${Math.round(Number(progress) * 100)}%`;
        uploadFileList.value[index].status = 'uploading';
        break;
      case 'FileStopped':
        uploadFileList.value[index].status = 'pause';
        break;
      case 'FileStarted':
        uploadFileList.value[index].status = 'uploading';
        break;
      case 'FileSucceed':
        uploadFileList.value[index].status = 'success';
        uploadFileList.value.splice(index, 1);
        // 上传完成后，需要手动清除当前上传插件列表任务，否则无法再次上传同一个视频
        break;
      case 'FileFailed':
        uploadFileList.value[index].status = 'failed';
        break;
    }
  };
  const addFile = (file: File & { uploaderid: string | null }) => {
    if (!uploader) return;
    const upload = uploader.addFile(file, {
      FileStarted: handleUploadListStatus,
      FileProgress: handleUploadListStatus,
      FileSucceed: handleUploadListStatus,
      FileFailed: handleUploadListStatus,
      FileStopped: handleUploadListStatus
    });
    file.uploaderid = upload && upload.id;

    uploadFileList.value = [
      {
        firstImage: '',
        title: file.name,
        duration: '--',
        status: 'pause',
        uploaderid: upload.id,
        uploading: true,
        progress: '0%'
      },
      ...uploadFileList.value
    ];
    resumeFile(upload.id);
  };

  const uploadVideo = async () => {
    const files = await new Promise<File[]>((resolve) => {
      choiceFile({
        fileType: 'vodVideo',
        multiple: true,
        callback: (files) => {
          if (Array.isArray(files)) {
            resolve(files);
          } else {
            resolve([files]);
          }
        }
      });
    });
    if (files.length === 0) return;
    files.forEach((file) => addFile(file));
  };
};
