import type { UploadCredential } from '@/types/secure-video';

/** 根据 OSS/RustFS 凭证与对象 key 生成对外可访问的视频 URL */
export function buildUploadedVideoUrl(
  credential: Pick<
    UploadCredential,
    'domain' | 'provider' | 'endpoint' | 'bucket'
  >,
  key: string
): string {
  if (credential.provider === 'rustfs') {
    const base = (
      credential.endpoint || `http://${credential.domain}`
    ).replace(/\/$/, '');
    const objectKey = key.replace(/^\//, '');
    return `${base}/${credential.bucket}/${objectKey}`;
  }

  const filePath = `https://${credential.domain}/${key}`;
  return filePath
    .replace(
      '//polyvupload.oss-cn-shenzhen.aliyuncs.com',
      '//oss-upload.videocc.net'
    )
    .replace('//ab-upload.polyv.net', '//oss-upload.videocc.net')
    .replace(
      '//polyvupload2.oss-cn-shenzhen.aliyuncs.com',
      '//oss-upload2.videocc.net'
    )
    .replace('//ab-upload2.polyv.net', '//oss-upload2.videocc.net');
}
