import {
  BadRequestException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, Repository } from 'typeorm';
import { createPublicKey, createPrivateKey, X509Certificate } from 'crypto';
import { deleteRedisCache, RedisCache } from '../common/decorators/redisCache';
import { outputLogger } from '../common/initLogger';
import { CustomDomain } from './entity/custom-domain.entity';
import {
  CustomDomainCertType,
  CustomDomainFailedStage,
  CustomDomainStatus,
} from './enum/custom-domain-status.enum';
import { EoClientService, EoApiError } from './eo/eo-client.service';
import {
  CustomDomainErrorCode,
  throwCustomDomainError,
  throwEoCreateAliasDomainError,
} from './eo/eo-create-alias-domain.error';
import { EoConfigService } from './eo/eo-config.service';
import {
  CustomDomainCurrentDto,
  RetryCustomDomainDto,
  SubmitCustomDomainDto,
} from './dto/custom-domain.dto';
import {
  extractCnameHostRecord,
  normalizeAliasName,
  validateAliasNameFormat,
} from './utils/domain-name.util';

const SYNC_STATUSES = [
  CustomDomainStatus.PENDING_CNAME,
  CustomDomainStatus.CNAME_VERIFIED,
  CustomDomainStatus.CERT_DEPLOYING,
];

const UPDATABLE_STATUSES = [
  CustomDomainStatus.PENDING_CNAME,
  CustomDomainStatus.CNAME_VERIFIED,
  CustomDomainStatus.CERT_DEPLOYING,
  CustomDomainStatus.FAILED,
];

@Injectable()
export class CustomDomainService {
  private lastManualSyncAt = new Map<string, number>();

  constructor(
    @InjectRepository(CustomDomain, 'polyv')
    private readonly customDomainRepository: Repository<CustomDomain>,
    private readonly eoClient: EoClientService,
    private readonly eoConfigService: EoConfigService,
  ) {}

  private toCurrentDto(
    record: CustomDomain,
    extras?: { cnameCheckStatus?: string | null },
  ): CustomDomainCurrentDto {
    return {
      id: record.id,
      aliasName: record.aliasName,
      targetName: record.targetName,
      status: record.status,
      certType: record.certType,
      failedReason: record.failedReason,
      failedStage: record.failedStage,
      cnameRecordType: 'CNAME',
      cnameHostRecord: extractCnameHostRecord(record.aliasName),
      cnameTarget: record.targetName,
      cnameCheckStatus: extras?.cnameCheckStatus ?? null,
      updatedAt: record.updatedAt,
    };
  }

  private computeNextSyncAt(
    record: CustomDomain,
    options?: { initial?: boolean; longPending?: boolean },
  ): Date {
    const now = Date.now();
    let delayMs = 5 * 60 * 1000;
    if (options?.initial) {
      delayMs = 2 * 60 * 1000;
    } else if (options?.longPending) {
      delayMs = 15 * 60 * 1000;
    }
    return new Date(now + delayMs);
  }

  private async invalidateByHostCache(
    aliasNameNormalized: string,
  ): Promise<void> {
    await deleteRedisCache(
      'getByHost',
      [{ normalizedHost: aliasNameNormalized }],
      { prefix: 'custom_domain_by_host', keys: ['normalizedHost'] },
    );
  }

  private validateCustomCertificate(
    aliasName: string,
    certificatePem?: string,
    privateKeyPem?: string,
  ): void {
    if (!certificatePem?.trim() || !privateKeyPem?.trim()) {
      throw new BadRequestException('请上传完整的证书与私钥 PEM');
    }
    if (certificatePem.length > 64 * 1024 || privateKeyPem.length > 64 * 1024) {
      throw new BadRequestException('证书或私钥文件过大（上限 64KB）');
    }
    try {
      const certKey = createPublicKey(certificatePem);
      const privKey = createPrivateKey(privateKeyPem);
      const cert = new X509Certificate(certificatePem);
      const normalized = normalizeAliasName(aliasName);
      const san = cert.subjectAltName?.replace(/^DNS:/gm, '').split(', ') || [];
      const names = new Set([
        cert.subject.replace(/^CN=/, '').toLowerCase(),
        ...san.map((n) => n.toLowerCase()),
      ]);
      const wildcard = normalized.startsWith('*.')
        ? normalized
        : `*.${normalized.split('.').slice(1).join('.')}`;
      if (
        !names.has(normalized) &&
        !names.has(wildcard.toLowerCase()) &&
        !names.has(`*.${normalized.split('.').slice(1).join('.')}`)
      ) {
        throw new BadRequestException('证书 SAN/CN 未覆盖当前域名');
      }
      void certKey;
      void privKey;
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('证书与私钥不匹配或格式无效');
    }
  }

