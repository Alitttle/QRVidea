import Redis from 'ioredis';
import { Test, TestingModule } from '@nestjs/testing';

jest.mock('../common/initRedis', () => {
  const mockRedis = {
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
  } as unknown as jest.Mocked<Redis>;

  return {
    __esModule: true,
    default: jest.fn().mockResolvedValue(mockRedis),
    RedisManager: {
      getInstance: jest.fn().mockReturnValue({
        init: jest.fn().mockResolvedValue(mockRedis),
        getClient: jest.fn().mockReturnValue(mockRedis),
      }),
    },
  };
});
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { WatchResolverService } from './watch-resolver.service';
import { CustomDomainService } from './custom-domain.service';
import { VideoColumnService } from '../video-column/video-column.service';
import { TrialService } from '../trial/trial.service';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { Album } from '../album/entity/album.entity';
import { Material } from '../material/entity/material.entity';
import { CustomDomainStatus } from './enum/custom-domain-status.enum';

describe('WatchResolverService', () => {
  let service: WatchResolverService;
  const customDomainService = {
    getByHost: jest.fn(),
    getEnabledWatchOriginByUserId: jest.fn(),
  };
  const videoColumnService = {
    getUserIdByColumnRid: jest.fn(),
  };
  const trialService = { assertPublic: jest.fn().mockResolvedValue(undefined) };
  const customPageRepository = {
    findOne: jest.fn(),
  };
  const albumRepository = {
    findOne: jest.fn(),
  };
  // #23525：pageType=material 需要 material 仓储（此处提供 mock，保持既有用例可用）
  const materialRepository = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    trialService.assertPublic.mockReset().mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchResolverService,
        { provide: CustomDomainService, useValue: customDomainService },
        { provide: VideoColumnService, useValue: videoColumnService },
        { provide: TrialService, useValue: trialService },
        {
          provide: getRepositoryToken(CustomPage, 'polyv'),
          useValue: customPageRepository,
        },
        {
          provide: getRepositoryToken(Album, 'polyv'),
          useValue: albumRepository,
        },
        {
          provide: getRepositoryToken(Material, 'polyv'),
          useValue: materialRepository,
        },
      ],
    }).compile();
    service = module.get(WatchResolverService);
  });

  it('allows platform default host without lookup', async () => {
    const result = await service.assertAccessWithCcUserIdFallback({
      host: 'watch.52player.net',
      pageType: 'column',
      resourceId: 'abc123',
    });
    expect(result.result).toBe('allow');
    expect(customDomainService.getByHost).not.toHaveBeenCalled();
  });

  it('returns 404 when host is not enabled', async () => {
    customDomainService.getByHost.mockResolvedValue({
      userId: 'owner1',
      status: CustomDomainStatus.PENDING_CNAME,
      aliasName: 'video.example.com',
    });
    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: 'video.example.com',
        pageType: 'column',
        resourceId: 'rid1',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('resolves enabled custom watch origin by column rid', async () => {
    videoColumnService.getUserIdByColumnRid.mockResolvedValue('owner1');
    customDomainService.getEnabledWatchOriginByUserId.mockResolvedValue(
      'https://video.example.com',
    );

    await expect(
      service.resolveColumnWatchOrigin('rid1'),
    ).resolves.toBe('https://video.example.com');
  });

  it('returns 403 when owner mismatches', async () => {
    customDomainService.getByHost.mockResolvedValue({
      userId: 'owner1',
      status: CustomDomainStatus.ENABLED,
      aliasName: 'video.example.com',
    });
    videoColumnService.getUserIdByColumnRid.mockResolvedValue('other-user');
    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: 'video.example.com',
        pageType: 'column',
        resourceId: 'rid1',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows album access when album owner matches custom domain user', async () => {
    customDomainService.getByHost.mockResolvedValue({
      userId: 'owner1',
      status: CustomDomainStatus.ENABLED,
      aliasName: 'video.example.com',
    });
    albumRepository.findOne.mockResolvedValue({ userId: 'owner1' });


    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: 'video.example.com',
        pageType: 'album',
        resourceId: 'album-123',
      }),
    ).resolves.toEqual({ result: 'allow' });
  });
  afterEach(() => jest.restoreAllMocks());

  it('checks the stored video owner and trial deadline on the public Mexico host', async () => {
    const owner = 'p7db5b91c3'; const id = owner + 'video1';
    const repository = { findOne: jest.fn().mockResolvedValue({ userid: owner }) };
    jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(repository as any);
    await expect(service.assertAccessWithCcUserIdFallback({ host: 'videa.qrveo.com', pageType: 'video', resourceId: id + '_p' })).resolves.toEqual({ result: 'allow' });
    expect(repository.findOne).toHaveBeenCalledWith({ where: { video_pool_id: id, userid: owner } });
    expect(trialService.assertPublic).toHaveBeenCalledWith(owner);
    expect(customDomainService.getByHost).not.toHaveBeenCalled();
  });

  it('cannot infer ownership from a forged video ID prefix when the record does not exist', async () => {
    jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) } as any);
    await expect(service.resolveOwnerUserId('video', 'p7db5b91c3missing_p')).resolves.toBeNull();
  });

  it('rejects an expired owner on the platform host before any public playback is allowed', async () => {
    albumRepository.findOne.mockResolvedValue({ userId: 'expired-owner' });
    trialService.assertPublic.mockRejectedValue(new ForbiddenException('TRIAL_EXPIRED'));
    await expect(service.assertAccessWithCcUserIdFallback({ host: 'videa.qrveo.com', pageType: 'album', resourceId: 'album-1' })).rejects.toThrow(ForbiddenException);
  });

});
