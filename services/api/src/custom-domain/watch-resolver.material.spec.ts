/** Mexico ownership contract: stored material.userid and custom_domain.userId share the same user ID.
 * Public platform hosts still check the owner's trial; custom hosts additionally enforce ownership.
 */
import Redis from 'ioredis';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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

const HOST = 'video.customer.com';
const OWNER_ID = 'p7db5b91c3';
const CC_USER_ID = 'p7db5b91c3';
const MATERIAL_ID = '11111111-1111-4111-8111-111111111111';

describe('WatchResolverService.assertAccess(pageType=material)（#23525）', () => {
  let service: WatchResolverService;
  const customDomainService = { getByHost: jest.fn(), getEnabledWatchOriginByUserId: jest.fn() };
  const videoColumnService = { getUserIdByColumnRid: jest.fn() };
  const trialService = { assertPublic: jest.fn().mockResolvedValue(undefined) };
  const customPageRepository = { findOne: jest.fn() };
  const albumRepository = { findOne: jest.fn() };
  const materialRepository = { findOne: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    trialService.assertPublic.mockReset().mockResolvedValue(undefined);
    customDomainService.getByHost.mockResolvedValue({
      userId: OWNER_ID,
      status: CustomDomainStatus.ENABLED,
      aliasName: HOST,
    });
    materialRepository.findOne.mockResolvedValue({
      materialId: MATERIAL_ID,
      userid: CC_USER_ID,
      status: 'success',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchResolverService,
        { provide: CustomDomainService, useValue: customDomainService },
        { provide: VideoColumnService, useValue: videoColumnService },
        { provide: TrialService, useValue: trialService },
        { provide: getRepositoryToken(CustomPage, 'polyv'), useValue: customPageRepository },
        { provide: getRepositoryToken(Album, 'polyv'), useValue: albumRepository },
        { provide: getRepositoryToken(Material, 'polyv'), useValue: materialRepository },
      ],
    }).compile();

    service = module.get(WatchResolverService);
  });

  it('素材与自定义域使用相同的墨西哥 userId → allow', async () => {
    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: HOST,
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).resolves.toEqual({ result: 'allow' });

    expect(materialRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ materialId: MATERIAL_ID }),
      }),
    );
    expect(trialService.assertPublic).toHaveBeenCalledWith(CC_USER_ID);
  });

  it('素材不存在 → 404（不泄漏资源是否存在以外的信息）', async () => {
    materialRepository.findOne.mockResolvedValue(null);

    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: HOST,
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('素材属于别的账号 → 403', async () => {
    materialRepository.findOne.mockResolvedValue({ materialId: MATERIAL_ID, userid: 'other-user', status: 'success' });

    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: HOST,
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('按 materialId 查素材（页面型解析是「由资源反查归属」，不带 userid 过滤）', async () => {
    await service.assertAccessWithCcUserIdFallback({
      host: HOST,
      pageType: 'material' as any,
      resourceId: MATERIAL_ID,
    });

    const findArgs = materialRepository.findOne.mock.calls[0]?.[0] ?? {};
    expect(findArgs.where?.materialId).toBe(MATERIAL_ID);
    expect(findArgs.where?.userid).toBeUndefined();
  });

  it('平台默认域名检查归属者期限后放行', async () => {
    await expect(
      service.assertAccessWithCcUserIdFallback({
        host: 'watch.52player.net',
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).resolves.toEqual({ result: 'allow' });

    expect(materialRepository.findOne).toHaveBeenCalled();
    expect(trialService.assertPublic).toHaveBeenCalledWith(CC_USER_ID);
  });

  it('AssertAccessDto.pageType 联合类型包含 material（对齐 plan §4.4）', () => {
    const dtoSource = readFileSync(
      join(__dirname, 'dto', 'custom-domain.dto.ts'),
      'utf8',
    );
    const pageTypeLine = dtoSource.match(/pageType:\s*([^;]+);/);

    expect(pageTypeLine).not.toBeNull();
    expect(pageTypeLine?.[1]).toContain("'material'");
  });
});
