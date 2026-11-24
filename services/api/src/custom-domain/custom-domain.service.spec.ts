import { BadRequestException, HttpException } from '@nestjs/common';
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  default: jest.fn().mockResolvedValue({
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    status: 'ready',
  }),
}));
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CustomDomainService } from './custom-domain.service';
import { CustomDomain } from './entity/custom-domain.entity';
import { EoClientService } from './eo/eo-client.service';
import { EoConfigService } from './eo/eo-config.service';
import {
  CustomDomainCertType,
  CustomDomainFailedStage,
  CustomDomainStatus,
} from './enum/custom-domain-status.enum';
import {
  normalizeAliasName,
  validateAliasNameFormat,
} from './utils/domain-name.util';

describe('domain-name.util', () => {
  it('normalizes alias to lowercase punycode host', () => {
    expect(normalizeAliasName('Video.Example.COM.')).toBe('video.example.com');
  });

  it('rejects apex domain', () => {
    expect(validateAliasNameFormat('example.com')).toMatch(/子域/);
  });

  it('rejects platform reserved host', () => {
    expect(validateAliasNameFormat('watch.52player.net')).toMatch(/保留/);
  });

  it('accepts valid subdomain', () => {
    expect(validateAliasNameFormat('video.example.com')).toBeNull();
  });
});

