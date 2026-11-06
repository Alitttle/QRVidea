import type { UploadCredential } from '@/types/secure-video';
import COS from 'cos-js-sdk-v5';

function createCosClient(credential: UploadCredential): COS {
  return new COS({
    SecretId: credential.accessKeyId,
    SecretKey: credential.accessKeySecret,
    SecurityToken: credential.securityToken
  });
}

function getRegion(credential: UploadCredential): string {
  return credential.region || credential.endpoint;
}

/** 单文件分片上传到腾讯云 COS */
export function createCosUploader(
  file: File,
  key: string,
  credential: UploadCredential
) {
  let paused = false;
  let taskId: string | undefined;
  let abortFn: (() => void) | null = null;
  const client = createCosClient(credential);
  const region = getRegion(credential);

  async function start(onProgress: (p: number) => void) {
    paused = false;
    const MAX_RETRY_COUNT = 3;
    let retryCount = 0;
    let lastError: unknown = null;

    function uploadOnce(partSize: number): Promise<COS.UploadFileResult> {
      return new Promise<COS.UploadFileResult>((resolve, reject) => {
        client.uploadFile(
          {
            Bucket: credential.bucket,
            Region: region,
            Key: key,
            Body: file,
            SliceSize: partSize,
            onTaskReady: (id) => {
              taskId = id;
            },
            onProgress: (info) => {
              const percent = info.total > 0 ? info.loaded / info.total : 0;
              onProgress(percent);
              if (paused && abortFn) {
                abortFn();
              }
            }
          },
          (err, data) => {
            if (err) reject(err);
            else resolve(data);
          }
        );
      });
    }

    while (retryCount <= MAX_RETRY_COUNT) {
      try {
        if (retryCount > 0) {
          const delay = Math.min(1000 * Math.pow(2, retryCount - 1), 4000);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }

        let partSize = 1024 * 1024;
        if (file.size > 100 * 1024 * 1024) {
          partSize = 3 * 1024 * 1024;
        } else if (file.size > 10 * 1024 * 1024) {
          partSize = 2 * 1024 * 1024;
        }

        const result = await uploadOnce(partSize);

        return result;
      } catch (error: unknown) {
        lastError = error;
        if (retryCount >= MAX_RETRY_COUNT) {
          throw new Error(
            `上传失败，已重试 ${MAX_RETRY_COUNT} 次: ${
              (error as Error)?.message || '未知错误'
            }`
          );
        }
        retryCount++;
      }
    }

    throw lastError || new Error('上传失败');
  }

  function pause() {
    paused = true;
    if (taskId) {
      client.pauseTask(taskId);
    }
  }

  async function resume() {
    paused = false;
    if (taskId) {
      client.restartTask(taskId);
    }
    if (abortFn) {
      abortFn();
    }
  }

  function cancel() {
    paused = false;
    if (taskId) {
      client.cancelTask(taskId);
      taskId = undefined;
    }
    abortFn = null;
  }

  return {
    start,
    pause,
    resume,
    cancel,
    getCheckpoint: () => undefined,
    isPaused: () => paused
  };
}

/** @deprecated 使用 createCosUploader */
export const createAliOssUploader = createCosUploader;
