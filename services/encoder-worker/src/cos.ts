import * as fs from 'fs';
import COS from 'cos-nodejs-sdk-v5';
import { createReadStream, statSync } from 'fs';
import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getCredential } from 'qcloud-cos-sts';
import { ACCOUNT_ID, HEIGHT, WIDTH, INDEX } from './constants';
import logger from './log';
import { decideCosUploadEvent } from './cos-upload-gate';

export type StorageProviderKind = 'cos' | 'rustfs';

export type BucketConfig = {
  secretId: string;
  secretKey: string;
  proxy: string;
  host: string;
  cdnHost: string;
  durationSeconds: number;
  bucket: string;
  region: string;
  allowPrefix: string;
  type: string;
  docType: string;
};

type ProgressCallback = (
  error: null | string,
  progressData?: COS.ProgressInfo,
) => void;

const envOr = (key: string, fallback: string): string =>
  process.env[key]?.trim() || fallback;

export function resolveStorageProvider(): StorageProviderKind {
  const raw = (process.env.STORAGE_PROVIDER || 'cos').toLowerCase();
  return raw === 'rustfs' ? 'rustfs' : 'cos';
}

/**
 * COS env with cloud hardcoded fallbacks.
 * When STORAGE_PROVIDER=rustfs, never fall back to cloud COS keys (return empty).
 */
function cosEnvOr(key: string, cloudFallback: string): string {
  if (resolveStorageProvider() === 'rustfs') {
    return process.env[key]?.trim() || '';
  }
  return envOr(key, cloudFallback);
}

/** Cloud defaults kept as fallbacks so existing K8s Jobs keep working without new env. */
export const sourceConfig: BucketConfig = {
  secretId: cosEnvOr('COS_SECRET_ID', ''),
  secretKey: cosEnvOr('COS_SECRET_KEY', ''),
  proxy: '',
  durationSeconds: 1800,
  bucket: cosEnvOr('COS_SOURCE_BUCKET', 'ksway-vod-src-1304028096'),
  host: cosEnvOr(
    'COS_SOURCE_HOST',
    'ksway-vod-src-1304028096.cos.na-siliconvalley.myqcloud.com',
  ),
  cdnHost: cosEnvOr(
    'COS_SOURCE_CDN_HOST',
    'https://video-source.kingswayvideo.com',
  ),
  region: cosEnvOr('COS_SOURCE_REGION', 'na-siliconvalley'),
  allowPrefix: '*',
  type: 'vod',
  docType: 'video',
};

const videoConfig: BucketConfig = {
  secretId: cosEnvOr('COS_SECRET_ID', ''),
  secretKey: cosEnvOr('COS_SECRET_KEY', ''),
  proxy: '',
  host: cosEnvOr(
    'COS_MP4_HOST',
    'https://cos-gg-ksway-vod-mp4.kingswayvideo.com',
  ),
  cdnHost: cosEnvOr('COS_MP4_CDN_HOST', 'https://video.kingswayvideo.com'),
  durationSeconds: 1800,
  bucket: cosEnvOr('COS_MP4_BUCKET', 'ksway-vod-mp4-1304028096'),
  region: cosEnvOr('COS_MP4_REGION', 'na-siliconvalley'),
  allowPrefix: '*',
  type: 'vod',
  docType: 'mp4',
};

const imageConfig: BucketConfig = {
  secretId: cosEnvOr('COS_SECRET_ID', ''),
  secretKey: cosEnvOr('COS_SECRET_KEY', ''),
  proxy: '',
  host: cosEnvOr('COS_IMAGE_HOST', 'cos-gg-ksway-static.kingswayvideo.com'),
  cdnHost: cosEnvOr('COS_IMAGE_CDN_HOST', 'https://static.kingswayvideo.com'),
  durationSeconds: 1800,
  bucket: cosEnvOr('COS_IMAGE_BUCKET', 'kingsway-static-1304028096'),
  region: cosEnvOr('COS_IMAGE_REGION', 'na-siliconvalley'),
  allowPrefix: '*',
  type: 'vod',
  docType: 'image',
};

function requireRustfsEnv(key: string): string {
  const v = process.env[key]?.trim();
  if (!v) {
    throw new Error(
      `STORAGE_PROVIDER=rustfs requires ${key} (refusing cloud COS key fallback)`,
    );
  }
  return v;
}

