import { Injectable, Logger } from '@nestjs/common';
import { createWriteStream } from 'node:fs';
import { finished } from 'node:stream/promises';
import { BucketProperties } from './ali-oss-bucket';
import OSS from 'ali-oss';
import AliClient from '../common/ali-credential';
import apollo from '../config/runtime-settings';

// OSS SDKs typically have a limit of 1000 keys per bulk delete request.
const LIST_BATCH_SIZE = 1000;
/** STS 临时凭证自动刷新间隔（毫秒），应小于凭证有效期 */
const REFRESH_STS_TOKEN_INTERVAL_MS = 5 * 60 * 1000;

type StsCredentials = {
  accessKeyId: string;
  accessKeySecret: string;
  stsToken: string;
};

/** STS 自动刷新间隔，需小于临时凭证有效期（AssumeRole 默认 3600s） */
const STS_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * This service simulates interactions with Aliyun OSS.
 * The methods are rewritten from the Java 'alioss-service' project.
 * In a real application, you would inject and use a configured 'ali-oss' client here.
 */
@Injectable()
export class AliOssService {
  private readonly logger = new Logger(AliOssService.name);

  private async fetchStsCredentials(): Promise<StsCredentials> {
    const credential = await AliClient.getCredential();
    if (!credential?.credentials) {
      throw new Error('Failed to get Aliyun credentials');
    }

    const { accessKeyId, accessKeySecret, securityToken } =
      credential.credentials;

    if (!accessKeyId || !accessKeySecret || !securityToken) {
      throw new Error('Incomplete temporary Aliyun credentials received');
    }

    return {
      accessKeyId,
      accessKeySecret,
      stsToken: securityToken,
    };
  }

  private createStsOssClient(
    bucket: BucketProperties,
    credentials: StsCredentials,
  ): OSS {
    return new OSS({
      region: bucket.region || 'cn-qingdao',
      accessKeyId: credentials.accessKeyId,
      accessKeySecret: credentials.accessKeySecret,
      stsToken: credentials.stsToken,
      bucket: bucket.name,
      refreshSTSToken: async () => this.fetchStsCredentials(),
      refreshSTSTokenInterval: REFRESH_STS_TOKEN_INTERVAL_MS,
    });
  }

  private async getOssClient(bucket: BucketProperties) {
    const credentials = await this.fetchStsCredentials();
    return this.createStsOssClient(bucket, credentials);
  }

  /**
   * 上传图片到OSS（使用AK/SK）
   */
  async uploadImage(
    bucket: BucketProperties,
    objectKey: string,
    content: Buffer | NodeJS.ReadableStream,
    options?: OSS.PutObjectOptions,
  ): Promise<OSS.PutObjectResult> {
    const imageAliyunSetting = apollo.getImageAliyunSettingByBucket(
      bucket.name,
    );
    const { accessKeyId, accessKeySecret, endpoint } = imageAliyunSetting;
    if (!accessKeyId || !accessKeySecret || !endpoint) {
      throw new Error(
        `Incomplete Aliyun credentials for image bucket ${bucket.name}`,
      );
    }
    const client = new OSS({
      accessKeyId,
      accessKeySecret,
      bucket: bucket.name,
      endpoint,
    });
    return client.put(objectKey, content, options);
  }

  /** 下载 OSS 对象到本地文件 */
  async downloadObjectToFile(
    bucket: BucketProperties,
    objectKey: string,
    targetFilePath: string,
  ): Promise<void> {
    const client = await this.getOssClient(bucket);
    const result = await client.getStream(objectKey);
    const readable = result.stream as NodeJS.ReadableStream;
    const writable = createWriteStream(targetFilePath);
    readable.pipe(writable);
    await finished(writable);
  }

