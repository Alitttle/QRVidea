/**
 * #23526 补充契约 —— 素材（软）删除后必须清 cuplayer-watch 预览页缓存。
 *
 * 背景：预览页 `/material/:id` 是可缓存的 HTML。素材软删除后预览接口返回 404（`status !== 'success'`），
 * 但 CDN 里缓存下来的 HTML 在 TTL 内仍能被已发出的二维码/链接打开 —— 内容本不该再看得到。
 * 于是删除路径也要清缓存，且：只清非 video（video 无预览页）、单条失败不影响删除结果。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Material, MaterialType } from './entity/material.entity';
import { MaterialGroup } from './entity/material-group.entity';
import { MaterialReplaceLog } from './entity/material-replace-log.entity';
import { MaterialService } from './material.service';
import { CcUser } from '../user/entity/cc-user.entity';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { SpaceStatService } from '../java-service/space-stat/space-stat.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { CensorService } from '../censor/censor.service';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';

const USER = 'p7db5b91c3';
const PDF_ID = '11111111-1111-4111-8111-111111111111';
const IMAGE_ID = '22222222-2222-4222-8222-222222222222';
const VIDEO_ID = '33333333-3333-4333-8333-333333333333';

const buildMaterial = (over: Record<string, unknown>) =>
  ({
    materialId: PDF_ID,
    userid: USER,
    type: MaterialType.PDF,
    status: 'success',
    fileUrl: `https://test-material.cuplayer.net/${USER}/uploadmaterial/20260101/a.pdf`,
    fileSize: 100,
    originalFilename: 'a.pdf',
    ...over,
  }) as Material;

describe('MaterialService 删除/改名素材 → 清 cuplayer-watch 预览页缓存', () => {
  let service: MaterialService;
  let materialRepository: Record<string, jest.Mock>;
  let materialCdnService: Record<string, jest.Mock>;
  let watchCdnPurgeService: Record<string, jest.Mock>;

  beforeEach(async () => {
    materialRepository = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(async (rows: unknown) => rows),
      findOne: jest.fn(),
      update: jest.fn(),
    };
    materialCdnService = { enqueue: jest.fn().mockResolvedValue(undefined) };
    watchCdnPurgeService = {
      purgeMaterialPages: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialService,
        {
          provide: getRepositoryToken(Material, 'polyv'),
          useValue: materialRepository,
        },
        {
          provide: getRepositoryToken(MaterialGroup, 'polyv'),
          useValue: { findOne: jest.fn(), find: jest.fn() },
        },
        {
          provide: getRepositoryToken(MaterialReplaceLog, 'polyv'),
          useValue: { save: jest.fn(), insert: jest.fn() },
        },
        {
          provide: getRepositoryToken(CcUser, 'polyv'),
          useValue: { findOne: jest.fn(), find: jest.fn() },
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: { get: jest.fn(), set: jest.fn(), zrem: jest.fn() },
        },
        {
          provide: UserResourceAvailableService,
          useValue: { getSpaceItemState: jest.fn() },
        },
        { provide: SpaceStatService, useValue: { updateDiskspace: jest.fn() } },
        { provide: MaterialCdnService, useValue: materialCdnService },
        { provide: WatchCdnPurgeService, useValue: watchCdnPurgeService },
        { provide: CensorService, useValue: { pornIdentify: jest.fn() } },
        { provide: AliOssService, useValue: { delete: jest.fn() } },
        {
          provide: CacheManagerService,
          useValue: { clearResourceItemStateCache: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(MaterialService);
  });

  const purgeTargets = () =>
    (watchCdnPurgeService.purgeMaterialPages.mock.calls[0]?.[0] ??
      []) as Array<Record<string, string>>;

  it('删除非 video 素材 → 清该素材的预览页缓存（materialId + ccUserId）', async () => {
    materialRepository.find.mockResolvedValue([
      buildMaterial({}),
      buildMaterial({ materialId: IMAGE_ID, type: MaterialType.IMAGE }),
    ]);

    const result = await service.deleteMaterial(USER, {
      materialIds: [PDF_ID, IMAGE_ID],
    });

    expect(result.success).toBe(true);
    expect(watchCdnPurgeService.purgeMaterialPages).toHaveBeenCalledTimes(1);
    expect(purgeTargets()).toEqual([
      { materialId: PDF_ID, ccUserId: USER },
      { materialId: IMAGE_ID, ccUserId: USER },
    ]);
  });

  it('video 素材没有预览页 → 不传给它（不刷无意义的 URL）', async () => {
    materialRepository.find.mockResolvedValue([
      buildMaterial({ materialId: VIDEO_ID, type: MaterialType.VIDEO, fileUrl: '' }),
    ]);

    const result = await service.deleteMaterial(USER, {
      materialIds: [VIDEO_ID],
    });

    expect(result.success).toBe(true);
    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });

  it('已删除的素材不重复处理，也不清缓存', async () => {
    materialRepository.find.mockResolvedValue([
      buildMaterial({ status: 'deleted' }),
    ]);

    const result = await service.deleteMaterial(USER, {
      materialIds: [PDF_ID],
    });

    expect(result.success).toBe(false);
    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });

  it('清缓存失败不影响删除结果（软删除已生效）', async () => {
    materialRepository.find.mockResolvedValue([buildMaterial({})]);
    watchCdnPurgeService.purgeMaterialPages.mockRejectedValue(
      new Error('purge boom'),
    );

    const result = await service.deleteMaterial(USER, {
      materialIds: [PDF_ID],
    });

    expect(result.success).toBe(true);
  });

  it('按 videoPoolId 批量删除（video 素材）→ 不触发预览页清理', async () => {
    materialRepository.find.mockResolvedValue([
      buildMaterial({ materialId: VIDEO_ID, type: MaterialType.VIDEO }),
    ]);

    const result = await service.deleteMaterialByVideoPoolId(USER, ['pool-1']);

    expect(result.success).toBe(true);
    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });

  it('改标题 → 清缓存（预览页 <title>/h1 用素材 title）', async () => {
    materialRepository.findOne.mockResolvedValue(
      buildMaterial({ title: '旧标题' }),
    );

    const result = await service.updateMaterial(PDF_ID, USER, {
      title: '新标题',
    });

    expect(result.success).toBe(true);
    expect(watchCdnPurgeService.purgeMaterialPages).toHaveBeenCalledTimes(1);
    expect(purgeTargets()).toEqual([{ materialId: PDF_ID, ccUserId: USER }]);
  });

  it('标题没变 / 只改描述 → 不清缓存（预览页不展示描述）', async () => {
    materialRepository.findOne.mockResolvedValue(
      buildMaterial({ title: '同标题' }),
    );

    await service.updateMaterial(PDF_ID, USER, {
      title: '同标题',
      describ: '只是想改描述',
    });

    expect(watchCdnPurgeService.purgeMaterialPages).not.toHaveBeenCalled();
  });
});
