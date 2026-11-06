import { Injectable, Logger } from '@nestjs/common';
import COS, { UploadBody } from 'cos-nodejs-sdk-v5';
import { Readable } from 'node:stream';
import config from '../config';
import {
  formatStsForClient,
  getTencentCosStsCredential,
  TencentCosStsResult,
} from '../common/tencent-cos-credential';
import type { TencentCosBucketConfig } from '../config/interface';
import {
  StorageProvider,
  UploadCredentialResult,
} from './storage-provider.interface';

@Injectable()
export class TencentCosProvider implements StorageProvider {
  private readonly logger = new Logger(TencentCosProvider.name);
  private readonly cosConfig = config.cosConfig;

  async getVideoUploadCredential(): Promise<UploadCredentialResult | null> {
    const sts = await getTencentCosStsCredential({
      secretId: this.cosConfig.secretId,
      secretKey: this.cosConfig.secretKey,
      durationSeconds: this.cosConfig.durationSeconds,
      bucketConfig: this.cosConfig.vod.video,
      allowPrefix: this.cosConfig.vod.video.allowPrefix,
    });
    if (!sts?.credentials) {
      return null;
    }
    const dir = this.getVideoDir();
    return formatStsForClient(sts, this.cosConfig.vod.video, dir);
  }

  async getMaterialUploadCredential(
    userId: string,
    hasDate = true,
  ): Promise<UploadCredentialResult | null> {
    const allowPrefix = `${userId}/uploadmaterial/*`;
    const sts = await getTencentCosStsCredential({
      secretId: this.cosConfig.secretId,
      secretKey: this.cosConfig.secretKey,
      durationSeconds: this.cosConfig.durationSeconds,
      bucketConfig: this.cosConfig.material,
      allowPrefix,
    });
    if (!sts?.credentials) {
      return null;
    }
    const dir = this.getMaterialDir(userId, hasDate);
    return formatStsForClient(sts, this.cosConfig.material, dir, {
      cdnDomain: config.materialCdnDomain,
    });
  }

  async uploadObject(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
    body: Buffer | NodeJS.ReadableStream;
    contentType?: string;
  }): Promise<string | null> {
    const bucketConfig = this.resolveBucket(options.bucket);
    const { secretId, secretKey } = this.cosConfig;
    if (!secretId || !secretKey || !bucketConfig.bucket) {
      this.logger.error('腾讯云 COS 未配置');
      return null;
    }
    try {
      const cos = new COS({ SecretId: secretId, SecretKey: secretKey });
      await new Promise<void>((resolve, reject) => {
        cos.putObject(
          {
            Bucket: bucketConfig.bucket,
            Region: bucketConfig.region,
            Key: options.key,
            Body: options.body as UploadBody,
            ContentType: options.contentType,
          },
          (err) => {
            if (err) {
              reject(
                err instanceof Error ? err : new Error('putObject failed'),
              );
              return;
            }
            resolve();
          },
        );
      });
      return this.getPublicUrl({ bucket: options.bucket, key: options.key });
    } catch (error) {
      this.logger.error(
        `COS upload failed: ${options.key}`,
        (error as Error)?.stack,
      );
      return null;
    }
  }

  async deleteObject(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
  }): Promise<boolean> {
    const bucketConfig = this.resolveBucket(options.bucket);
    const { secretId, secretKey } = this.cosConfig;
    if (!secretId || !secretKey) {
      return false;
    }
    try {
      const cos = new COS({ SecretId: secretId, SecretKey: secretKey });
      await new Promise<void>((resolve, reject) => {
        cos.deleteObject(
          {
            Bucket: bucketConfig.bucket,
            Region: bucketConfig.region,
            Key: options.key,
          },
          (err) => {
            if (err) {
              reject(
                err instanceof Error ? err : new Error('deleteObject failed'),
              );
              return;
            }
            resolve();
          },
        );
      });
      return true;
    } catch (error) {
      this.logger.error(
        `COS delete failed: ${options.key}`,
        (error as Error)?.stack,
      );
      return false;
    }
  }

  getPublicUrl(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
  }): string {
    const bucketConfig = this.resolveBucket(options.bucket);
    return bucketConfig.host
      ? `https://${bucketConfig.host}/${options.key}`
      : '';
  }

  /** 供 CosService 缓存 STS 时复用 */
  async fetchSts(
    bucketConfig: TencentCosBucketConfig,
    allowPrefix: string,
  ): Promise<TencentCosStsResult | undefined> {
    return getTencentCosStsCredential({
      secretId: this.cosConfig.secretId,
      secretKey: this.cosConfig.secretKey,
      durationSeconds: this.cosConfig.durationSeconds,
      bucketConfig,
      allowPrefix,
    });
  }

  getVideoDir() {
    const date = new Date();
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `uploadvideo/${year}${month.toString().padStart(2, '0')}${day
      .toString()
      .padStart(2, '0')}/`;
  }

  getMaterialDir(userId: string, hasDate = true) {
    if (!hasDate) {
      return `${userId}/uploadmaterial/`;
    }
    const date = new Date();
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${userId}/uploadmaterial/${year}${month
      .toString()
      .padStart(2, '0')}${day.toString().padStart(2, '0')}/`;
  }

  private resolveBucket(
    bucket: 'video' | 'mp4' | 'material',
  ): TencentCosBucketConfig {
    if (bucket === 'material') {
      return this.cosConfig.material;
    }
    if (bucket === 'mp4') {
      return this.cosConfig.vod.mp4;
    }
    return this.cosConfig.vod.video;
  }
}

export type { Readable };
