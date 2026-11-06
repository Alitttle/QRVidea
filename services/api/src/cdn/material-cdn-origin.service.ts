import { Injectable } from '@nestjs/common';
import { Readable } from 'stream';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { outputLogger } from '../common/initLogger';

const MATERIAL_OSS_ORIGIN =
  'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com';

const FORWARDED_HEADERS = [
  'content-type',
  'content-length',
  'etag',
  'last-modified',
  'cache-control',
  'content-disposition',
];

export interface OssProxyResult {
  status: number;
  headers: Record<string, string>;
  body: Readable | null;
}

@Injectable()
export class MaterialCdnOriginService {
  constructor(
    private readonly userResourceAvailableService: UserResourceAvailableService,
  ) {}

  /**
   * 从请求路径中提取用户ID（第一个路径段）
   * 如 'p7db5b91c3/uploadmaterial/20260225/file.webp' => 'p7db5b91c3'
   */
  extractUserId(path: string): string | null {
    const cleaned = path.startsWith('/') ? path.slice(1) : path;
    const firstSlash = cleaned.indexOf('/');
    if (firstSlash <= 0) return null;
    return cleaned.substring(0, firstSlash);
  }

  async isFlowAvailable(userId: string): Promise<boolean> {
    return this.userResourceAvailableService.isFlowAvailableByUserId(userId);
  }

  /**
   * 从 OSS 获取资源并返回可用于 pipe 的流式结果
   */
  async fetchFromOss(path: string): Promise<OssProxyResult> {
    const cleanPath = path.replace(/^\//, '');
    const ossUrl = `${MATERIAL_OSS_ORIGIN}/${cleanPath}`;
    try {
      const ossResponse = await fetch(ossUrl);

      const headers: Record<string, string> = {};
      for (const key of FORWARDED_HEADERS) {
        const value = ossResponse.headers.get(key);
        if (value) headers[key] = value;
      }

      let body: Readable | null = null;
      if (ossResponse.body) {
        body = Readable.fromWeb(ossResponse.body as never);
      }

      return { status: ossResponse.status, headers, body };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      outputLogger.error({ type: 'MaterialCdnOriginOssFetch', errMsg, ossUrl });
      return { status: 502, headers: {}, body: null };
    }
  }
}
