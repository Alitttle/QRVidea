import COS from 'cos-js-sdk-v5';
import type { MaterialUploadCredential } from '@/types/material';
import type { UploadCredential } from '@/types/secure-video';

function resolveMaterialCdnDomain(): string {
  return String(
    import.meta.env.VITE_MATERIAL_CDN_DOMAIN || 'static.kingswayvideo.com'
  )
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
}

export type CosUploadCredential = UploadCredential | MaterialUploadCredential;

export function getCosRegion(credential: Pick<CosUploadCredential, 'region' | 'endpoint'>): string {
  return credential.region || credential.endpoint;
}

export function createCosClient(credential: Pick<CosUploadCredential, 'accessKeyId' | 'accessKeySecret' | 'securityToken'>): COS {
  return new COS({
    SecretId: credential.accessKeyId,
    SecretKey: credential.accessKeySecret,
    SecurityToken: credential.securityToken
  });
}

export function cosUploadFile(
  client: COS,
  options: {
    credential: Pick<CosUploadCredential, 'bucket' | 'region' | 'endpoint'>;
    key: string;
    body: File | Blob;
    timeout?: number;
    onProgress?: (percent: number) => void;
  }
): Promise<COS.UploadFileResult> {
  const { credential, key, body, timeout, onProgress } = options;
  return new Promise((resolve, reject) => {
    client.uploadFile(
      {
        Bucket: credential.bucket,
        Region: getCosRegion(credential),
        Key: key,
        Body: body,
        ...(timeout ? { Timeout: timeout } : {}),
        onProgress: (info) => {
          if (onProgress && info.total > 0) {
            onProgress(info.loaded / info.total);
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

export function cosPutObject(
  client: COS,
  options: {
    credential: CosUploadCredential;
    key: string;
    body: File | Blob;
  }
): Promise<COS.PutObjectResult> {
  const { credential, key, body } = options;
  return new Promise((resolve, reject) => {
    client.putObject(
      {
        Bucket: credential.bucket,
        Region: getCosRegion(credential),
        Key: key,
        Body: body
      },
      (err, data) => {
        if (err) reject(err);
        else resolve(data);
      }
    );
  });
}

export function buildCosPublicUrl(
  credential: CosUploadCredential,
  objectKey: string
): string {
  // 私有化 RustFS：path-style 公网 URL
  if (credential.provider === 'rustfs') {
    const base = (
      credential.endpoint ||
      (credential.domain ? `http://${credential.domain}` : '') ||
      (credential.host ? `http://${credential.host}` : '')
    ).replace(/\/$/, '');
    const key = objectKey.replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
    return `${base}/${encodeURIComponent(credential.bucket)}/${key}`;
  }

  const rawDomain =
    ('cdnDomain' in credential && credential.cdnDomain) ||
    credential.domain ||
    resolveMaterialCdnDomain();
  const domain = String(rawDomain)
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  return `https://${domain}/${objectKey}`;
}
