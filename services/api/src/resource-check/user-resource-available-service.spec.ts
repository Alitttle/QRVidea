import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserResourceAvailableService } from './user-resource-available-service';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { SpaceStatManager } from './space-stat-manager.service';
import { FlowManager } from './flow-manager.service';
import { UserConfigManager } from './user-config-manager.service';
import { UserPackageService } from '../user/user-package.service';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { VideoPoolStatus } from '../common/type';
import { ResourceCodeConst } from './resource.types';
import config from '../config';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'cloud',
  },
}));

jest.mock('../video/entity/video_pool.entity', () => {
  const actual = jest.requireActual('../video/entity/video_pool.entity');
  return {
    ...actual,
    VideoPoolEntityFactory: {
      getRepository: jest.fn(),
    },
  };
});

describe('UserResourceAvailableService', () => {
  let service: UserResourceAvailableService;
  const mockRedis = {
    zremrangebyscore: jest.fn(),
    zscanStream: jest.fn(),
    zrem: jest.fn(),
  };
  const mockSpaceStatManager = {
    getSumSpace: jest.fn().mockResolvedValue(100),
  };
  const mockFlowManager = {
    getSumFlow: jest.fn().mockResolvedValue(50),
  };
  const mockUserConfigManager = {
    getUserConfig: jest.fn(),
    updateUserConfig: jest.fn(),
  };
  const mockUserPackageService = {
    getAvailableTraffic: jest.fn().mockResolvedValue({
      space: 1000,
      flow: 2000,
      expirationtime: new Date(Date.now() + 86400000),
      consumptionflow: 0,
    }),
    provisionDefaultPackage: jest.fn(),
  };
  const qb = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };

  beforeEach(async () => {
    (config as { deployMode: string }).deployMode = 'cloud';
    jest.clearAllMocks();
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue({
      createQueryBuilder: () => qb,
      count: jest.fn(),
    });
    qb.getRawOne.mockResolvedValue({ sumSize: 0 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserResourceAvailableService,
        {
          provide: getRepositoryToken(AvailableTraffic, 'polyv'),
          useValue: {},
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        { provide: SpaceStatManager, useValue: mockSpaceStatManager },
        { provide: FlowManager, useValue: mockFlowManager },
        { provide: UserConfigManager, useValue: mockUserConfigManager },
        { provide: UserPackageService, useValue: mockUserPackageService },
      ],
    }).compile();

    service = module.get(UserResourceAvailableService);
  });

  describe('private deployMode unlimited', () => {
    beforeEach(() => {
      (config as { deployMode: string }).deployMode = 'private';
    });

    it('isSpaceAvailable always returns true without package lookup', async () => {
      await expect(service.isSpaceAvailable('u1')).resolves.toBe(true);
      expect(mockUserPackageService.getAvailableTraffic).not.toHaveBeenCalled();
    });

    it('isFlowAvailable always returns true', async () => {
      await expect(service.isFlowAvailable('u1')).resolves.toBe(true);
    });

    it('isServiceExpired always returns false', async () => {
      await expect(service.isServiceExpired('u1')).resolves.toBe(false);
    });

    it('getSpaceItemStateByUserId returns unlimited available', async () => {
      const state = await service.getSpaceItemStateByUserId('u1');
      expect(state.isAvailable()).toBe(true);
      expect(state.isNoAmountAndOutOfAvailable()).toBe(false);
      expect(state.isNoAmountAndServiceExpired()).toBe(false);
      expect(state.getDisplayTotalAvailable()).toBe(Number.MAX_SAFE_INTEGER);
      expect(state.getTotal()).toBe(Number.MAX_SAFE_INTEGER);
    });

    it('getFlowItemStateByUserId returns unlimited available', async () => {
      const state = await service.getResourceItemStateByUserId(
        'u1',
        ResourceCodeConst.TRAFFIC,
      );
      expect(state.isAvailable()).toBe(true);
      expect(state.getDisplayTotalAvailable()).toBe(Number.MAX_SAFE_INTEGER);
    });
  });

  describe('cloud deployMode', () => {
    it('isSpaceAvailable uses package quota', async () => {
      mockUserPackageService.getAvailableTraffic.mockResolvedValue({
        space: 1000,
        flow: 2000,
        expirationtime: new Date(Date.now() + 86400000),
        consumptionflow: 0,
      });
      mockSpaceStatManager.getSumSpace.mockResolvedValue(100);

      await expect(service.isSpaceAvailable('u1')).resolves.toBe(true);
      expect(mockUserPackageService.getAvailableTraffic).toHaveBeenCalledWith(
        'u1',
      );
    });

    it('isSpaceAvailable false when used >= total', async () => {
      mockUserPackageService.getAvailableTraffic.mockResolvedValue({
        space: 100,
        flow: 2000,
        expirationtime: new Date(Date.now() + 86400000),
        consumptionflow: 0,
      });
      mockSpaceStatManager.getSumSpace.mockResolvedValue(100);

      await expect(service.isSpaceAvailable('u1')).resolves.toBe(false);
    });

    it('adds active video size to material spacestat usage', async () => {
      mockSpaceStatManager.getSumSpace.mockResolvedValue(1000);
      mockUserPackageService.getAvailableTraffic.mockResolvedValue({
        space: 10_000,
        flow: 10_000,
        expirationtime: new Date(Date.now() + 86400000),
        consumptionflow: 0,
      });
      qb.getRawOne.mockResolvedValue({ sumSize: 4000 });

      const state = await service.getSpaceItemStateByUserId('sf472ab8b6');
      expect(state.getTotal() - state.getDisplayTotalAvailable()).toBe(5000);
      expect(mockSpaceStatManager.getSumSpace).toHaveBeenCalledWith(
        'sf472ab8b6',
      );
      expect(qb.andWhere).toHaveBeenCalledWith(
        'video.status NOT IN (:...excluded)',
        {
          excluded: [
            VideoPoolStatus.USER_DELETED,
            VideoPoolStatus.ADMIN_DELETED,
          ],
        },
      );
      expect(ResourceCodeConst.SPACE).toBeDefined();
    });

    it('treats missing video size as zero', async () => {
      qb.getRawOne.mockResolvedValue({ sumSize: null });
      expect(await service.sumActiveVideoSize('u1')).toBe(0);
    });
  });
});
