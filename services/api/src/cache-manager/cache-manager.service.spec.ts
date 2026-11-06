import { Test, TestingModule } from '@nestjs/testing';
import { CacheManagerService } from './cache-manager.service';
import { VIDEO_JSON_PREFIX } from '../common/redisStaticVal';

describe('CacheManagerService', () => {
  let service: CacheManagerService;
  let redis: { del: jest.Mock };

  beforeEach(async () => {
    redis = {
      del: jest.fn().mockResolvedValue(1),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheManagerService,
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redis,
        },
      ],
    }).compile();

    service = module.get<CacheManagerService>(CacheManagerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('cleanVideoCache 仅删除 Redis videojson key，不请求 delxml.php', async () => {
    const videoPoolId = 'user123_abc456';
    const fetchSpy = jest.spyOn(global, 'fetch');

    await service.cleanVideoCache(videoPoolId);

    expect(redis.del).toHaveBeenCalledWith(`${VIDEO_JSON_PREFIX}${videoPoolId}`);
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });
});
