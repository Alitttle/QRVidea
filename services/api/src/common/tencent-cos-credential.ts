import { getCredential } from 'qcloud-cos-sts';
import { outputLogger } from './initLogger';
import type { TencentCosBucketConfig } from '../config/interface';

export type TencentCosStsResult = {
  credentials: {
    tmpSecretId: string;
    tmpSecretKey: string;
    sessionToken: string;
  };
  startTime: number;
  expiredTime: number;
};

function getAppIdFromBucket(bucket: string): string {
  const idx = bucket.lastIndexOf('-');
  return idx >= 0 ? bucket.slice(idx + 1) : bucket;
}

function buildUploadPolicy(
  bucketConfig: TencentCosBucketConfig,
  allowPrefix: string,
) {
  const appId = getAppIdFromBucket(bucketConfig.bucket);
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
        ],
        effect: 'allow',
        principal: { qcs: ['*'] },
        resource: [
          `qcs::cos:${bucketConfig.region}:uid/${appId}:${bucketConfig.bucket}/${allowPrefix}`,
        ],
      },
    ],
  };
}

export async function getTencentCosStsCredential(options: {
  secretId: string;
  secretKey: string;
  durationSeconds: number;
  bucketConfig: TencentCosBucketConfig;
  allowPrefix: string;
}): Promise<TencentCosStsResult | undefined> {
  const { secretId, secretKey, durationSeconds, bucketConfig, allowPrefix } =
    options;

  if (!secretId || !secretKey) {
    outputLogger.error('腾讯云 COS SecretId/SecretKey 未配置');
    return undefined;
  }
  if (!bucketConfig.bucket || !bucketConfig.region) {
    outputLogger.error('腾讯云 COS bucket/region 未配置');
    return undefined;
  }

  const maxRetries = 3;
  for (let retryCount = 0; retryCount < maxRetries; retryCount++) {
    try {
      const result = await getCredential({
        secretId,
        secretKey,
        durationSeconds,
        policy: buildUploadPolicy(bucketConfig, allowPrefix),
      });
      return result as TencentCosStsResult;
    } catch (error) {
      outputLogger.error(
        `腾讯云 COS 获取 STS 失败${retryCount > 0 ? `，第 ${retryCount + 1} 次重试` : ''}`,
        error,
      );
      if (retryCount < maxRetries - 1) {
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * (retryCount + 1)),
        );
      }
    }
  }
  return undefined;
}

/** 将 STS 结果格式化为前端 COS SDK 可用的凭证字段（兼容原 OSS 字段名） */
export function formatStsForClient(
  sts: TencentCosStsResult,
  bucketConfig: TencentCosBucketConfig,
  dir: string,
  extra?: { cdnDomain?: string },
) {
  const { credentials, expiredTime } = sts;
  return {
    provider: 'tencent-cos' as const,
    accessKeyId: credentials.tmpSecretId,
    accessKeySecret: credentials.tmpSecretKey,
    securityToken: credentials.sessionToken,
    expiration: new Date(expiredTime * 1000).toISOString(),
    dir,
    bucket: bucketConfig.bucket,
    region: bucketConfig.region,
    /** 兼容旧前端读取 endpoint 作为 region */
    endpoint: bucketConfig.region,
    /** 与 global-live-server host 同义；前端历史上用 domain 拼 URL */
    host: bucketConfig.host,
    domain: bucketConfig.host,
    ...extra,
  };
}