  async getCurrent(userId: string): Promise<CustomDomainCurrentDto | null> {
    const record = await this.customDomainRepository.findOne({
      where: { userId },
    });
    return record ? this.toCurrentDto(record) : null;
  }

  async getEnabledWatchOriginByUserId(userId: string): Promise<string | null> {
    const record = await this.customDomainRepository.findOne({
      where: { userId, status: CustomDomainStatus.ENABLED },
      select: ['aliasName'],
    });
    if (!record?.aliasName?.trim()) {
      return null;
    }
    const host = normalizeAliasName(record.aliasName);
    return host ? `https://${host}` : null;
  }

  @RedisCache({
    ttl: 60,
    prefix: 'custom_domain_by_host',
    keys: ['normalizedHost'],
  })
  async getByHost(params: { normalizedHost: string }): Promise<{
    userId: string;
    status: CustomDomainStatus;
    aliasName: string;
  } | null> {
    const record = await this.customDomainRepository.findOne({
      where: { aliasNameNormalized: params.normalizedHost },
      select: ['userId', 'status', 'aliasName', 'aliasNameNormalized'],
    });
    if (!record) {
      return null;
    }
    return {
      userId: record.userId,
      status: record.status,
      aliasName: record.aliasName,
    };
  }

  async submit(
    userId: string,
    childUserId: string | undefined,
    dto: SubmitCustomDomainDto,
  ): Promise<CustomDomainCurrentDto> {
    if (!this.eoConfigService.isZoneConfigured()) {
      throwCustomDomainError(
        HttpStatus.BAD_REQUEST,
        CustomDomainErrorCode.EO_NOT_CONFIGURED,
        '自定义域名服务尚未开通，请联系管理员。',
      );
    }
    const formatError = validateAliasNameFormat(dto.aliasName);
    if (formatError) {
      throw new BadRequestException(formatError);
    }
    const normalized = normalizeAliasName(dto.aliasName);
    const certType = dto.certType || CustomDomainCertType.PLATFORM;
    if (certType === CustomDomainCertType.CUSTOM) {
      this.validateCustomCertificate(
        dto.aliasName,
        dto.certificatePem,
        dto.privateKeyPem,
      );
    }

    const [byAlias, byUser] = await Promise.all([
      this.customDomainRepository.findOne({
        where: { aliasNameNormalized: normalized },
      }),
      this.customDomainRepository.findOne({ where: { userId } }),
    ]);

    if (
      byAlias &&
      byAlias.userId === userId &&
      byAlias.aliasNameNormalized === normalized
    ) {
      return this.toCurrentDto(byAlias);
    }
    if (byAlias && byAlias.userId !== userId) {
      throwCustomDomainError(
        HttpStatus.CONFLICT,
        CustomDomainErrorCode.OCCUPIED,
        '该域名已被占用，请更换域名。如您认为该域名应属于您，请联系客服。',
      );
    }
    if (byUser && byUser.aliasNameNormalized !== normalized) {
      throwCustomDomainError(
        HttpStatus.CONFLICT,
        CustomDomainErrorCode.ONE_DOMAIN,
        '每个账号仅可绑定一个自定义域名，请先删除当前域名后再添加。',
      );
    }

    const { zoneId, targetName } = this.eoConfigService.getConfig();
    const eoList = await this.eoClient.describeAliasDomains({
      zoneId,
      filters: [{ Name: 'alias-name', Values: [normalized] }],
    });
    const existingEo = eoList.AliasDomains?.find(
      (item) => normalizeAliasName(item.AliasName) === normalized,
    );
    if (existingEo && !(byUser && byUser.userId === userId)) {
      throwCustomDomainError(
        HttpStatus.CONFLICT,
        CustomDomainErrorCode.OCCUPIED,
        '该域名已被占用，请更换域名。如您认为该域名应属于您，请联系客服。',
      );
    }

    let certId: string | null = null;
    if (certType === CustomDomainCertType.CUSTOM) {
      const upload = await this.eoClient.uploadCertificate({
        certificate: dto.certificatePem!.trim(),
        privateKey: dto.privateKeyPem!.trim(),
        alias: normalized,
      });
      certId = upload.CertificateId || null;
      if (!certId) {
        throwCustomDomainError(
          HttpStatus.BAD_REQUEST,
          CustomDomainErrorCode.CERT_UPLOAD_FAILED,
          '证书上传失败，请稍后重试',
        );
      }
    }

    try {
      await this.eoClient.createAliasDomain({
        zoneId,
        aliasName: normalized,
        targetName,
        certType: 'none',
      });
    } catch (error: unknown) {
      throwEoCreateAliasDomainError(error as EoApiError);
    }

    const record = this.customDomainRepository.create({
      userId,
      createdByChildUserId: childUserId || null,
      aliasName: dto.aliasName.trim(),
      aliasNameNormalized: normalized,
      targetName,
      status: CustomDomainStatus.PENDING_CNAME,
      certType,
      certId,
      eoZoneId: zoneId,
      eoCreated: true,
      isDefault: true,
      failedReason: null,
      failedStage: null,
      nextSyncAt: this.computeNextSyncAt({} as CustomDomain, { initial: true }),
    });
    const saved = await this.customDomainRepository.save(record);
    await this.invalidateByHostCache(normalized);
    return this.toCurrentDto(saved);
  }

