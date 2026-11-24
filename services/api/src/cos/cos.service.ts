import { Injectable, Logger } from '@nestjs/common';
import COS from 'cos-nodejs-sdk-v5';
import { Readable } from 'node:stream';
import { portResult } from '../common/common';
import { outputLogger } from '../common/initLogger';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import {
  STS_CREDENTIAL,
  MATERIAL_STS_CREDENTIAL,
} from '../common/redisStaticVal';
import { parseJson } from '../common/utils';
import config from '../config';
import apollo from '../config/runtime-settings';
import type { TencentCosBucketConfig } from '../config/interface';
import {
  getTencentCosStsCredential,
  type TencentCosStsResult,
} from '../common/tencent-cos-credential';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import type { UploadCredentialResult } from '../storage/storage-provider.interface';
import { RustfsProvider } from '../storage/rustfs.provider';
import { parseRustfsObjectRef } from '../storage/rustfs-object-url';
import { TencentCosProvider } from '../storage/tencent-cos.provider';
import { createHmac, randomUUID } from 'crypto';
import { PortResultType } from '../common/common';
import { PostPolicyDto } from './dto/post-policy.dto';
import {
  DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE,
  IUploadSetting,
} from '../common/apollo/upload-setting';
import { MaterialPostPolicyType } from './dto/get-material-post-policy-query.dto';

const aliyunSetting = apollo.getAliyunSetting();

const PREVIEW_URL_DELETE_AFTER_MS = 24 * 60 * 60 * 1000; // 1 天
const REFRESH_TIME = 1800;

/** 素材桶（与 getMeterialCredential 一致，勿散落硬编码） */
export const MATERIAL_BUCKET = 'cuplayer-material';
export const MATERIAL_ENDPOINT = 'oss-cn-shenzhen.aliyuncs.com';
export const MATERIAL_DOMAIN = `${MATERIAL_BUCKET}.${MATERIAL_ENDPOINT}`;
const MATERIAL_HOST = `https://${MATERIAL_DOMAIN}`;

/** 素材 PostObject 按类型大小上限（D24 + D40 html ≈2MB，byte） */
export const MATERIAL_MAX_FILE_SIZE: Record<MaterialPostPolicyType, number> = {
  image: 50 * 1024 * 1024,
  audio: 200 * 1024 * 1024,
  pdf: 100 * 1024 * 1024,
  html: 2 * 1024 * 1024,
};

/**
 * 素材大小上限的**唯一取值入口**（R-F2 单一真源）。
 *
 * 上传（PostObject policy `content-length-range` / STS 直传 finalize 校验）、替换凭证下发、
 * `/cos/get-meterial-credential` 下发给前端，全部经这里取阈值，禁止再直接读 `MATERIAL_MAX_FILE_SIZE`
 * 或在别处复制一份同值表（`cuplayer-admin` 的 `MATERIAL_SIZE_LIMITS` 仅作后端未升级时的兜底）。
 */
export function resolveMaterialMaxFileSize(
  type: MaterialPostPolicyType,
): number {
  return MATERIAL_MAX_FILE_SIZE[type];
}

/** 上限的人类可读文案（如 100MB），供超限失败文案复用 */
function formatMaterialSizeLimit(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return Number.isInteger(mb) ? `${mb}MB` : `${bytes}字节`;
}

/**
 * 素材超限的统一文案（R-F2）：服务端 `portResult.fail` 与前端提示同一口径。
 * 例：`文件超过大小限制（最大 100MB）`
 */
export function materialSizeLimitMessage(type: MaterialPostPolicyType): string {
  return `文件超过大小限制（最大 ${formatMaterialSizeLimit(resolveMaterialMaxFileSize(type))}）`;
}

/** 可替换的素材类型（video 走安全视频已有「视频替换」，html 不是素材类型） */
export type MaterialReplaceType = 'image' | 'audio' | 'pdf';

/** 素材替换上传凭证（#23526 D3），形状与 material dto 的 MaterialReplaceCredentialDto 一致 */
export interface MaterialReplaceUploadCredential {
  /** 素材原本的 object key（替换后仍是它，链接不变） */
  targetKey: string;
  /** 临时对象 key，覆盖成功后服务端删除 */
  tempKey: string;
  maxFileSize: number;
  upload: UploadCredentialResult | {
    AccessKeyId: string;
    AccessKeySecret: string;
    SecurityToken: string;
    bucket: string;
    region: string;
    endpoint: string;
    domain: string;
    cdnDomain: string;
  };
}

