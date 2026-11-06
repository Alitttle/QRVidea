import { Test, TestingModule } from '@nestjs/testing';
import { WhitelistController } from './whitelist.controller';
import { WhitelistService } from './whitelist.service';
import { Redis } from 'ioredis';

describe('WhitelistController', () => {
  let controller: WhitelistController;
  let module: TestingModule;

  const mockWhitelistService = {
    importWhitelist: jest.fn(),
  };

  const mockRedis = {
    get: jest.fn(),
    set: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
  } as unknown as jest.Mocked<Redis>;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      controllers: [WhitelistController],
      providers: [
        {
          provide: WhitelistService,
          useValue: mockWhitelistService,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
      ],
    }).compile();

    controller = module.get<WhitelistController>(WhitelistController);
  });

  afterEach(async () => {
    jest.clearAllMocks();
    if (module) {
      await module.close();
    }
  });

  afterAll(async () => {
    // 清理资源
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