  /**
   * 读取对象真实大小（byte，R-F2 素材大小强制）。
   *
   * 走 ali-oss `head` + 响应头 `content-length`（复用既有 STS 凭证，读权限足够）。
   * **不抛异常**：对象不存在 / 无权限 / 网络抖动 / 非 200 一律返回 null 并记 warn，
   * 由调用方决定降级（素材上传/替换按客户端上报值继续，避免读权限波动阻塞主流程）。
   */
  async headObjectSize(
    bucket: BucketProperties,
    objectKey: string,
  ): Promise<number | null> {
    const key = String(objectKey || '').trim();
    if (!key) {
      return null;
    }
    try {
      const client = await this.getOssClient(bucket);
      const result = await client.head(key);
      const headers = (result?.res?.headers ?? {}) as Record<string, unknown>;
      const raw =
        headers['content-length'] ??
        headers['Content-Length'] ??
        (result?.res as { size?: unknown } | undefined)?.size;
      const size = Number(raw);
      if (!Number.isFinite(size) || size < 0) {
        this.logger.warn(
          `OSS head returned no valid content-length. bucket=${bucket.name} key=${key} raw=${String(
            raw,
          )}`,
        );
        return null;
      }
      return size;
    } catch (error) {
      this.logger.warn(
        `OSS head failed. bucket=${bucket.name} key=${key} err=${
          (error as Error)?.message
        }`,
      );
      return null;
    }
  }

  /** 上传本地文件到 OSS（同 key 可覆盖） */
  async uploadFile(
    bucket: BucketProperties,
    objectKey: string,
    localFilePath: string,
    options?: OSS.PutObjectOptions,
  ): Promise<OSS.PutObjectResult> {
    const client = await this.getOssClient(bucket);
    return client.put(objectKey, localFilePath, options);
  }

  /**
   * 用 sourceKey 的内容覆盖 targetKey（#23526 D3 素材替换 / R1 处置）。
   *
   * 优先 CopyObject（服务端复制，不落地临时文件）；
   * STS 角色可能没有 `oss:CopyObject` 权限（运行期未知），
   * 此时回落为「getStream 拉流 → put 到目标 key」，对外语义一致。
   *
   * @returns 实际生效的策略（`copy` / `stream`），供日志/排查区分，不参与业务分支
   */
  async replaceObject(
    bucket: BucketProperties,
    sourceKey: string,
    targetKey: string,
    options?: OSS.PutObjectOptions,
  ): Promise<'copy' | 'stream'> {
    const client = await this.getOssClient(bucket);
    try {
      await client.copy(targetKey, sourceKey, options);
      return 'copy';
    } catch (error) {
      this.logger.warn(
        `OSS CopyObject failed, fallback to stream put. source=${sourceKey} target=${targetKey} err=${
          (error as Error)?.message
        }`,
      );
    }

    const result = await client.getStream(sourceKey);
    await client.put(targetKey, result.stream, options);
    return 'stream';
  }

  /**
   * Deletes a single object from an OSS bucket.
   * This is the NestJS equivalent of the `delete` method in `AliOssDeleteOp.java`.
   * @param bucket The bucket to delete from.
   * @param path The key of the object to delete.
   * @returns A promise that resolves to `true` on success. Note: If the file doesn't exist, it's considered a success.
   */
  async delete(bucket: BucketProperties, path: string): Promise<boolean> {
    const failures = await this.deleteList(bucket, [path]);
    return failures.length === 0;
  }

  /**
   * Deletes multiple objects from an OSS bucket.
   * This is the NestJS equivalent of the `deleteList` method in `AliOssDeleteOp.java`.
   * @param bucket The bucket to delete from.
   * @param paths An array of object keys to delete.
   * @returns A promise that resolves to a list of paths that FAILED to be deleted. An empty list indicates success.
   */
  async deleteList(
    bucket: BucketProperties,
    paths: string[],
  ): Promise<string[]> {
    if (!paths || paths.length === 0) {
      throw new Error('Paths to delete cannot be null or empty.');
    }

    const failedDeletions: string[] = [];
    let currentIndex = 0;

    try {
      for (
        currentIndex = 0;
        currentIndex < paths.length;
        currentIndex += LIST_BATCH_SIZE
      ) {
        const batch = paths.slice(currentIndex, currentIndex + LIST_BATCH_SIZE);

        const client = await this.getOssClient(bucket);
        // The real ali-oss library returns successfully deleted keys.
        await client.deleteMulti(batch, { quiet: true });
      }
    } catch (error) {
      this.logger.error(
        `Error during OSS batch deletion at index ${currentIndex}. All subsequent files will be marked as failed.`,
        (error as Error)?.stack,
      );
      // If a batch fails with a runtime error, all remaining paths are considered failed.
      const remainingPaths = paths.slice(currentIndex);
      console.log('error', error);
      failedDeletions.push(...remainingPaths);
    }

    this.logger.log(
      `Deleted OSS files. Bucket=${bucket.name}, Total=${paths.length}, Failed=${failedDeletions.length}`,
    );
    return failedDeletions;
  }
}
