import { Test, TestingModule } from '@nestjs/testing';
import { PackageEntitlementService } from './package-entitlement.service';
import { UserPackageService } from './user-package.service';

describe('PackageEntitlementService', () => {
  let service: PackageEntitlementService;
  const userPackageService = {
    resolvePackagetypeIdForUser: jest.fn(),
    getAvailableTraffic: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PackageEntitlementService,
        { provide: UserPackageService, useValue: userPackageService },
      ],
    }).compile();

    service = module.get(PackageEntitlementService);
  });

  it('downgrades limits when package expired', async () => {
    userPackageService.resolvePackagetypeIdForUser.mockResolvedValue(118);
    userPackageService.getAvailableTraffic.mockResolvedValue({
      expirationtime: new Date('2020-01-01'),
    });

    const ent = await service.getEntitlementsForUser('u1');
    expect(ent.expired).toBe(true);
    expect(ent.albumMaxNum).toBe(1);
    expect(ent.videoColumnMaxNum).toBe(1);
    expect(ent.videoEncryptEnabled).toBe(false);
  });

  it('returns enterprise limits when active', async () => {
    userPackageService.resolvePackagetypeIdForUser.mockResolvedValue(118);
    userPackageService.getAvailableTraffic.mockResolvedValue({
      expirationtime: new Date(Date.now() + 86400000),
    });

    const ent = await service.getEntitlementsForUser('u1');
    expect(ent.videoColumnMaxNum).toBe(100);
    expect(ent.videoEncryptEnabled).toBe(true);
  });
});