function rustfsEndpoint(): string {
  const endpoint =
    process.env.RUSTFS_ENDPOINT?.trim() ||
    process.env.RUSTFS_INTERNAL_ENDPOINT?.trim();
  if (!endpoint) {
    throw new Error(
      'STORAGE_PROVIDER=rustfs requires RUSTFS_ENDPOINT or RUSTFS_INTERNAL_ENDPOINT',
    );
  }
  return endpoint;
}

function rustfsPublicBase(): string {
  return (
    process.env.RUSTFS_PUBLIC_ENDPOINT?.trim() ||
    process.env.RUSTFS_CDN_HOST?.trim() ||
    rustfsEndpoint()
  ).replace(/\/$/, '');
}

function rustfsMp4Bucket(): string {
  return envOr('RUSTFS_BUCKET_MP4', 'vod-mp4');
}

function rustfsImageBucket(): string {
  return envOr('RUSTFS_BUCKET_IMAGE', 'vod-material');
}

function createRustfsClient(): S3Client {
  const accessKeyId = requireRustfsEnv('RUSTFS_ACCESS_KEY');
  const secretAccessKey = requireRustfsEnv('RUSTFS_SECRET_KEY');
  return new S3Client({
    endpoint: rustfsEndpoint(),
    region: envOr('RUSTFS_REGION', 'us-east-1'),
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true,
  });
}

function publicObjectUrl(bucket: string, key: string): string {
  const base = rustfsPublicBase();
  return `${base}/${bucket}/${key}`;
}

export function uploadMp4(options: {
  id: string;
  sourceUrl: string;
  callback: ProgressCallback;
  /** 分片已收成对象之后才调用，用于 encode-video-callback */
  onUploaded?: (size: number) => void;
}) {
  const { id, sourceUrl, callback, onUploaded } = options;
  const dir = `${ACCOUNT_ID}/${id}/${WIDTH}_${HEIGHT}_${INDEX}.mp4`;
  if (resolveStorageProvider() === 'rustfs') {
    return uploadRustfsFile({
      sourceUrl,
      callback,
      onUploaded,
      bucket: rustfsMp4Bucket(),
      key: dir,
    });
  }
  return uploadFile({
    sourceUrl,
    callback,
    onUploaded,
    config: videoConfig,
    dir,
  });
}

export function uploadImage(id: string, imageUrl: string) {
  return new Promise<string>((resolve, reject) => {
    const dir = `${ACCOUNT_ID}/vod/${id}/scritePicture.jpg`;
    const onDone = (url: string) => resolve(url);
    const onFail = () => reject();

    if (resolveStorageProvider() === 'rustfs') {
      uploadRustfsFile({
        sourceUrl: imageUrl,
        bucket: rustfsImageBucket(),
        key: dir,
        callback: (error, progressData) => {
          if (error) {
            logger.error({ type: 'rustfsUploadImage', error });
            onFail();
            return;
          }
          logger.info({ type: 'rustfsUploadImage', progressData });
        },
        done: onDone,
      });
      return;
    }

    uploadFile({
      sourceUrl: imageUrl,
      config: imageConfig,
      dir,
      callback: function (error, progressData) {
        if (error) {
          logger.error({ type: 'cosUploadImage', error });
          onFail();
          return;
        }
        logger.info({ type: 'cosUploadImage', progressData });
      },
      done: onDone,
    });
  });
}

export function uploadFile(options: {
  sourceUrl: string;
  config: BucketConfig;
  dir: string;
  callback: ProgressCallback;
  onUploaded?: (size: number) => void;
  done?: (url: string) => void;
}) {
  const { sourceUrl, callback, config, dir, done, onUploaded } = options;
  const cos = getCos(callback, config);

  const url = `${config.cdnHost}/${dir}`;
  let settled = false;
  cos.uploadFile({
    Bucket: config.bucket,
    Region: config.region,
    Key: dir,
    StorageClass: 'STANDARD',
    FilePath: sourceUrl,
    onProgress: (progressData: COS.ProgressInfo) => {
      const decision = decideCosUploadEvent({
        kind: 'progress',
        percent: progressData.percent,
      });
      if (decision.action !== 'progress') {
        return;
      }
      callback(null, progressData);
    },
    onFileFinish: (err: Error, data, finishOptions) => {
      if (settled) {
        return;
      }
      settled = true;
      const decision = decideCosUploadEvent({
        kind: 'file-finish',
        error: err ? err.message : null,
      });
      if (decision.action === 'failed') {
        logger.error({ type: 'cosUploadFileFinish', err, finishOptions });
        callback(err.message);
        return;
      }
      logger.info({ type: 'cosUploadFileFinish', data, finishOptions });
      let total = 0;
      try {
        total = fs.statSync(sourceUrl).size;
      } catch {
        total = 0;
      }
      if (onUploaded) {
        onUploaded(total);
      }
      if (done) {
        done(url);
      }
    },
  });
  return url;
}