  private async assertUpdateAliasAvailable(
    userId: string,
    normalized: string,
    currentAlias: string,
  ): Promise<void> {
    if (normalized === currentAlias) {
      return;
    }
    const occupied = await this.customDomainRepository.findOne({
      where: { aliasNameNormalized: normalized },
    });
    if (occupied && occupied.userId !== userId) {
      throwCustomDomainError(
        HttpStatus.CONFLICT,
        CustomDomainErrorCode.OCCUPIED,
        '该域名已被占用，请更换域名。如您认为该域名应属于您，请联系客服。',
      );
    }
    const { zoneId } = this.eoConfigService.getConfig();
    const eoList = await this.eoClient.describeAliasDomains({
      zoneId,
      filters: [{ Name: 'alias-name', Values: [normalized] }],
    });
    const existingEo = eoList.AliasDomains?.find(
      (item) => normalizeAliasName(item.AliasName) === normalized,
    );
    if (existingEo) {
      throwCustomDomainError(
        HttpStatus.CONFLICT,
        CustomDomainErrorCode.OCCUPIED,
        '该域名已被占用，请更换域名。如您认为该域名应属于您，请联系客服。',
      );
    }
  }

  private async resolveUpdateCertId(
    record: CustomDomain,
    certType: CustomDomainCertType,
    dto: SubmitCustomDomainDto,
    normalized: string,
  ): Promise<string | null> {
    const certContentChanged = Boolean(
      dto.certificatePem?.trim() && dto.privateKeyPem?.trim(),
    );
    if (certType !== CustomDomainCertType.CUSTOM) {
      return null;
    }
    if (certContentChanged) {
      this.validateCustomCertificate(
        dto.aliasName,
        dto.certificatePem,
        dto.privateKeyPem,
      );
      const upload = await this.eoClient.uploadCertificate({
        certificate: dto.certificatePem!.trim(),
        privateKey: dto.privateKeyPem!.trim(),
        alias: normalized,
      });
      const certId = upload.CertificateId || null;
      if (!certId) {
        throwCustomDomainError(
          HttpStatus.BAD_REQUEST,
          CustomDomainErrorCode.CERT_UPLOAD_FAILED,
          '证书上传失败，请稍后重试',
        );
      }
      return certId;
    }
    if (record.certType !== CustomDomainCertType.CUSTOM || !record.certId) {
      throw new BadRequestException('请上传完整的证书与私钥 PEM');
    }
    return record.certId;
  }

  private async replaceAliasDomainInEo(
    record: CustomDomain,
    normalized: string,
    aliasName: string,
  ): Promise<void> {
    const { zoneId, targetName } = this.eoConfigService.getConfig();
    const previousAlias = record.aliasNameNormalized;
    if (record.eoCreated && zoneId) {
      try {
        await this.eoClient.deleteAliasDomain({
          zoneId,
          aliasNames: [previousAlias],
        });
      } catch (error: unknown) {
        const eoError = error as EoApiError;
        if (!eoError.Code?.includes('ResourceNotFound')) {
          throw new BadRequestException(
            eoError.Message || '更新别称域失败，请稍后重试',
          );
        }
      }
    }
    try {
      await this.eoClient.createAliasDomain({
        zoneId,
        aliasName: normalized,
        targetName,
        certType: 'none',
      });
    } catch (error: unknown) {
      throwEoCreateAliasDomainError(error as EoApiError);
    }
    record.aliasName = aliasName.trim();
    record.aliasNameNormalized = normalized;
    record.eoCreated = true;
    await this.invalidateByHostCache(previousAlias);
  }

