import type { MaterialReplaceCredential } from '@/types/material';
import { createRustfsUploader } from '@/components/upload-video/rustfs-upload';
import { cosUploadFile, createCosClient } from '@/tools/cos-client';

export async function uploadMaterialReplacement(file: File, credential: MaterialReplaceCredential, onProgress: (ratio: number) => void) {
  const upload = credential.upload;
  if (upload.provider === 'rustfs') {
    await createRustfsUploader(file, credential.tempKey, upload).start(onProgress);
    return;
  }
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
    credential: cosCredential, key: credential.tempKey, body: file,
    timeout: 30 * 60 * 1000, onProgress
  });
}
