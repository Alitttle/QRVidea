import { Injectable, Logger } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { createRustfsPostPolicy } from './rustfs-post-policy';
import config from '../config';
import type { RustfsConfig } from '../config/interface';
import { parseRustfsObjectRef } from './rustfs-object-url';
import {
  StorageProvider,
  UploadCredentialResult,
} from './storage-provider.interface';

const PRESIGN_EXPIRES = 3600;

@Injectable()
export class RustfsProvider implements StorageProvider {
  private readonly logger = new Logger(RustfsProvider.name);
  private readonly rustfs: RustfsConfig;
  private readonly internalClient: S3Client;
  private readonly publicClient: S3Client;

  constructor() {
    const rustfsConfig = config.rustfsConfig;
    if (!rustfsConfig) {
      throw new Error('rustfsConfig is required for RustfsProvider');
    }
    this.rustfs = rustfsConfig;
    this.internalClient = this.createClient(rustfsConfig.internalEndpoint);
    this.publicClient = this.createClient(rustfsConfig.publicEndpoint);
  }

  private createClient(endpoint: string) {
    return new S3Client({
      endpoint,
      region: this.rustfs.region || 'us-east-1',
      credentials: {
        accessKeyId: this.rustfs.accessKey,
        secretAccessKey: this.rustfs.secretKey,
      },
      forcePathStyle: true,
    });
  }

  private bucketName(bucket: 'video' | 'mp4' | 'material') {
    return this.rustfs.buckets[bucket];
  }

  async getVideoUploadCredential(): Promise<UploadCredentialResult | null> {
    const dir = `${this.getVideoDir()}${randomUUID()}/`;
    const key = `${dir}\${filename}`;
    return this.buildPresignCredential('video', dir, key);
  }

  async getMaterialUploadCredential(
    userId: string,
    hasDate = true,
  ): Promise<UploadCredentialResult | null> {
    const dir = `${this.getMaterialDir(userId, hasDate)}${randomUUID()}/`;
    const key = `${dir}\${filename}`;
    return this.buildPresignCredential('material', dir, key, {
      cdnDomain: config.materialCdnDomain || undefined,
    });
  }

  private async buildPresignCredential(
    bucket: 'video' | 'mp4' | 'material',
    dir: string,
    keyTemplate: string,
    extra?: { cdnDomain?: string },
  ): Promise<UploadCredentialResult> {
    const bucketName = this.bucketName(bucket);
    const postPolicy = createRustfsPostPolicy({
      endpoint: this.rustfs.publicEndpoint,
      bucket: bucketName,
      region: this.rustfs.region || 'us-east-1',
      accessKey: this.rustfs.accessKey,
      secretKey: this.rustfs.secretKey,
      dir,
      expiresIn: PRESIGN_EXPIRES,
      maxBytes: (bucket === 'video' ? 500 : 200) * 1024 * 1024,
    });
    const host = this.rustfs.publicEndpoint.replace(/^https?:\/\//, '');
    return {
      provider: 'rustfs',
      accessKeyId: this.rustfs.accessKey,
      expiration: new Date(Date.now() + PRESIGN_EXPIRES * 1000).toISOString(),
      dir,
      bucket: bucketName,
      region: this.rustfs.region || 'us-east-1',
      endpoint: this.rustfs.publicEndpoint,
      host,
      domain: host,
      postPolicy,
      ...extra,
    };
  }

  async uploadObject(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
    body: Buffer | NodeJS.ReadableStream;
    contentType?: string;
  }): Promise<string | null> {
    try {
      const upload = new Upload({
        client: this.internalClient,
        params: {
          Bucket: this.bucketName(options.bucket),
          Key: options.key,
          Body: options.body as Readable | Buffer,
          ContentType: options.contentType,
        },
      });
      await upload.done();
      return this.getPublicUrl({
        bucket: options.bucket,
        key: options.key,
      });
    } catch (error) {
      this.logger.error(
        `RustFS upload failed: ${options.key}`,
        (error as Error)?.stack,
      );
      return null;
    }
  }

  async deleteObject(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
  }): Promise<boolean> {
    try {
      await this.internalClient.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName(options.bucket),
          Key: options.key,
        }),
      );
      return true;
    } catch (error) {
      this.logger.error(
        `RustFS delete failed: ${options.key}`,
        (error as Error)?.stack,
      );
      return false;
    }
  }

  getPublicUrl(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
  }): string {
    const base = this.rustfs.publicEndpoint.replace(/\/$/, '');
    return `${base}/${this.bucketName(options.bucket)}/${options.key}`;
  }

  /**
   * 私有桶无法裸 URL 访问；给 ffprobe/编码器签发内网 GET 预签名地址。
   */
  async presignGet(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
    expiresIn?: number;
  }): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName(options.bucket),
      Key: options.key,
    });
    return getSignedUrl(this.internalClient, command, {
      expiresIn: options.expiresIn ?? PRESIGN_EXPIRES,
    });
  }

  /** 从公网 path-style URL 或 ossFilePath 解析 bucket/key */
  parseObjectRef(raw: string) {
    return parseRustfsObjectRef(raw, this.rustfs.buckets);
  }

  /**
   * 将浏览器可见的 public URL 转为容器内可拉流的预签名 URL。
   * 失败时返回原 URL（由调用方处理错误）。
   */
  async resolveReadableUrl(sourceUrl: string): Promise<string> {
    const parsed = this.parseObjectRef(sourceUrl);
    if (!parsed) {
      return sourceUrl;
    }
    return this.presignGet(parsed);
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
}