  async updateConfig(
    userId: string,
    dto: SubmitCustomDomainDto,
  ): Promise<CustomDomainCurrentDto> {
    if (!this.eoConfigService.isZoneConfigured()) {
      throwCustomDomainError(
        HttpStatus.BAD_REQUEST,
        CustomDomainErrorCode.EO_NOT_CONFIGURED,
        '自定义域名服务尚未开通，请联系管理员。',
      );
    }
    const formatError = validateAliasNameFormat(dto.aliasName);
    if (formatError) {
      throw new BadRequestException(formatError);
    }
    const normalized = normalizeAliasName(dto.aliasName);
    const certType = dto.certType || CustomDomainCertType.PLATFORM;

    const record = await this.customDomainRepository.findOne({
      where: { userId },
    });
    if (!record) {
      throw new NotFoundException('未找到自定义域名配置');
    }
    if (!UPDATABLE_STATUSES.includes(record.status)) {
      throw new BadRequestException('当前状态不支持修改域名配置');
    }

    await this.assertUpdateAliasAvailable(
      userId,
      normalized,
      record.aliasNameNormalized,
    );

    const aliasChanged = normalized !== record.aliasNameNormalized;
    const certTypeChanged = certType !== record.certType;
    const certContentChanged = Boolean(
      dto.certificatePem?.trim() && dto.privateKeyPem?.trim(),
    );
    if (!aliasChanged && !certTypeChanged && !certContentChanged) {
      return this.toCurrentDto(record);
    }

    const certId = await this.resolveUpdateCertId(
      record,
      certType,
      dto,
      normalized,
    );

    if (aliasChanged) {
      await this.replaceAliasDomainInEo(record, normalized, dto.aliasName);
    }

    record.certType = certType;
    record.certId = certId;
    record.status = CustomDomainStatus.PENDING_CNAME;
    record.failedReason = null;
    record.failedStage = null;
    record.nextSyncAt = this.computeNextSyncAt(record, { initial: true });
    await this.customDomainRepository.save(record);
    await this.invalidateByHostCache(record.aliasNameNormalized);
    await this.syncCustomDomainStatus(record);
    const updated = await this.customDomainRepository.findOne({
      where: { id: record.id },
    });
    if (!updated) {
      throw new NotFoundException('未找到自定义域名配置');
    }
    return this.toCurrentDto(updated);
  }

  async manualSync(userId: string): Promise<CustomDomainCurrentDto | null> {
    const record = await this.customDomainRepository.findOne({
      where: { userId },
    });
    if (!record) {
      return null;
    }
    const last = this.lastManualSyncAt.get(userId) || 0;
    if (Date.now() - last < 30_000) {
      throw new BadRequestException('操作过于频繁，请 30 秒后再试');
    }
    this.lastManualSyncAt.set(userId, Date.now());
    const syncResult = await this.syncCustomDomainStatus(record);
    const updated = await this.customDomainRepository.findOne({
      where: { id: record.id },
    });
    let cnameCheckStatus = syncResult.cnameCheckStatus;
    if (
      updated?.status === CustomDomainStatus.PENDING_CNAME &&
      !cnameCheckStatus
    ) {
      const { zoneId } = this.eoConfigService.getConfig();
      if (zoneId) {
        cnameCheckStatus = await this.getCheckCnameStatus(
          zoneId,
          updated.aliasNameNormalized,
        );
      }
    }
    return updated
      ? this.toCurrentDto(updated, {
          cnameCheckStatus: cnameCheckStatus ?? null,
        })
      : null;
  }

