// Mock dependencies before imports
jest.mock('os', () => ({
  ...jest.requireActual('os'),
  networkInterfaces: jest.fn().mockReturnValue({
    eth0: [{ address: '127.0.0.1' }],
  }),
}));

jest.mock('../../common/initLogger');
jest.mock('../../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn().mockResolvedValue({
    incrementWithExpiry: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
    zscore: jest.fn(),
    del: jest.fn(),
  }),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { SuperAdminAuthController } from './auth.controller';
import { SuperAdminAuthService } from './auth.service';
import { SuperAdminGuard } from '../guards/super-admin.guard';

describe('SuperAdminAuthController', () => {
  let controller: SuperAdminAuthController;
  let authService: jest.Mocked<SuperAdminAuthService>;

  const createMockAuthService = () => ({
    login: jest.fn(),
    logout: jest.fn(),
    validateToken: jest.fn(),
    refreshTokenExpire: jest.fn(),
    createSuperAdmin: jest.fn(),
    saltPassword: jest.fn(),
    verifyPassword: jest.fn(),
    getToken: jest.fn(),
  });

  const createMockRedis = () => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    expire: jest.fn(),
    quit: jest.fn(),
    disconnect: jest.fn(),
  });

  beforeEach(async () => {
    const mockRedis = createMockRedis();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SuperAdminAuthController],
      providers: [
        {
          provide: SuperAdminAuthService,
          useValue: createMockAuthService(),
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        SuperAdminGuard,
      ],
    }).compile();

    controller = module.get<SuperAdminAuthController>(SuperAdminAuthController);
    authService = module.get(SuperAdminAuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
