import { Injectable } from '@nestjs/common';
import url from 'url';
import crypto from 'crypto';
import { outputLogger } from '../common/initLogger';
import config from '../config';

@Injectable()
export class CdnService {
  readonly requestUrl =
    'https://open.chinanetcenter.com/ccm/purge/ItemIdReceiver';
  readonly urlParseResult = url.parse(this.requestUrl);
  readonly DefaultHeaders: { 'Content-Type': string; Host: string } = {
    'Content-Type': 'application/json',
    Host: this.urlParseResult.host || '',
  };
  readonly Method = 'POST';
  readonly Algorithm = 'CNC-HMAC-SHA256';

  get CDNConfig() {
    return {
      AccessKey: process.env.WANGSU_CDN_ACCESS_KEY || '',
      SecretKey: process.env.WANGSU_CDN_SECRET_KEY || '',
    };
  }

  private getHeaders(body: { [key: string]: unknown }) {
    const RequestPayload = JSON.stringify(body);
    const DEFAULT_CONFIG = {
      Method: this.Method,
      RequestURI: this.urlParseResult.pathname || '',
      QueryString: decodeURIComponent(this.urlParseResult.query || ''),
      CanonicalHeaders:
        Object.keys(this.DefaultHeaders)
          .sort()
          .map(
            (key) =>
              `${key.toLocaleLowerCase()}:${this.DefaultHeaders[key as 'Content-Type' | 'Host'].toLocaleLowerCase()}`,
          )
          .join('\n') + '\n',
      SignedHeaders: Object.keys(this.DefaultHeaders)
        .map((key) => key.toLocaleLowerCase())
        .sort()
        .join(';'),
      HashedRequestPayload: crypto
        .createHash('sha256')
        .update(RequestPayload)
        .digest('hex')
        .toLocaleLowerCase(),
    };
    const CanonicalRequest = Object.values(DEFAULT_CONFIG).join('\n');
    const Timestamp = Math.floor(Date.now() / 1000);
    const SIGN_DEFAULT_CONFIG = {
      Algorithm: this.Algorithm,
      Timestamp,
      HashedCanonicalRequest: crypto
        .createHash('sha256')
        .update(CanonicalRequest)
        .digest('hex')
        .toLocaleLowerCase(),
    };
    const StringToSign = Object.values(SIGN_DEFAULT_CONFIG).join('\n');
    const Signature = crypto
      .createHmac('sha256', this.CDNConfig.SecretKey)
      .update(StringToSign)
      .digest('hex');
    const Authorization = `${this.Algorithm} Credential=${this.CDNConfig.AccessKey}, SignedHeaders=${DEFAULT_CONFIG.SignedHeaders}, Signature=${Signature}`;
    return { Timestamp, Authorization };
  }

  del(urls: string[]): Promise<Record<string, unknown>> {
    // 私有化默认 cdnEnabled=false：跳过网宿 CDN 删除，避免无密钥调用
    if (!config.cdnEnabled) {
      outputLogger.info({
        type: 'delCDN',
        skipped: true,
        reason: 'cdnEnabled=false',
        urls,
      });
      return Promise.resolve({ skipped: true });
    }
    const formData = { urls, urlAction: 'delete' };
    const { Timestamp, Authorization } = this.getHeaders(formData);
    return fetch(this.requestUrl, {
      method: 'POST',
      headers: {
        ...this.DefaultHeaders,
        'x-cnc-accessKey': this.CDNConfig.AccessKey,
        'x-cnc-timestamp': String(Timestamp),
        'x-cnc-auth-method': 'AKSK',
        Authorization,
      },
      body: JSON.stringify(formData),
    }).then(async (response) => {
      const result = (await response.json()) as Record<string, unknown>;
      outputLogger.info({ type: 'delCDN', result, formData });
      return result;
    });
  }
}
