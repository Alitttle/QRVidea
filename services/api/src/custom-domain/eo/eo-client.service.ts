import { createHash, createHmac } from 'crypto';
import axios from 'axios';
import { Injectable } from '@nestjs/common';
import { outputLogger } from '../../common/initLogger';
import { EoConfigService } from './eo-config.service';

export interface EoApiError {
  Code: string;
  Message: string;
}

export class EoClientError extends Error implements EoApiError {
  readonly Code: string;
  readonly Message: string;

  constructor(error: EoApiError) {
    super(error.Message || error.Code || 'EO_API_ERROR');
    this.name = 'EoClientError';
    this.Code = error.Code;
    this.Message = error.Message;
  }
}

function toThrowableError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }
  if (
    error &&
    typeof error === 'object' &&
    'Code' in error &&
    typeof (error as EoApiError).Code === 'string'
  ) {
    return new EoClientError(error as EoApiError);
  }
  return new Error(String(error));
}

export interface EoAliasDomain {
  AliasName: string;
  TargetName: string;
  Status: string;
  ForbidMode?: number;
}

export interface DescribeAliasDomainsResult {
  AliasDomains?: EoAliasDomain[];
  TotalCount?: number;
}

export interface CheckCnameStatusItem {
  RecordName: string;
  /** EdgeOne 为该接入域名分配的 CNAME */
  Cname?: string;
  /** active | moved | invalid，见 CheckCnameStatus API */
  Status: string;
}

export interface DescribeDefaultCertificateItem {
  CertId?: string;
  Type?: string;
  Status?: string;
  CommonName?: string;
  SubjectAltName?: string[];
}

export interface DescribeDefaultCertificatesResult {
  DefaultServerCertInfo?: DescribeDefaultCertificateItem[];
  TotalCount?: number;
}

export interface CheckFreeCertificateVerificationResult {
  CommonName?: string;
  SignatureAlgorithm?: string;
  ExpireTime?: string;
}

export interface DescribeCertificateResult {
  CertificateId?: string;
  Domain?: string;
  SubjectAltName?: string[];
  /** 0 审核中，1 已通过，2 审核失败，3 已过期 */
  Status?: number;
  StatusName?: string;
  Deployable?: boolean;
  From?: string;
  CertificateType?: string;
}

export type EoPurgeTaskType =
  | 'purge_url'
  | 'purge_prefix'
  | 'purge_host'
  | 'purge_all'
  | 'purge_cache_tag';

export interface CreatePurgeTaskResult {
  JobId?: string;
  FailedList?: Array<{ Target?: string; Reason?: string }>;
}

const EO_ENDPOINT = 'https://teo.tencentcloudapi.com';
const SSL_ENDPOINT = 'https://ssl.tencentcloudapi.com';
const EO_SERVICE = 'teo';
const SSL_SERVICE = 'ssl';
const EO_VERSION = '2022-09-01';
const SSL_VERSION = '2019-12-05';
const MAX_CALLS_PER_SECOND = 20;
const MAX_RETRIES = 3;

@Injectable()
export class EoClientService {
  private readonly actionCounters = new Map<
    string,
    { second: number; count: number }
  >();

  constructor(private readonly eoConfigService: EoConfigService) {}

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async throttleAction(action: string): Promise<void> {
    const nowSecond = Math.floor(Date.now() / 1000);
    const current = this.actionCounters.get(action);
    if (!current || current.second !== nowSecond) {
      this.actionCounters.set(action, { second: nowSecond, count: 1 });
      return;
    }
    if (current.count >= MAX_CALLS_PER_SECOND) {
      await this.sleep(1000);
      this.actionCounters.set(action, {
        second: Math.floor(Date.now() / 1000),
        count: 0,
      });
    } else {
      current.count += 1;
    }
  }

  private sha256Hex(payload: string): string {
    return createHash('sha256').update(payload, 'utf8').digest('hex');
  }

  private hmacSha256(key: Buffer | string, msg: string): Buffer {
    return createHmac('sha256', key).update(msg, 'utf8').digest();
  }