  async retry(
    userId: string,
    dto: RetryCustomDomainDto,
  ): Promise<CustomDomainCurrentDto> {
    const record = await this.customDomainRepository.findOne({
      where: { userId },
    });
    if (!record) {
      throw new NotFoundException('未找到自定义域名配置');
    }
    if (record.status !== CustomDomainStatus.FAILED) {
      throw new BadRequestException('当前状态不支持重新校验');
    }

    if (record.failedStage === CustomDomainFailedStage.CERT && dto.certType) {
      record.certType = dto.certType;
    }
    if (record.certType === CustomDomainCertType.CUSTOM) {
      if (dto.certificatePem && dto.privateKeyPem) {
        this.validateCustomCertificate(
          record.aliasName,
          dto.certificatePem,
          dto.privateKeyPem,
        );
        const upload = await this.eoClient.uploadCertificate({
          certificate: dto.certificatePem.trim(),
          privateKey: dto.privateKeyPem.trim(),
          alias: record.aliasNameNormalized,
        });
        record.certId = upload.CertificateId || record.certId;
      } else if (!record.certId) {
        throw new BadRequestException('请重新上传证书 PEM');
      }
    }

    if (
      record.failedStage === CustomDomainFailedStage.CERT ||
      record.failedStage === CustomDomainFailedStage.ICP
    ) {
      record.status =
        record.failedStage === CustomDomainFailedStage.CERT
          ? CustomDomainStatus.CNAME_VERIFIED
          : CustomDomainStatus.PENDING_CNAME;
    } else {
      record.status = CustomDomainStatus.PENDING_CNAME;
    }
    record.failedReason = null;
    record.nextSyncAt = this.computeNextSyncAt(record, { initial: true });
    await this.customDomainRepository.save(record);
    await this.syncCustomDomainStatus(record);
    const updated = await this.customDomainRepository.findOne({
      where: { id: record.id },
    });
    if (!updated) {
      throw new NotFoundException('未找到自定义域名配置');
    }
    return this.toCurrentDto(updated);
  }

  async delete(userId: string): Promise<void> {
    const record = await this.customDomainRepository.findOne({
      where: { userId },
    });
    if (!record) {
      throw new NotFoundException('未找到自定义域名配置');
    }
    const { zoneId } = this.eoConfigService.getConfig();
    if (record.eoCreated && zoneId) {
      try {
        await this.eoClient.deleteAliasDomain({
          zoneId,
          aliasNames: [record.aliasNameNormalized],
        });
      } catch (error: unknown) {
        const eoError = error as EoApiError;
        if (!eoError.Code?.includes('ResourceNotFound')) {
          throw new BadRequestException(
            eoError.Message || '删除别称域失败，请稍后重试',
          );
        }
      }
    }
    await this.customDomainRepository.delete({ id: record.id });
    await this.invalidateByHostCache(record.aliasNameNormalized);
  }

  private async applyCertificate(record: CustomDomain): Promise<void> {
    const { zoneId } = this.eoConfigService.getConfig();
    const hosts = [record.aliasNameNormalized];
    if (record.certType === CustomDomainCertType.PLATFORM) {
      // EO 别称域证书：ModifyHostsCertificate + eofreecert（见群「分享页支持自定义域名」联调结论）
      await this.eoClient.modifyHostsCertificate({
        zoneId,
        hosts,
        mode: 'eofreecert',
      });
    } else if (record.certId) {
      await this.eoClient.modifyHostsCertificate({
        zoneId,
        hosts,
        mode: 'sslcert',
        certId: record.certId,
      });
    }
    record.status = CustomDomainStatus.CERT_DEPLOYING;
    record.failedReason = null;
    record.failedStage = null;
  }

  private async isFreeCertificateReady(
    zoneId: string,
    aliasNameNormalized: string,
  ): Promise<boolean> {
    try {
      const result = await this.eoClient.checkFreeCertificateVerification({
        zoneId,
        domain: aliasNameNormalized,
      });
      const ready = Boolean(result.CommonName);
      if (!ready) {
        outputLogger.info({
          type: 'customDomainSync',
          msg: 'free certificate verification has no CommonName yet',
          alias: aliasNameNormalized,
        });
      }
      return ready;
    } catch (error: unknown) {
      const eoError = error as EoApiError;
      outputLogger.info({
        type: 'customDomainSync',
        msg: 'free certificate not ready',
        alias: aliasNameNormalized,
        code: eoError.Code,
        message: eoError.Message,
      });
      return false;
    }
  }