function uploadRustfsFile(options: {
  sourceUrl: string;
  bucket: string;
  key: string;
  callback: ProgressCallback;
  onUploaded?: (size: number) => void;
  done?: (url: string) => void;
}): string {
  const { sourceUrl, bucket, key, callback, onUploaded, done } = options;
  const url = publicObjectUrl(bucket, key);
  const client = createRustfsClient();
  const fileSize = statSync(sourceUrl).size;

  const upload = new Upload({
    client,
    params: {
      Bucket: bucket,
      Key: key,
      Body: createReadStream(sourceUrl),
      ContentType: key.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4',
    },
  });

  upload.on('httpUploadProgress', (progress) => {
    const loaded = progress.loaded || 0;
    const total = progress.total || fileSize || 0;
    const percent = total > 0 ? loaded / total : 0;
    const decision = decideCosUploadEvent({
      kind: 'progress',
      percent,
    });
    if (decision.action !== 'progress') {
      return;
    }
    callback(null, {
      loaded,
      total,
      speed: 0,
      percent,
    } as COS.ProgressInfo);
  });

  upload
    .done()
    .then((data) => {
      logger.info({ type: 'rustfsUploadFileFinish', data, bucket, key });
      if (onUploaded) {
        onUploaded(fileSize);
      }
      if (done) {
        done(url);
      }
    })
    .catch((err: Error) => {
      logger.error({ type: 'rustfsUploadFileFinish', err, bucket, key });
      callback(err.message || String(err));
    });

  return url;
}

function getCos(callback: ProgressCallback, config: BucketConfig) {
  return new COS({
    getAuthorization: function (_options, cb) {
      getCOSCredential(ACCOUNT_ID, config)
        .then((result) => {
          cb({
            TmpSecretId: result.credentials.tmpSecretId,
            TmpSecretKey: result.credentials.tmpSecretKey,
            SecurityToken: result.credentials.sessionToken,
            StartTime: result.startTime,
            ExpiredTime: result.expiredTime,
          });
        })
        .catch((error) => {
          console.error(error);
          callback(error.message);
        });
    },
  });
}

async function getCOSCredential(userId: string, config: BucketConfig) {
  const result = await getCredential({
    secretId: config.secretId,
    secretKey: config.secretKey,
    proxy: config.proxy,
    policy: getPolicy(config),
    durationSeconds: config.durationSeconds,
  });
  return {
    region: config.region,
    bucket: config.bucket,
    dir: `/${userId}/${config.type}/${config.docType}`,
    ...result,
  };
}

function getPolicy(config: BucketConfig) {
  const appId = config.bucket.substr(1 + config.bucket.lastIndexOf('-'));
  return {
    version: '2.0',
    statement: [
      {
        action: [
          'name/cos:PutObject',
          'name/cos:PostObject',
          'name/cos:InitiateMultipartUpload',
          'name/cos:ListMultipartUploads',
          'name/cos:ListParts',
          'name/cos:UploadPart',
          'name/cos:CompleteMultipartUpload',
          'name/ci:CreateAuditingTextJob',
          'name/ci:CreateMediaBucket',
        ],
        effect: 'allow',
        principal: { qcs: ['*'] },
        resource: [
          'qcs::cos:' +
            config.region +
            ':uid/' +
            appId +
            ':' +
            config.bucket +
            '/' +
            config.allowPrefix,
          'qcs::ci:' +
            config.region +
            ':uid/' +
            appId +
            ':bucket/' +
            config.bucket +
            '/*',
        ],
      },
    ],
  };
}