  private buildAuthorization(
    secretId: string,
    secretKey: string,
    service: string,
    timestamp: number,
    payload: string,
  ): string {
    const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
    const credentialScope = `${date}/${service}/tc3_request`;
    const hashedPayload = this.sha256Hex(payload);
    const canonicalRequest = [
      'POST',
      '/',
      '',
      'content-type:application/json; charset=utf-8',
      `host:${service}.tencentcloudapi.com`,
      '',
      'content-type;host',
      hashedPayload,
    ].join('\n');
    const stringToSign = [
      'TC3-HMAC-SHA256',
      String(timestamp),
      credentialScope,
      this.sha256Hex(canonicalRequest),
    ].join('\n');
    const secretDate = this.hmacSha256(`TC3${secretKey}`, date);
    const secretService = this.hmacSha256(secretDate, service);
    const secretSigning = this.hmacSha256(secretService, 'tc3_request');
    const signature = this.hmacSha256(secretSigning, stringToSign).toString(
      'hex',
    );
    return `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=content-type;host, Signature=${signature}`;
  }

  private isRateLimitError(error: EoApiError | undefined): boolean {
    if (!error?.Code) {
      return false;
    }
    return (
      error.Code.includes('RequestLimitExceeded') ||
      error.Code.includes('RateLimitExceeded')
    );
  }