  private certCoversAlias(
    aliasNameNormalized: string,
    domain?: string,
    subjectAltNames?: string[],
  ): boolean {
    const names = [domain, ...(subjectAltNames || [])]
      .filter(Boolean)
      .map((name) => normalizeAliasName(name as string));
    return names.some((name) => {
      if (name === aliasNameNormalized) {
        return true;
      }
      if (name.startsWith('*.')) {
        const suffix = name.slice(1);
        return (
          aliasNameNormalized.endsWith(suffix) &&
          aliasNameNormalized.length > suffix.length
        );
      }
      return false;
    });
  }

  private async isHostedCertificateDeployed(
    certId: string,
    aliasNameNormalized: string,
  ): Promise<boolean> {
    try {
      const result = await this.eoClient.describeCertificate({
        certificateId: certId,
      });
      const issued = result.Status === 1;
      const covers = this.certCoversAlias(
        aliasNameNormalized,
        result.Domain,
        result.SubjectAltName,
      );
      const deployed = result.CertificateId === certId && issued && covers;
      if (!deployed) {
        outputLogger.info({
          type: 'customDomainSync',
          msg: 'upload certificate not ready for alias',
          alias: aliasNameNormalized,
          certId,
          certificate: {
            certificateId: result.CertificateId,
            status: result.Status,
            statusName: result.StatusName,
            domain: result.Domain,
            subjectAltName: result.SubjectAltName,
            deployable: result.Deployable,
          },
        });
      }
      return deployed;
    } catch (error: unknown) {
      outputLogger.info({
        type: 'customDomainSync',
        msg: 'describe certificate failed for alias',
        alias: aliasNameNormalized,
        certId,
        error,
      });
      return false;
    }
  }

  /** 别称域 HTTPS 就绪：平台证走 CheckFreeCertificateVerification，自有证走 DescribeCertificate。 */
  private async isAliasHttpsReady(
    record: CustomDomain,
    zoneId: string,
  ): Promise<boolean> {
    const alias = record.aliasNameNormalized;

    if (record.certType === CustomDomainCertType.PLATFORM) {
      return this.isFreeCertificateReady(zoneId, alias);
    }
    if (record.certId) {
      return this.isHostedCertificateDeployed(record.certId, alias);
    }

    outputLogger.info({
      type: 'customDomainSync',
      msg: 'alias HTTPS not ready',
      alias,
      certType: record.certType,
    });
    return false;
  }

  private async getCheckCnameStatus(
    zoneId: string,
    aliasNameNormalized: string,
  ): Promise<string | undefined> {
    try {
      const result = await this.eoClient.checkCnameStatus({
        zoneId,
        recordNames: [aliasNameNormalized],
      });
      const item = result.CnameStatus?.find(
        (entry) => normalizeAliasName(entry.RecordName) === aliasNameNormalized,
      );
      return item?.Status;
    } catch (error: unknown) {
      outputLogger.info({ type: 'customDomainSync', checkCnameError: error });
      return undefined;
    }
  }