@Injectable()
export class CosService {
  private readonly logger = new Logger(CosService.name);
  private readonly cosConfig = config.cosConfig;

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly storageFactory: StorageProviderFactory,
  ) {}

  async getUploadCredential(maxBytes?: number) {
    if (config.deployMode === 'private') {
      const cred = await this.storageFactory
        .getProvider()
        .getVideoUploadCredential(maxBytes);
      if (!cred) {
        return portResult.fail('获取凭证失败');
      }
      return portResult.success('', cred);
    }

    if (maxBytes) return portResult.fail('La prueba requiere una política de carga con límite de tamaño.');
    const credentials = await this.resolveStsCredential();
    if (!credentials) {
      return portResult.fail('获取凭证失败');
    }
    const dir = this.getDir();
    const video = this.cosConfig.vod.video;
    const result = {
      ...credentials,
      dir,
      bucket: video.bucket,
      region: video.region,
      endpoint: video.region,
      domain: video.host,
      host: video.host,
      provider: 'tencent-cos' as const,
    };
    return portResult.success('', result);
  }

  /**
   * 取 STS 上传凭证（复用现成缓存：Redis key `STS_CREDENTIAL`，TTL 1800s）。
   * 失败（拿不到凭证）返回 null，由调用方给出统一文案。
   */
  private async resolveStsCredential(): Promise<{
    accessKeyId: string;
    accessKeySecret: string;
    securityToken: string;
    expiration: string;
  } | null> {
    const sts =
      (await this.getCachedSts(STS_CREDENTIAL)) ??
      (await this.fetchAndCacheSts(
        STS_CREDENTIAL,
        this.cosConfig.vod.video,
        this.cosConfig.vod.video.allowPrefix,
      ));
    if (!sts?.credentials) {
      outputLogger.error('上传视频获取凭证失败');
      return null;
    }
    return {
      accessKeyId: sts.credentials.tmpSecretId,
      accessKeySecret: sts.credentials.tmpSecretKey,
      securityToken: sts.credentials.sessionToken,
      expiration: new Date(sts.expiredTime * 1000).toISOString(),
    };
  }

  /**
   * 小程序（手机版）PostObject 直传签名（D3 / D7 / T9）。
   *
   * - 复用现成 STS 凭证（不新增任何阿里云权限）；
   * - policy 的 conditions 必含 `["content-length-range", 0, maxFileSize]`（**唯一不可绕过**的大小强制，
   *   超限 OSS 直接返回 400）与 `["starts-with", "$key", dir]`；
   * - 返回的 securityToken 小程序必须放进 `wx.uploadFile` 的 formData `x-oss-security-token`。
   */
  async getPostPolicy(maxBytes?: number): Promise<PortResultType<PostPolicyDto>> {
    const credentials = await this.resolveStsCredential();
    const accessKeyId = credentials?.accessKeyId;
    const accessKeySecret = credentials?.accessKeySecret;
    const securityToken = credentials?.securityToken;
    if (!credentials || !accessKeyId || !accessKeySecret || !securityToken) {
      return portResult.fail('获取凭证失败');
    }

    const dir = this.getDir();
    const maxFileSize = Math.min(this.getAppletMaxFileSize(), maxBytes ?? Infinity);
    const expiration = this.resolvePolicyExpiration(credentials.expiration);

    const policyJson = {
      expiration: expiration.toISOString(),
      conditions: [
        ['content-length-range', 0, maxFileSize],
        ['starts-with', '$key', dir],
      ],
    };
    const policy = Buffer.from(JSON.stringify(policyJson), 'utf8').toString(
      'base64',
    );
    const signature = createHmac('sha1', accessKeySecret)
      .update(policy)
      .digest('base64');

    const result: PostPolicyDto = {
      host: this.getOssHost(),
      dir,
      policy,
      signature,
      accessKeyId,
      securityToken,
      expiration: policyJson.expiration,
      maxFileSize,
    };
    return portResult.success('', result);
  }

  /**
   * 小程序上传大小上限（D7）：代码硬编码默认值 500MB + Apollo `upload.applet.maxFileSize` 可覆盖。
   * 这里做了一层防御性读取：拿不到 Apollo 配置（含单测部分 mock apollo 的情况）时回落默认值，
   * 保证「测试环境不配 Apollo 也能跑通」。
   */
  private getAppletMaxFileSize(): number {
    const apolloWithUploadSetting = apollo as unknown as {
      getUploadSetting?: () => IUploadSetting | undefined;
    };
    const setting = apolloWithUploadSetting.getUploadSetting
      ? apolloWithUploadSetting.getUploadSetting()
      : undefined;
    const value = Number(setting?.maxFileSize);
    return Number.isFinite(value) && value > 0
      ? value
      : DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE;
  }

  /** PostObject 上传地址：https://{bucket}.{endpoint}（endpoint 可能自带协议/斜杠，统一剥掉） */
  private getOssHost(): string {
    const endpoint = String(aliyunSetting.endpoint || '')
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    const bucket = String(aliyunSetting.bucket || '').trim();
    if (!bucket || !endpoint) {
      return '';
    }
    return `https://${bucket}.${endpoint}`;
  }

  /**
   * policy 过期时间：默认 30 分钟，且**不超过 STS 凭证本身的过期时间**
   * （policy 比 STS 活得久没有意义，OSS 会因为 security-token 过期而拒绝）。
   */
  private resolvePolicyExpiration(stsExpiration?: string): Date {
    const DEFAULT_POLICY_TTL_MS = 30 * 60 * 1000;
    const fallback = new Date(Date.now() + DEFAULT_POLICY_TTL_MS);
    if (!stsExpiration) {
      return fallback;
    }
    const stsExpireAt = new Date(stsExpiration);
    if (Number.isNaN(stsExpireAt.getTime())) {
      return fallback;
    }
    return stsExpireAt.getTime() < fallback.getTime() ? stsExpireAt : fallback;
  }

  getDir() {
    const date = new Date();
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `uploadvideo/${year}${month.toString().padStart(2, '0')}${day.toString().padStart(2, '0')}/`;
  }

  /**
   * 素材桶 STS（复用 Redis `MATERIAL_STS_CREDENTIAL`，与 PC multipart / 本接口同源）。
   * 素材替换（#23526 D3 / `getMaterialReplaceUpload`）也复用它。
   */
  async resolveMaterialStsCredential(): Promise<{
    accessKeyId: string;
    accessKeySecret: string;
    securityToken: string;
    expiration: string;
  } | null> {
    const sts =
      (await this.getCachedSts(MATERIAL_STS_CREDENTIAL)) ??
      (await this.fetchAndCacheSts(
        MATERIAL_STS_CREDENTIAL,
        this.cosConfig.material,
        this.cosConfig.material.allowPrefix,
      ));
    const credential = sts?.credentials
      ? {
          accessKeyId: sts.credentials.tmpSecretId,
          accessKeySecret: sts.credentials.tmpSecretKey,
          securityToken: sts.credentials.sessionToken,
          expiration: new Date(sts.expiredTime * 1000).toISOString(),
        }
      : null;
    if (
      !credential?.accessKeyId ||
      !credential.accessKeySecret ||
      !credential.securityToken
    ) {
      outputLogger.error('上传素材获取凭证失败');
      return null;
    }
    return credential;
  }

  /**
   * 素材上传凭证。
   *
   * 可选 `type`（R-F2）：传 image/audio/pdf 时响应额外带 `maxFileSize`（来自唯一真源
   * `resolveMaterialMaxFileSize`），供前端原生校验；不传时响应形状与历史保持一致
   * （不可把 `maxFileSize` 变成必返回字段，否则是老客户端/其它调用方的破坏性变更）。
   */
  async getMeterialCredential(
    userId: string,
    hasDate = true,
    type?: MaterialReplaceType,
    maxBytes?: number,
  ) {
    if (config.deployMode === 'private') {
      const maxFileSize = type
        ? Math.min(resolveMaterialMaxFileSize(type), maxBytes ?? Infinity)
        : maxBytes;
      const cred = await this.storageFactory
        .getProvider()
        .getMaterialUploadCredential(userId, hasDate, maxFileSize);
      if (!cred) {
        return portResult.fail('获取凭证失败');
      }
      return portResult.success(
        '',
        type
          ? { ...cred, maxFileSize }
          : cred,
      );
    }

    if (maxBytes) return portResult.fail('La prueba requiere una política de carga con límite de tamaño.');
    const credentials = await this.resolveMaterialStsCredential();
    if (!credentials) {
      return portResult.fail('获取凭证失败');
    }
    const dir = this.getMaterialDir(userId, hasDate);
    const material = this.cosConfig.material;
    const result = {
      ...credentials,
      dir,
      bucket: material.bucket,
      region: material.region,
      // 管理后台用 region || endpoint 作为 COS Region；不能再回阿里云 endpoint
      endpoint: material.region,
      domain: material.host,
      cdnDomain: config.materialCdnDomain,
      ...(type ? { maxFileSize: resolveMaterialMaxFileSize(type) } : {}),
    };
    return portResult.success('', result);
  }

  /**
   * 素材替换上传凭证（#23526 D3）。
   *
   * 与 `getMeterialCredential` 同一套素材桶 STS，但不返回今天的上传目录——
   * 前端必须先把新文件传到 `tempKey`（当天 `.../replace-tmp/` 下、与素材同扩展名），
   * 服务端鉴黄通过后再覆盖到素材原本的 `targetKey`，因此**链接与二维码不变**。
   * `tempKey` 由服务端下发（不由前端拼），覆盖成功后由服务端删除。
   */
  async getMaterialReplaceUpload(options: {
    userId: string;
    materialId: string;
    targetKey: string;
    type: MaterialReplaceType;
    maxBytes?: number;
  }): Promise<PortResultType<MaterialReplaceUploadCredential>> {
    const { userId, materialId, targetKey, type } = options;
    const ext = this.resolveObjectKeyExtension(targetKey);
    if (!ext) {
      return portResult.fail('素材文件地址异常，暂不支持替换');
    }

    if (config.deployMode === 'private') {
      if (!targetKey.startsWith(`${userId}/uploadmaterial/`)) return portResult.fail('La ruta del archivo no pertenece a esta cuenta.');
      const provider = this.storageFactory.getProvider();
      if (!(provider instanceof RustfsProvider)) return portResult.fail('Almacenamiento no disponible.');
      const maxFileSize = Math.min(resolveMaterialMaxFileSize(type), options.maxBytes ?? Infinity);
      const grant = await provider.getMaterialReplaceUploadCredential(userId, materialId, ext, maxFileSize);
      return portResult.success('', { targetKey, maxFileSize, ...grant });
    }

    const credentials = await this.resolveMaterialStsCredential();
    const accessKeyId = credentials?.accessKeyId;
    const accessKeySecret = credentials?.accessKeySecret;
    const securityToken = credentials?.securityToken;
    if (!credentials || !accessKeyId || !accessKeySecret || !securityToken) {
      return portResult.fail('获取凭证失败');
    }

    const dir = this.getMaterialDir(userId, true);
    const tempKey = `${dir}replace-tmp/${materialId}-${randomUUID()}.${ext}`;
    const material = this.cosConfig.material;
    const result: MaterialReplaceUploadCredential = {
      targetKey,
      tempKey,
      maxFileSize: resolveMaterialMaxFileSize(type),
      upload: {
        AccessKeyId: accessKeyId,
        AccessKeySecret: accessKeySecret,
        SecurityToken: securityToken,
        bucket: material.bucket,
        region: material.region,
        endpoint: material.region,
        domain: material.host,
        cdnDomain: config.materialCdnDomain,
      },
    };
    return portResult.success('', result);
  }

  /** 取 object key 的小写扩展名（无扩展名返回空串） */
  resolveObjectKeyExtension(objectKey: string): string {
    const key = String(objectKey || '').trim();
    const slash = key.lastIndexOf('/');
    const base = slash >= 0 ? key.slice(slash + 1) : key;
    const dot = base.lastIndexOf('.');
    if (dot <= 0 || dot === base.length - 1) {
      return '';
    }
    return base.slice(dot + 1).toLowerCase();
  }

  /** 素材桶对象的 OSS 对外地址（替换鉴黄等需要公网可读 URL 的场景用） */
  getMaterialObjectUrl(objectKey: string): string {
    const key = String(objectKey || '').replace(/^\/+/, '');
    if (!key) {
      return '';
    }
    if (config.deployMode === 'private') {
      return this.storageFactory.getProvider().getPublicUrl({ bucket: 'material', key });
    }
    return `${MATERIAL_HOST}/${key}`;
  }

  /**
   * 小程序素材 PostObject 签名（D22–D24 / §12.1 + D40/D41 html）。
   * 与视频 `get-post-policy` 分路：素材桶 + getMaterialDir + 按类型 content-length-range。
   * type 由 DTO `@IsIn(MATERIAL_POST_POLICY_TYPES)` 收成 image|audio|pdf|html（禁止 video）。
   *
   * hasDate 仅 type=html 生效，必须走 getMaterialDir(userId, hasDate) 以对齐 PC
   * getMeterialCredential(hasDate)：Y=草稿带日期，N=发布无日期。
   * image/audio/pdf **忽略 hasDate**，始终带日期，禁止改变既有素材 dir/上限。
   *
   * 客户端拼 key（与 PC `custom-page-oss.ts` 逐字一致，D41；本接口只签 dir 前缀）：
   * - 草稿 hasDate=Y：`{dir}custom-page/{pageId}/draft-{md5(html)}.html`
   *   （PC 是 md5(html+css)，无 css 时即 md5(html)）
   * - 发布 hasDate=N：`{dir}custom-page/{pageId}/index.html`
   */
  async getMaterialPostPolicy(
    userId: string,
    type: MaterialPostPolicyType,
    hasDate = true,
    maxBytes?: number,
  ): Promise<PortResultType<PostPolicyDto>> {
    const credentials = await this.resolveMaterialStsCredential();
    const accessKeyId = credentials?.accessKeyId;
    const accessKeySecret = credentials?.accessKeySecret;
    const securityToken = credentials?.securityToken;
    if (!credentials || !accessKeyId || !accessKeySecret || !securityToken) {
      return portResult.fail('获取凭证失败');
    }

    // html 才按 hasDate 切 dir；素材三类保持原 dir（带日期）
    const dirHasDate = type === 'html' ? hasDate : true;
    const dir = this.getMaterialDir(userId, dirHasDate);
    const maxFileSize = Math.min(resolveMaterialMaxFileSize(type), maxBytes ?? Infinity);
    const expiration = this.resolvePolicyExpiration(credentials.expiration);

    const policyJson = {
      expiration: expiration.toISOString(),
      conditions: [
        ['content-length-range', 0, maxFileSize],
        ['starts-with', '$key', dir],
      ],
    };
    const policy = Buffer.from(JSON.stringify(policyJson), 'utf8').toString(
      'base64',
    );
    const signature = createHmac('sha1', accessKeySecret)
      .update(policy)
      .digest('base64');

    const result: PostPolicyDto = {
      host: MATERIAL_HOST,
      dir,
      policy,
      signature,
      accessKeyId,
      securityToken,
      expiration: policyJson.expiration,
      maxFileSize,
      domain: MATERIAL_DOMAIN,
    };
    return portResult.success('', result);
  }

  getMaterialDir(userId: string, hasDate = true) {
    if (!hasDate) {
      return `${userId}/uploadmaterial/`;
    }
    const date = new Date();
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${userId}/uploadmaterial/${year}${month.toString().padStart(2, '0')}${day.toString().padStart(2, '0')}/`;
  }

  /**
   * 私有素材桶通过服务端 HEAD 读取实际大小，不信任客户端申报。
   */
  async headMaterialObjectSize(objectKey: string): Promise<number | null> {
    const provider = this.storageFactory.getProvider();
    return provider instanceof RustfsProvider ? provider.headObjectSize('material', objectKey) : null;
  }

  parseMaterialObjectKey(previewUrl: string): string | null {
    try {
      const url = previewUrl.startsWith('//')
        ? `https:${previewUrl}`
        : previewUrl;
      const parsed = new URL(url);
      const pathname = parsed.pathname || '';
      // RustFS path-style: /bucket/key → strip bucket
      if (config.deployMode === 'private' && config.rustfsConfig) {
        const ref = parseRustfsObjectRef(url, config.rustfsConfig.buckets);
        return ref?.bucket === 'material' ? ref.key : null;
      }
      const key = pathname.startsWith('/') ? pathname.slice(1) : pathname;
      return key || null;
    } catch {
      return null;
    }
  }

  /**
   * 上传公开图片到静态/素材桶，返回 CDN URL。
   */
  async uploadPublicImage(
    objectKey: string,
    body: Buffer | Readable,
    contentType: string,
  ): Promise<string | null> {
    return this.storageFactory.getProvider().uploadObject({
      bucket: 'material',
      key: objectKey,
      body,
      contentType,
    });
  }

  /**
   * 上传点播封面到静态桶：{userId}/vod/{videoPoolId}/cover.jpg
   */
  async uploadVodCoverImage(
    userId: string,
    videoPoolId: string,
    body: Buffer | Readable,
  ): Promise<string | null> {
    return this.uploadPublicImage(
      `${userId}/vod/${videoPoolId}/cover.jpg`,
      body,
      'image/jpeg',
    );
  }

  /**
   * 用临时对象覆盖素材原 key（链接不变）。服务端用永久密钥复制，不走浏览器 STS。
   */
  async replaceMaterialObject(
    sourceKey: string,
    targetKey: string,
  ): Promise<void> {
    if (config.deployMode === 'private') {
      const provider = this.storageFactory.getProvider();
      if (!(provider instanceof RustfsProvider)) throw new Error('Private storage is not configured');
      await provider.copyMaterialObject(sourceKey, targetKey);
      return;
    }
    const cos = this.createMaterialCosClient();
    const { material } = this.cosConfig;
    const encodedSource = sourceKey
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/');
    await new Promise<void>((resolve, reject) => {
      cos.putObjectCopy(
        {
          Bucket: material.bucket,
          Region: material.region,
          Key: targetKey,
          CopySource: `${material.bucket}.cos.${material.region}.myqcloud.com/${encodedSource}`,
          MetadataDirective: 'Replaced',
          CacheControl: 'no-cache',
        },
        (err) => {
          if (err) {
            reject(
              err instanceof Error
                ? err
                : new Error('COS putObjectCopy failed'),
            );
            return;
          }
          resolve();
        },
      );
    });
  }

  /** 删除素材桶对象（替换临时文件）。对象不存在时 COS 也视为成功。 */
  async deleteMaterialObject(objectKey: string): Promise<void> {
    if (config.deployMode === 'private') {
      if (!await this.storageFactory.getProvider().deleteObject({ bucket: 'material', key: objectKey })) throw new Error('Private object cleanup failed');
      return;
    }
    const cos = this.createMaterialCosClient();
    const { material } = this.cosConfig;
    await new Promise<void>((resolve, reject) => {
      cos.deleteObject(
        {
          Bucket: material.bucket,
          Region: material.region,
          Key: objectKey,
        },
        (err) => {
          if (err) {
            reject(
              err instanceof Error ? err : new Error('COS deleteObject failed'),
            );
            return;
          }
          resolve();
        },
      );
    });
  }

  private createMaterialCosClient(): COS {
    const { secretId, secretKey, material } = this.cosConfig;
    if (!secretId || !secretKey || !material.bucket || !material.region) {
      throw new Error('腾讯云 COS 未配置，无法操作素材桶');
    }
    return new COS({ SecretId: secretId, SecretKey: secretKey });
  }

  /**
   * 删除素材桶中的预览文件。
   */
  async deleteMaterialPreviewObject(previewUrl: string): Promise<boolean> {
    const objectKey = this.parseMaterialObjectKey(previewUrl);
    if (!objectKey) {
      this.logger.warn(
        `Invalid preview URL, cannot parse object key: ${previewUrl}`,
      );
      return false;
    }
    return this.storageFactory.getProvider().deleteObject({
      bucket: 'material',
      key: objectKey,
    });
  }

  private async getCachedSts(
    redisKey: string,
  ): Promise<TencentCosStsResult | undefined> {
    const raw = await this.redis.get(redisKey);
    if (!raw) return undefined;
    return parseJson(raw) as TencentCosStsResult | undefined;
  }

  private async fetchAndCacheSts(
    redisKey: string,
    bucketConfig: TencentCosBucketConfig,
    allowPrefix: string,
  ): Promise<TencentCosStsResult | undefined> {
    const provider = this.storageFactory.getProvider();
    const sts =
      provider instanceof TencentCosProvider
        ? await provider.fetchSts(bucketConfig, allowPrefix)
        : await getTencentCosStsCredential({
            secretId: this.cosConfig.secretId,
            secretKey: this.cosConfig.secretKey,
            durationSeconds: this.cosConfig.durationSeconds,
            bucketConfig,
            allowPrefix,
          });
    if (sts) {
      await this.redis.set(redisKey, JSON.stringify(sts), 'EX', REFRESH_TIME);
    }
    return sts;
  }
}

export { PREVIEW_URL_DELETE_AFTER_MS };