  private async callApi<T>(
    endpoint: string,
    service: string,
    version: string,
    action: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    const { secretId, secretKey } = this.eoConfigService.getConfig();
    if (!secretId || !secretKey) {
      throw new Error('EO_CREDENTIALS_NOT_CONFIGURED');
    }

    let lastError: unknown;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
      await this.throttleAction(action);
      const timestamp = Math.floor(Date.now() / 1000);
      const payload = JSON.stringify(body);
      const authorization = this.buildAuthorization(
        secretId,
        secretKey,
        service,
        timestamp,
        payload,
      );
      try {
        const response = await axios.post(endpoint, payload, {
          headers: {
            Authorization: authorization,
            'Content-Type': 'application/json; charset=utf-8',
            Host: `${service}.tencentcloudapi.com`,
            'X-TC-Action': action,
            'X-TC-Timestamp': String(timestamp),
            'X-TC-Version': version,
          },
          timeout: 30000,
          validateStatus: () => true,
        });
        const data = response.data as {
          Response?: { Error?: EoApiError; RequestId?: string } & T;
        };
        const RequestId = data?.Response?.RequestId;
        const error = data?.Response?.Error;
        if (error) {
          outputLogger.error({
            type: 'eoClient',
            action,
            body,
            error,
            RequestId,
          });
          if (this.isRateLimitError(error)) {
            await this.sleep(1000);
            lastError = error;
            continue;
          }
          throw new EoClientError(error);
        }
        outputLogger.info({
          type: 'eoClient',
          action,
          body,
          response: data?.Response,
          error,
          RequestId,
        });
        return (data?.Response || {}) as T;
      } catch (error: unknown) {
        lastError = error;
        if (
          error &&
          typeof error === 'object' &&
          'Code' in error &&
          this.isRateLimitError(error as EoApiError)
        ) {
          await this.sleep(1000);
          continue;
        }
        throw toThrowableError(error);
      }
    }
    outputLogger.error({ type: 'eoClient', action, lastError });
    throw toThrowableError(lastError);
  }

  async createAliasDomain(params: {
    zoneId: string;
    aliasName: string;
    targetName: string;
    certType?: string;
    certId?: string[];
  }): Promise<void> {
    const body: Record<string, unknown> = {
      ZoneId: params.zoneId,
      AliasName: params.aliasName,
      TargetName: params.targetName,
      CertType: params.certType || 'none',
    };
    if (params.certId?.length) {
      body.CertId = params.certId;
    }
    await this.callApi(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'CreateAliasDomain',
      body,
    );
  }

  async describeAliasDomains(params: {
    zoneId: string;
    filters?: Array<{ Name: string; Values: string[] }>;
    limit?: number;
    offset?: number;
  }): Promise<DescribeAliasDomainsResult> {
    const body: Record<string, unknown> = {
      ZoneId: params.zoneId,
      Limit: params.limit ?? 1000,
      Offset: params.offset ?? 0,
    };
    if (params.filters?.length) {
      body.Filters = params.filters;
    }
    return this.callApi<DescribeAliasDomainsResult>(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'DescribeAliasDomains',
      body,
    );
  }

  async modifyHostsCertificate(params: {
    zoneId: string;
    hosts: string[];
    mode: 'eofreecert' | 'sslcert';
    certId?: string;
  }): Promise<void> {
    const body: Record<string, unknown> = {
      ZoneId: params.zoneId,
      Hosts: params.hosts,
      Mode: params.mode,
    };
    if (params.mode === 'sslcert' && params.certId) {
      body.ServerCertInfo = [{ CertId: params.certId }];
    }
    await this.callApi(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'ModifyHostsCertificate',
      body,
    );
  }

  async modifyAliasDomain(params: {
    zoneId: string;
    aliasName: string;
    targetName: string;
    certType: string;
    certId?: string[];
  }): Promise<void> {
    const body: Record<string, unknown> = {
      ZoneId: params.zoneId,
      AliasName: params.aliasName,
      TargetName: params.targetName,
      CertType: params.certType,
    };
    if (params.certId?.length) {
      body.CertId = params.certId;
    }
    await this.callApi(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'ModifyAliasDomain',
      body,
    );
  }

  async deleteAliasDomain(params: {
    zoneId: string;
    aliasNames: string[];
  }): Promise<void> {
    await this.callApi(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'DeleteAliasDomain',
      {
        ZoneId: params.zoneId,
        AliasNames: params.aliasNames,
      },
    );
  }

  async checkCnameStatus(params: {
    zoneId: string;
    recordNames: string[];
  }): Promise<{ CnameStatus?: CheckCnameStatusItem[] }> {
    return this.callApi(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'CheckCnameStatus',
      {
        ZoneId: params.zoneId,
        RecordNames: params.recordNames,
      },
    );
  }

  async describeDefaultCertificates(params: {
    zoneId: string;
    limit?: number;
    offset?: number;
  }): Promise<DescribeDefaultCertificatesResult> {
    return this.callApi<DescribeDefaultCertificatesResult>(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'DescribeDefaultCertificates',
      {
        ZoneId: params.zoneId,
        Limit: params.limit ?? 100,
        Offset: params.offset ?? 0,
        Filters: [
          {
            Name: 'zone-id',
            Values: [params.zoneId],
          },
        ],
      },
    );
  }

  async checkFreeCertificateVerification(params: {
    zoneId: string;
    domain: string;
  }): Promise<CheckFreeCertificateVerificationResult> {
    return this.callApi<CheckFreeCertificateVerificationResult>(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'CheckFreeCertificateVerification',
      {
        ZoneId: params.zoneId,
        Domain: params.domain,
      },
    );
  }

  async createPurgeTask(params: {
    zoneId: string;
    type: EoPurgeTaskType;
    targets?: string[];
    method?: 'invalidate' | 'delete';
  }): Promise<CreatePurgeTaskResult> {
    const body: Record<string, unknown> = {
      ZoneId: params.zoneId,
      Type: params.type,
    };
    if (params.method) {
      body.Method = params.method;
    }
    if (params.targets?.length) {
      body.Targets = params.targets;
    }
    return this.callApi<CreatePurgeTaskResult>(
      EO_ENDPOINT,
      EO_SERVICE,
      EO_VERSION,
      'CreatePurgeTask',
      body,
    );
  }

  async uploadCertificate(params: {
    certificate: string;
    privateKey: string;
    alias?: string;
  }): Promise<{ CertificateId?: string }> {
    return this.callApi(
      SSL_ENDPOINT,
      SSL_SERVICE,
      SSL_VERSION,
      'UploadCertificate',
      {
        CertificatePublicKey: params.certificate,
        CertificatePrivateKey: params.privateKey,
        Alias: params.alias,
      },
    );
  }

  async describeCertificate(params: {
    certificateId: string;
  }): Promise<DescribeCertificateResult> {
    return this.callApi<DescribeCertificateResult>(
      SSL_ENDPOINT,
      SSL_SERVICE,
      SSL_VERSION,
      'DescribeCertificate',
      {
        CertificateId: params.certificateId,
      },
    );
  }
}