  async syncCustomDomainStatus(
    record: CustomDomain,
    options?: {
      eoMap?: Map<string, { Status: string; ForbidMode?: number }>;
    },
  ): Promise<{ cnameCheckStatus?: string }> {
    if (!SYNC_STATUSES.includes(record.status)) {
      return {};
    }
    const { zoneId } = this.eoConfigService.getConfig();
    if (!zoneId) {
      return {};
    }

    let cnameCheckStatus: string | undefined;

    let eoStatus = options?.eoMap?.get(record.aliasNameNormalized);
    if (!eoStatus) {
      const describe = await this.eoClient.describeAliasDomains({
        zoneId,
        filters: [{ Name: 'alias-name', Values: [record.aliasNameNormalized] }],
      });
      const found = describe.AliasDomains?.[0];
      if (found) {
        eoStatus = { Status: found.Status, ForbidMode: found.ForbidMode };
      }
    }

    const previousStatus = record.status;

    if (!eoStatus) {
      outputLogger.warn({
        type: 'customDomainSync',
        msg: 'alias not found in EO',
        alias: record.aliasNameNormalized,
      });
      record.nextSyncAt = this.computeNextSyncAt(record, { longPending: true });
      await this.customDomainRepository.save(record);
      return { cnameCheckStatus };
    }

    if (eoStatus.ForbidMode === 14) {
      record.status = CustomDomainStatus.FAILED;
      record.failedStage = CustomDomainFailedStage.ICP;
      record.failedReason = '域名未备案或备案未生效，请完成备案后重试';
      await this.customDomainRepository.save(record);
      await this.invalidateByHostCache(record.aliasNameNormalized);
      return { cnameCheckStatus };
    }

    if (['stop', 'conflict'].includes(eoStatus.Status)) {
      record.status = CustomDomainStatus.FAILED;
      record.failedStage = CustomDomainFailedStage.CNAME;
      record.failedReason = `别称域状态异常：${eoStatus.Status}`;
      await this.customDomainRepository.save(record);
      await this.invalidateByHostCache(record.aliasNameNormalized);
      return { cnameCheckStatus };
    }

    if (record.status === CustomDomainStatus.PENDING_CNAME) {
      cnameCheckStatus = await this.getCheckCnameStatus(
        zoneId,
        record.aliasNameNormalized,
      );
      outputLogger.info({
        type: 'customDomainSync',
        alias: record.aliasNameNormalized,
        describeStatus: eoStatus.Status,
        checkCnameStatus: cnameCheckStatus,
      });
      if (cnameCheckStatus === 'active') {
        record.status = CustomDomainStatus.CNAME_VERIFIED;
      } else if (cnameCheckStatus === 'invalid') {
        record.status = CustomDomainStatus.FAILED;
        record.failedStage = CustomDomainFailedStage.CNAME;
        record.failedReason = 'CNAME 配置错误，请检查解析是否指向目标加速域名';
        await this.customDomainRepository.save(record);
        await this.invalidateByHostCache(record.aliasNameNormalized);
        return { cnameCheckStatus };
      }
    }

    if (record.status === CustomDomainStatus.CNAME_VERIFIED) {
      try {
        await this.applyCertificate(record);
      } catch (error: unknown) {
        const eoError = error as EoApiError;
        record.status = CustomDomainStatus.FAILED;
        record.failedStage = CustomDomainFailedStage.CERT;
        record.failedReason = eoError.Message || eoError.Code || '证书部署失败';
        await this.customDomainRepository.save(record);
        await this.invalidateByHostCache(record.aliasNameNormalized);
        return { cnameCheckStatus };
      }
    }

    if (record.status === CustomDomainStatus.CERT_DEPLOYING) {
      cnameCheckStatus = await this.getCheckCnameStatus(
        zoneId,
        record.aliasNameNormalized,
      );
      if (cnameCheckStatus !== 'active') {
        record.status = CustomDomainStatus.PENDING_CNAME;
      } else {
        const httpsReady = await this.isAliasHttpsReady(record, zoneId);
        if (httpsReady) {
          record.status = CustomDomainStatus.ENABLED;
          record.failedReason = null;
          record.failedStage = null;
        }
      }
    }

    record.nextSyncAt = this.computeNextSyncAt(
      record,
      record.status === CustomDomainStatus.PENDING_CNAME
        ? { longPending: true }
        : undefined,
    );
    await this.customDomainRepository.save(record);
    if (previousStatus !== record.status) {
      await this.invalidateByHostCache(record.aliasNameNormalized);
    }
    return { cnameCheckStatus };
  }

  async cronSyncPendingDomains(): Promise<void> {
    if (!this.eoConfigService.isZoneConfigured()) {
      return;
    }
    const now = new Date();
    const records = await this.customDomainRepository.find({
      where: {
        status: In(SYNC_STATUSES),
        nextSyncAt: LessThanOrEqual(now),
      },
    });
    if (records.length === 0) {
      return;
    }

    const { zoneId } = this.eoConfigService.getConfig();
    const aliasSet = new Set(records.map((r) => r.aliasNameNormalized));
    const eoMap = new Map<string, { Status: string; ForbidMode?: number }>();
    let offset = 0;
    const limit = 1000;
    while (true) {
      const page = await this.eoClient.describeAliasDomains({
        zoneId,
        limit,
        offset,
      });
      for (const item of page.AliasDomains || []) {
        const normalized = normalizeAliasName(item.AliasName);
        if (aliasSet.has(normalized)) {
          eoMap.set(normalized, {
            Status: item.Status,
            ForbidMode: item.ForbidMode,
          });
        }
      }
      const total = page.TotalCount ?? 0;
      offset += limit;
      if (offset >= total || (page.AliasDomains?.length || 0) < limit) {
        break;
      }
    }

    for (const record of records) {
      try {
        await this.syncCustomDomainStatus(record, { eoMap });
      } catch (error: unknown) {
        outputLogger.error({
          type: 'customDomainCron',
          alias: record.aliasNameNormalized,
          error,
        });
      }
    }
  }
}
