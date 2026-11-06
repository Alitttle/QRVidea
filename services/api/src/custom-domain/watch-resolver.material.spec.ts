/**
 * #23525 验收契约测试 —— 自定义域 `assert-access` 支持 `pageType: 'material'`
 *
 * 契约来源：docs/execution-plan.md §4.4 + CONTEXT.md D2（唯一真源）
 *   - `AssertAccessDto.pageType` 增加 `'material'`；
 *   - `WatchResolverService.resolveOwnerUserId('material', materialId)`：
 *     查 `material`（排除 deleted）→ `unionUserManager.getUnionIdByVodUserId(material.userid)`；
 *   - custom_domain.user_id 是 unionid，material.userid 是 ccUserId，必须映射后再比归属，
 *     否则配了自定义域名的客户扫码会 403/404。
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
import { UnionUserManager } from '../resource-check/union-user-manager.service';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { Album } from '../album/entity/album.entity';
import { Material } from '../material/entity/material.entity';
import { CustomDomainStatus } from './enum/custom-domain-status.enum';

const HOST = 'video.customer.com';
const UNION_ID = 'union-owner-1';
const CC_USER_ID = 'p7db5b91c3';
const MATERIAL_ID = '11111111-1111-4111-8111-111111111111';

describe('WatchResolverService.assertAccess(pageType=material)（#23525）', () => {
  let service: WatchResolverService;
  const customDomainService = { getByHost: jest.fn(), getEnabledWatchOriginByUserId: jest.fn() };
  const videoColumnService = { getUserIdByColumnRid: jest.fn() };
  const unionUserManager = { getUnionIdByVodUserId: jest.fn() };
  const commonUserUtilsService = { getCcUserId: jest.fn() };
  const customPageRepository = { findOne: jest.fn() };
  const albumRepository = { findOne: jest.fn() };
  const materialRepository = { findOne: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    customDomainService.getByHost.mockResolvedValue({
      userId: UNION_ID,
      status: CustomDomainStatus.ENABLED,
      aliasName: HOST,
    });
    unionUserManager.getUnionIdByVodUserId.mockResolvedValue(UNION_ID);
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
        { provide: UnionUserManager, useValue: unionUserManager },
        { provide: CommonUserUtilsService, useValue: commonUserUtilsService },
        { provide: getRepositoryToken(CustomPage, 'polyv'), useValue: customPageRepository },
        { provide: getRepositoryToken(Album, 'polyv'), useValue: albumRepository },
        { provide: getRepositoryToken(Material, 'polyv'), useValue: materialRepository },
      ],
    }).compile();

    service = module.get(WatchResolverService);
  });

  it('素材归属者与自定义域归属一致 → allow（material.userid 先映射成 unionid）', async () => {
    await expect(
      service.assertAccess({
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
    expect(unionUserManager.getUnionIdByVodUserId).toHaveBeenCalledWith(
      CC_USER_ID,
    );
  });

  it('素材不存在 → 404（不泄漏资源是否存在以外的信息）', async () => {
    materialRepository.findOne.mockResolvedValue(null);

    await expect(
      service.assertAccess({
        host: HOST,
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('素材属于别的账号 → 403', async () => {
    unionUserManager.getUnionIdByVodUserId.mockResolvedValue('another-union');

    await expect(
      service.assertAccess({
        host: HOST,
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('按 materialId 查素材（页面型解析是「由资源反查归属」，不带 userid 过滤）', async () => {
    await service.assertAccess({
      host: HOST,
      pageType: 'material' as any,
      resourceId: MATERIAL_ID,
    });

    const findArgs = materialRepository.findOne.mock.calls[0]?.[0] ?? {};
    expect(findArgs.where?.materialId).toBe(MATERIAL_ID);
    expect(findArgs.where?.userid).toBeUndefined();
  });

  it('平台默认域名直接放行，不查素材', async () => {
    await expect(
      service.assertAccess({
        host: 'watch.52player.net',
        pageType: 'material' as any,
        resourceId: MATERIAL_ID,
      }),
    ).resolves.toEqual({ result: 'allow' });

    expect(materialRepository.findOne).not.toHaveBeenCalled();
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
