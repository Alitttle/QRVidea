import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserService } from './user.service';
import { User } from './entity/user.entity';
import { CcUserChildren } from './entity/cc-user-children.entity';
import { AvailableTraffic } from './entity/available-traffic.entity';
import { PackageEntitlementService } from './package-entitlement.service';

const existing = {
  userId: 'db-user',
  email: 'a@b.com',
  company: '',
  name: '',
  telephone: '',
  business: '',
  teamScale: '',
  webDomain: '',
};

describe('UserService', () => {
  let service: UserService;
  const userRepository = {
    findOne: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  };
  const availableTrafficRepository = { findOne: jest.fn() };
  const ccUserChildrenRepository = { findOne: jest.fn() };
  const packageEntitlementService = {
    getAlbumMaxNum: jest.fn(),
    isFreeTierUser: jest.fn(),
  };
  const redis = { del: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: getRepositoryToken(User, 'default'), useValue: userRepository },
        {
          provide: getRepositoryToken(AvailableTraffic, 'polyv'),
          useValue: availableTrafficRepository,
        },
        {
          provide: getRepositoryToken(CcUserChildren, 'polyv'),
          useValue: ccUserChildrenRepository,
        },
        {
          provide: PackageEntitlementService,
          useValue: packageEntitlementService,
        },
        { provide: 'default_IORedisModuleConnectionToken', useValue: redis },
      ],
    }).compile();

    service = module.get(UserService);
  });

  it('getMaxAlbumNumByUserId delegates to package entitlements', async () => {
    packageEntitlementService.getAlbumMaxNum.mockResolvedValue(10);
    await expect(service.getMaxAlbumNumByUserId('u1')).resolves.toBe(10);
    expect(packageEntitlementService.getAlbumMaxNum).toHaveBeenCalledWith('u1');
  });

  it('isCuplayeFreePackageUser delegates to package entitlements', async () => {
    packageEntitlementService.isFreeTierUser.mockResolvedValue(true);
    await expect(service.isCuplayeFreePackageUser('u1')).resolves.toBe(true);
  });

  it('isCuplayerRegisterUser returns true when user exists', async () => {
    userRepository.findOne.mockResolvedValue({ userId: 'u1' });
    await expect(
      service.isCuplayerRegisterUser('a@b.com'),
    ).resolves.toBe(true);
  });

  describe('findChildByEmail', () => {
    it('should return child by email', async () => {
      const child = { childuserid: 'c1', childemail: 'c@test.com' };
      ccUserChildrenRepository.findOne.mockResolvedValue(child as any);

      const result = await service.findChildByEmail('c@test.com');

      expect(ccUserChildrenRepository.findOne).toHaveBeenCalledWith({
        where: { childemail: 'c@test.com' },
      });
      expect(result).toEqual(child);
    });

    it('should return null for empty email', async () => {
      const result = await service.findChildByEmail('');
      expect(result).toBeNull();
      expect(ccUserChildrenRepository.findOne).not.toHaveBeenCalled();
    });
  });

  describe('findUserByEmailForFront', () => {
    const testEmail = 'test@example.com';

    beforeEach(() => {
      userRepository.update.mockResolvedValue({ affected: 1 });
      redis.del.mockResolvedValue(1);
    });

    it('updates the email-matched user when jwt userid differs', async () => {
      userRepository.findOne.mockImplementation(async ({ where }) => {
        if (where?.email === 'a@b.com') {
          return existing;
        }
        return null;
      });

      const result = await service.updateProfile(
        'jwt-user',
        {
          orgName: 'New Co',
          contactName: 'Ada',
          contactPhone: '+52 1',
          industry: '互联网和相关服务',
          scale: '1-50人',
          website: 'https://acme.example',
        },
        'a@b.com',
      );

      expect(result.success).toBe(true);
      expect(userRepository.update).toHaveBeenCalledWith(
        { userId: 'db-user' },
        expect.objectContaining({
          company: 'New Co',
          name: 'Ada',
          telephone: '+52 1',
          business: '互联网和相关服务',
          teamScale: '1-50人',
          webDomain: 'https://acme.example',
        }),
      );
      expect(redis.del).toHaveBeenCalledWith('user:db-user');
      expect(redis.del).toHaveBeenCalledWith('user:jwt-user');
    });

    it('falls back to jwt userid when email is empty', async () => {
      userRepository.findOne.mockResolvedValue(existing);

      const result = await service.updateProfile('db-user', {
        contactName: 'Ada',
        orgName: 'New Co',
      });

      expect(result.success).toBe(true);
      expect(userRepository.update).toHaveBeenCalledWith(
        { userId: 'db-user' },
        expect.objectContaining({ name: 'Ada', company: 'New Co' }),
      );
    });

    it('fails when no user is found', async () => {
      userRepository.findOne.mockResolvedValue(null);
      const result = await service.updateProfile('missing', {
        contactName: 'Ada',
      });
      expect(result.success).toBe(false);
      expect(userRepository.update).not.toHaveBeenCalled();
    });

    it('fails when update writes zero rows', async () => {
      userRepository.findOne.mockResolvedValue(existing);
      userRepository.update.mockResolvedValue({ affected: 0 });
      const result = await service.updateProfile(
        'db-user',
        { contactName: 'Ada' },
        'a@b.com',
      );
      expect(result.success).toBe(false);
    });
  });

  describe('isChildUserOnly', () => {
    it('returns false without childUserid', async () => {
      await expect(service.isChildUserOnly()).resolves.toBe(false);
      await expect(service.isChildUserOnly(null)).resolves.toBe(false);
      expect(ccUserChildrenRepository.findOne).not.toHaveBeenCalled();
    });

    it('returns true when viewAllVideosEnabled is N', async () => {
      ccUserChildrenRepository.findOne.mockResolvedValue({
        childuserid: 'c1',
        viewAllVideosEnabled: 'N',
      } as any);

      await expect(service.isChildUserOnly('c1')).resolves.toBe(true);
      expect(ccUserChildrenRepository.findOne).toHaveBeenCalledWith({
        where: { childuserid: 'c1' },
      });
    });

    it('returns false when viewAllVideosEnabled is Y', async () => {
      ccUserChildrenRepository.findOne.mockResolvedValue({
        childuserid: 'c1',
        viewAllVideosEnabled: 'Y',
      } as any);

      await expect(service.isChildUserOnly('c1')).resolves.toBe(false);
    });
  });
});