describe('CustomDomainService', () => {
  let service: CustomDomainService;
  const repository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    find: jest.fn(),
  };
  const eoClient = {
    describeAliasDomains: jest.fn(),
    createAliasDomain: jest.fn(),
    deleteAliasDomain: jest.fn(),
    uploadCertificate: jest.fn(),
    modifyAliasDomain: jest.fn(),
    modifyHostsCertificate: jest.fn(),
    checkCnameStatus: jest.fn(),
    checkFreeCertificateVerification: jest.fn(),
    describeCertificate: jest.fn(),
  };
  const eoConfigService = {
    isZoneConfigured: jest.fn().mockReturnValue(true),
    getConfig: jest.fn().mockReturnValue({
      zoneId: 'zone-test',
      targetName: 'watch.52player.net',
      secretId: 'sid',
      secretKey: 'skey',
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomDomainService,
        {
          provide: getRepositoryToken(CustomDomain, 'polyv'),
          useValue: repository,
        },
        { provide: EoClientService, useValue: eoClient },
        { provide: EoConfigService, useValue: eoConfigService },
      ],
    }).compile();
    service = module.get(CustomDomainService);
  });

  it('rejects submit when EO_ZONE_ID is not configured', async () => {
    eoConfigService.isZoneConfigured.mockReturnValueOnce(false);
    await expect(
      service.submit('user1', undefined, {
        aliasName: 'video.example.com',
      }),
    ).rejects.toThrow(HttpException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects when another user already occupies alias', async () => {
    repository.findOne.mockImplementation(({ where }: { where: Record<string, string> }) => {
      if (where.aliasNameNormalized) {
        return Promise.resolve({ userId: 'other-user' });
      }
      return Promise.resolve(null);
    });
    await expect(
      service.submit('user1', undefined, {
        aliasName: 'video.example.com',
      }),
    ).rejects.toThrow(HttpException);
    expect(eoClient.createAliasDomain).not.toHaveBeenCalled();
  });

  it('creates EO alias before persisting local record', async () => {
    const callOrder: string[] = [];
    repository.findOne.mockResolvedValue(null);
    eoClient.describeAliasDomains.mockResolvedValue({ AliasDomains: [] });
    eoClient.createAliasDomain.mockImplementation(async () => {
      callOrder.push('createAliasDomain');
    });
    repository.create.mockImplementation((data) => {
      callOrder.push('create');
      return data;
    });
    repository.save.mockImplementation(async (data) => {
      callOrder.push('save');
      return { ...data, id: '1', updatedAt: new Date() };
    });

    await service.submit('user1', undefined, {
      aliasName: 'video.example.com',
    });

    expect(callOrder).toEqual(['createAliasDomain', 'create', 'save']);
    expect(eoClient.createAliasDomain).toHaveBeenCalled();
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: CustomDomainStatus.PENDING_CNAME,
        eoCreated: true,
      }),
    );
  });

  it('does not persist when createAliasDomain fails', async () => {
    repository.findOne.mockResolvedValue(null);
    eoClient.describeAliasDomains.mockResolvedValue({ AliasDomains: [] });
    eoClient.createAliasDomain.mockRejectedValue({
      Code: 'ResourceInUse.DuplicateName',
      Message: 'duplicate',
    });

    await expect(
      service.submit('user1', undefined, {
        aliasName: 'video.example.com',
      }),
    ).rejects.toThrow(HttpException);
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('does not leave pending_cname when Describe is active but CheckCnameStatus is moved', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.PENDING_CNAME,
      certType: CustomDomainCertType.PLATFORM,
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [
        {
          RecordName: 'video.example.com',
          Status: 'moved',
          Cname: 'watch.52player.net',
        },
      ],
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(eoClient.checkCnameStatus).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      recordNames: ['video.example.com'],
    });
    expect(eoClient.modifyHostsCertificate).not.toHaveBeenCalled();
    expect(record.status).toBe(CustomDomainStatus.PENDING_CNAME);
  });

  it('transitions pending_cname to cname_verified only when CheckCnameStatus is active', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.PENDING_CNAME,
      certType: CustomDomainCertType.PLATFORM,
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [
        {
          RecordName: 'video.example.com',
          Status: 'active',
          Cname: 'watch.52player.net',
        },
      ],
    });
    eoClient.modifyHostsCertificate.mockResolvedValue(undefined);
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(record.status).toBe(CustomDomainStatus.CERT_DEPLOYING);
    expect(eoClient.modifyHostsCertificate).toHaveBeenCalled();
  });

  it('marks failed when CheckCnameStatus is invalid', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.PENDING_CNAME,
      certType: CustomDomainCertType.PLATFORM,
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [
        {
          RecordName: 'video.example.com',
          Status: 'invalid',
          Cname: 'watch.52player.net',
        },
      ],
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'pending' }],
      ]),
    });

    expect(record.status).toBe(CustomDomainStatus.FAILED);
    expect(record.failedStage).toBe(CustomDomainFailedStage.CNAME);
  });

  it('transitions cert_deploying to enabled via CheckFreeCertificateVerification for platform cert', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.CERT_DEPLOYING,
      certType: CustomDomainCertType.PLATFORM,
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'video.example.com', Status: 'active' }],
    });
    eoClient.checkFreeCertificateVerification.mockResolvedValue({
      CommonName: 'video.example.com',
      ExpireTime: '2027-01-01T00:00:00Z',
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(eoClient.checkFreeCertificateVerification).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      domain: 'video.example.com',
    });
    expect(record.status).toBe(CustomDomainStatus.ENABLED);
    expect(repository.save).toHaveBeenCalled();
  });

  it('transitions cert_deploying to enabled when upload cert is issued and covers alias', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.CERT_DEPLOYING,
      certType: CustomDomainCertType.CUSTOM,
      certId: 'J2JqATrt',
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'video.example.com', Status: 'active' }],
    });
    eoClient.describeCertificate.mockResolvedValue({
      CertificateId: 'J2JqATrt',
      Status: 1,
      StatusName: '已颁发',
      Domain: 'video.example.com',
      SubjectAltName: ['video.example.com'],
      Deployable: true,
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(eoClient.describeCertificate).toHaveBeenCalledWith({
      certificateId: 'J2JqATrt',
    });
    expect(record.status).toBe(CustomDomainStatus.ENABLED);
  });

  it('does not enable custom cert when certificate is not issued', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.CERT_DEPLOYING,
      certType: CustomDomainCertType.CUSTOM,
      certId: 'J2JqATrt',
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'video.example.com', Status: 'active' }],
    });
    eoClient.describeCertificate.mockResolvedValue({
      CertificateId: 'J2JqATrt',
      Status: 2,
      StatusName: '审核失败',
      Domain: 'video.example.com',
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(record.status).toBe(CustomDomainStatus.CERT_DEPLOYING);
  });

  it('enables custom cert when wildcard certificate covers alias', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'test-cn-cuplayer.igeeker.org',
      aliasNameNormalized: 'test-cn-cuplayer.igeeker.org',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.CERT_DEPLOYING,
      certType: CustomDomainCertType.CUSTOM,
      certId: 'YTcTJMKW',
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [
        { RecordName: 'test-cn-cuplayer.igeeker.org', Status: 'active' },
      ],
    });
    eoClient.describeCertificate.mockResolvedValue({
      CertificateId: 'YTcTJMKW',
      Status: 1,
      StatusName: '已颁发',
      Domain: '*.igeeker.org',
      SubjectAltName: ['*.igeeker.org', 'igeeker.org'],
      Deployable: true,
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['test-cn-cuplayer.igeeker.org', { Status: 'active' }],
      ]),
    });

    expect(record.status).toBe(CustomDomainStatus.ENABLED);
  });

  it('applyCertificate uses ModifyHostsCertificate eofreecert for platform cert', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.CNAME_VERIFIED,
      certType: CustomDomainCertType.PLATFORM,
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.modifyHostsCertificate.mockResolvedValue(undefined);
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'video.example.com', Status: 'active' }],
    });
    eoClient.checkFreeCertificateVerification.mockRejectedValue({
      Code: 'ResourceUnavailable',
      Message: 'not ready',
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(eoClient.modifyHostsCertificate).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      hosts: ['video.example.com'],
      mode: 'eofreecert',
    });
    expect(eoClient.modifyAliasDomain).not.toHaveBeenCalled();
    expect(record.status).toBe(CustomDomainStatus.CERT_DEPLOYING);
  });

  it('applyCertificate uses ModifyHostsCertificate sslcert for custom cert', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.CNAME_VERIFIED,
      certType: CustomDomainCertType.CUSTOM,
      certId: 'J2JqATrt',
      eoCreated: true,
      nextSyncAt: new Date(),
    };
    eoClient.modifyHostsCertificate.mockResolvedValue(undefined);
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'video.example.com', Status: 'active' }],
    });
    eoClient.describeCertificate.mockResolvedValue({
      CertificateId: 'J2JqATrt',
      Status: 0,
      StatusName: '审核中',
      Domain: 'video.example.com',
    });
    repository.save.mockImplementation(async (data) => data);

    await service.syncCustomDomainStatus(record as CustomDomain, {
      eoMap: new Map([
        ['video.example.com', { Status: 'active' }],
      ]),
    });

    expect(eoClient.modifyHostsCertificate).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      hosts: ['video.example.com'],
      mode: 'sslcert',
      certId: 'J2JqATrt',
    });
    expect(eoClient.modifyAliasDomain).not.toHaveBeenCalled();
    expect(record.status).toBe(CustomDomainStatus.CERT_DEPLOYING);
  });

  it('updateConfig changes alias and resets to pending_cname', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.PENDING_CNAME,
      certType: CustomDomainCertType.PLATFORM,
      certId: null,
      eoCreated: true,
      eoZoneId: 'zone-test',
      nextSyncAt: new Date(),
      updatedAt: new Date(),
    };
    repository.findOne.mockImplementation(
      ({ where }: { where: Record<string, string> }) => {
        if (where.userId === 'user1') {
          return Promise.resolve(record);
        }
        if (where.aliasNameNormalized === 'live.example.com') {
          return Promise.resolve(null);
        }
        return Promise.resolve(record);
      },
    );
    eoClient.describeAliasDomains.mockResolvedValue({ AliasDomains: [] });
    eoClient.deleteAliasDomain.mockResolvedValue(undefined);
    eoClient.createAliasDomain.mockResolvedValue(undefined);
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'live.example.com', Status: 'moved' }],
    });
    repository.save.mockImplementation(async (data) => data);

    const result = await service.updateConfig('user1', {
      aliasName: 'live.example.com',
      certType: CustomDomainCertType.PLATFORM,
    });

    expect(eoClient.deleteAliasDomain).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      aliasNames: ['video.example.com'],
    });
    expect(eoClient.createAliasDomain).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      aliasName: 'live.example.com',
      targetName: 'watch.52player.net',
      certType: 'none',
    });
    expect(result.aliasName).toBe('live.example.com');
    expect(record.status).toBe(CustomDomainStatus.PENDING_CNAME);
  });

  it('returns existing record for idempotent same alias submit', async () => {
    const existing = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.PENDING_CNAME,
      certType: CustomDomainCertType.PLATFORM,
      updatedAt: new Date(),
    };
    repository.findOne.mockImplementation(({ where }: { where: Record<string, string> }) => {
      if (where.aliasNameNormalized || where.userId) {
        return Promise.resolve(existing);
      }
      return Promise.resolve(null);
    });
    const result = await service.submit('user1', undefined, {
      aliasName: 'video.example.com',
    });
    expect(result.aliasName).toBe('video.example.com');
    expect(eoClient.createAliasDomain).not.toHaveBeenCalled();
  });

  it('manualSync returns cnameCheckStatus from CheckCnameStatus', async () => {
    const record = {
      id: '1',
      userId: 'user1',
      aliasName: 'video.example.com',
      aliasNameNormalized: 'video.example.com',
      targetName: 'watch.52player.net',
      status: CustomDomainStatus.PENDING_CNAME,
      certType: CustomDomainCertType.PLATFORM,
      eoCreated: true,
      nextSyncAt: new Date(),
      updatedAt: new Date(),
    };
    repository.findOne
      .mockResolvedValueOnce(record)
      .mockResolvedValueOnce({ ...record });
    eoClient.checkCnameStatus.mockResolvedValue({
      CnameStatus: [{ RecordName: 'video.example.com', Status: 'moved' }],
    });
    eoClient.describeAliasDomains.mockResolvedValue({
      AliasDomains: [{ AliasName: 'video.example.com', Status: 'pending' }],
    });
    repository.save.mockImplementation(async (data) => data);

    const result = await service.manualSync('user1');

    expect(result?.cnameCheckStatus).toBe('moved');
    expect(result?.status).toBe(CustomDomainStatus.PENDING_CNAME);
  });
});
