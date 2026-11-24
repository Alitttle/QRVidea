/**
 * 对象存储抽象：云端 Tencent COS / 私有化 RustFS 共用接口。
 */
export type UploadCredentialResult = {
  provider: 'tencent-cos' | 'rustfs';
  accessKeyId: string;
  accessKeySecret?: string;
  securityToken?: string;
  expiration: string;
  dir: string;
  bucket: string;
  region: string;
  endpoint: string;
  host: string;
  domain: string;
  /** RustFS 预签名 PUT URL（浏览器直传） */
  uploadUrl?: string;
  postPolicy?: { url: string; fields: Record<string, string> };
  cdnDomain?: string;
};

export interface StorageProvider {
  getVideoUploadCredential(maxBytes?: number): Promise<UploadCredentialResult | null>;
  getMaterialUploadCredential(
    userId: string,
    hasDate?: boolean,
    maxBytes?: number,
  ): Promise<UploadCredentialResult | null>;
  uploadObject(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
    body: Buffer | NodeJS.ReadableStream;
    contentType?: string;
  }): Promise<string | null>;
  deleteObject(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
  }): Promise<boolean>;
  /** 返回可公网访问的对象 URL（私有化用预签名或 public endpoint） */
  getPublicUrl(options: {
    bucket: 'video' | 'mp4' | 'material';
    key: string;
  }): string;
}
