import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    // Create mock Redis
    const mockRedis = {
      status: 'ready',
    } as Redis;

    // Create mock DataSources
    const mockDataSource = {
      createQueryRunner: jest.fn().mockReturnValue({
        query: jest.fn().mockResolvedValue([{ solution: 2 }]),
        release: jest.fn().mockResolvedValue(undefined),
      }),
    } as unknown as DataSource;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSource,
        },
        {
          provide: getDataSourceToken('polyv'),
          useValue: mockDataSource,
        },
        {
          provide: getDataSourceToken('analytics'),
          useValue: mockDataSource,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
