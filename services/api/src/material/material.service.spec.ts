jest.mock('../common/initLogger', () => ({
  outputLogger: {
    error: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

jest.mock('../ali-oss/ali-oss.service', () => ({
  AliOssService: jest.fn(),
}));

// 保留真实的实体导出（MaterialModule → VideoModule → video.service 会用它们在 @InjectRepository 里
// 生成 DI token；整体 mock 成空对象会让 getRepositoryToken 收到 undefined 而抛循环依赖错误），
// 只把 `VideoPoolEntityFactory.getRepository` 换成 mock。
jest.mock('../video/entity/video_pool.entity', () => ({
  ...jest.requireActual('../video/entity/video_pool.entity'),
  VideoPoolEntityFactory: {
    getRepository: jest.fn(),
  },
}));

const mockGetVPoolIdFromVid = jest.fn((id: string) => id);

jest.mock('../common/tools', () => ({
  getVPoolIdFromVid: (id: string) => mockGetVPoolIdFromVid(id),
}));

const mockRandomUUID = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';
const mockMd5Hex = 'f'.repeat(32);
jest.mock('crypto', () => ({
  createHash: jest.fn(() => ({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn().mockReturnValue(mockMd5Hex),
  })),
  randomUUID: jest.fn(() => mockRandomUUID),
}));

// D17：软删素材成功后要失效被引用专栏的观看端学习资料缓存（@RedisCache / deleteRedisCacheBatch 会连 Redis）。
// 沿用 video-column-learning-material.service.spec.ts 的写法 mock 掉 initRedis，直接观测 redis.del 收到的精确 key。
jest.mock('../common/initRedis', () => {
  const redis = {
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    disconnect: jest.fn(),
    status: 'ready' as const,
  };
  return { __esModule: true, default: jest.fn().mockResolvedValue(redis) };
});

// D18：替换 / 改名两条写路径要失效观看端学习资料缓存（`clearWatchLearningMaterialCacheForMaterial`）。
// 只**部分** mock：把新的素材级函数换成 jest.fn 观测「是否被调用、参数是不是该素材」，
// 其余导出（`clearWatchLearningMaterialCacheForColumns` / `resolveColumnsUsingMaterial`）保留真实现，
// 以免破坏下方 D17 既有的「假 DataSource + redis.del 精确 key」用例（断言不得放宽）。
// 观测方式与 D17 一致：不锁实现细节、只断言对外契约（哪个素材、成功后才调）。
jest.mock('../video-column/watch-learning-material-cache', () => {
  const actual = jest.requireActual('../video-column/watch-learning-material-cache');
  return {
    ...actual,
    clearWatchLearningMaterialCacheForMaterial: jest.fn().mockResolvedValue(undefined),
  };
});

const mockSpaceStatService = {
  updateDiskspace: jest.fn().mockResolvedValue(undefined),
};
const mockMaterialCdnService = {
  enqueue: jest.fn().mockResolvedValue(undefined),
};
const mockCacheManagerService = {
  clearResourceItemStateCache: jest.fn().mockResolvedValue(undefined),
};
const mockCensorService = {
  pornIdentify: jest.fn().mockResolvedValue(true),
};

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MaterialService } from './material.service';
import { MaterialType } from './entity/material.entity';
import { MaterialResponseDto } from './dto/material.dto';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { ClassifyVideo } from '../video/entity/video_setting.entity';
import { portResult } from '../common/common';
import initRedis from '../common/initRedis';
import { COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE } from '../common/redisStaticVal';
import {
  TypeOrmModule,
  getDataSourcePrefix,
  getRepositoryToken,
} from '@nestjs/typeorm';
import { MaterialModule } from './material.module';
import { VideoColumnLearningMaterial } from '../video-column/entities/video-column-learning-material.entity';

/** Nest 装饰器写进 Reflect 的元数据 key（@nestjs/common/constants；与 auth.controller.applet-token.spec.ts 同口径，避免深层 import） */
const SELF_DECLARED_DEPS_METADATA = 'self:paramtypes';
const OPTIONAL_DEPS_METADATA = 'optional:paramtypes';

const mockGetRepository = VideoPoolEntityFactory.getRepository as jest.Mock;

const defaultMockSpaceState = {
  getDisplayTotalAvailable: jest.fn().mockReturnValue(1024 * 1024 * 1024),
  isNoAmountAndOutOfAvailable: jest.fn().mockReturnValue(false),
};

function createTestMaterialService(options?: {
  materialRepository?: any;
  materialGroupRepository?: any;
  redis?: any;
  userService?: any;
  userResourceAvailableService?: any;
}): MaterialService {
  return new MaterialService(
    (options?.materialRepository ?? {}) as any,
    (options?.materialGroupRepository ?? {}) as any,
    (options?.redis ?? {
      zadd: jest.fn(),
      zrem: jest.fn().mockResolvedValue(1),
    }) as any,
    (options?.userService ?? {
      getUserById: jest.fn().mockResolvedValue({ userId: 'user-1' }),
    }) as any,
    (options?.userResourceAvailableService ?? {
      getSpaceItemStateByUserId: jest
        .fn()
        .mockResolvedValue(defaultMockSpaceState),
    }) as any,
    mockSpaceStatManager as any,
    mockMaterialCdnService as any,
    {} as any,
  );
}

describe('MaterialService - getGroupList', () => {
  let service: MaterialService;
  let materialRepository: any;
  let materialGroupRepository: any;

  beforeEach(() => {
    materialRepository = {
      createQueryBuilder: jest.fn(),
    };

    materialGroupRepository = {
      find: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    service = new MaterialService(
      materialRepository as any,
      materialGroupRepository as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should filter material counts by type when type is provided', async () => {
    const now = new Date();
    materialGroupRepository.find.mockResolvedValue([
      {
        id: 1,
        userid: 'user-1',
        name: 'group-1',
        type: MaterialType.IMAGE,
        sortOrder: 0,
        ptime: now,
        lmodify: now,
      },
    ]);

    const andWhereCalls: { condition: string; params?: any }[] = [];

    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn(function (condition: string, params?: any) {
        andWhereCalls.push({ condition, params });
        return this;
      }),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ groupId: 1, count: '2' }]),
    };

    materialRepository.createQueryBuilder.mockReturnValue(qb as any);

    const groupQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    materialGroupRepository.createQueryBuilder.mockReturnValue(groupQb as any);

    const result = await service.getGroupList('user-1', MaterialType.IMAGE);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
    expect(result[0].materialCount).toBe(2);

    const typeCondition = andWhereCalls.find(
      (call) => call.condition === 'material.type = :type',
    );

    expect(typeCondition).toBeDefined();
    expect(typeCondition?.params?.type).toBe(MaterialType.IMAGE);
  });

  it('should not apply type filter when type is not provided', async () => {
    const now = new Date();
    materialGroupRepository.find.mockResolvedValue([
      {
        id: 1,
        userid: 'user-1',
        name: 'group-1',
        type: MaterialType.IMAGE,
        sortOrder: 0,
        ptime: now,
        lmodify: now,
      },
    ]);

    const andWhereCalls: { condition: string; params?: any }[] = [];

    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn(function (condition: string, params?: any) {
        andWhereCalls.push({ condition, params });
        return this;
      }),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ groupId: 1, count: '3' }]),
    };

    materialRepository.createQueryBuilder.mockReturnValue(qb as any);

    const groupQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    materialGroupRepository.createQueryBuilder.mockReturnValue(groupQb as any);

    const result = await service.getGroupList('user-1');

    expect(result).toHaveLength(1);
    expect(result[0].materialCount).toBe(3);

    const typeCondition = andWhereCalls.find(
      (call) => call.condition === 'material.type = :type',
    );

    expect(typeCondition).toBeUndefined();
  });

  it('should filter material counts by status when status is provided', async () => {
    const now = new Date();
    materialGroupRepository.find.mockResolvedValue([
      {
        id: 1,
        userid: 'user-1',
        name: 'group-1',
        type: MaterialType.IMAGE,
        sortOrder: 0,
        ptime: now,
        lmodify: now,
      },
    ]);

    const andWhereCalls: { condition: string; params?: any }[] = [];

    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn(function (condition: string, params?: any) {
        andWhereCalls.push({ condition, params });
        return this;
      }),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ groupId: 1, count: '1' }]),
    };

    materialRepository.createQueryBuilder.mockReturnValue(qb as any);

    const groupQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    materialGroupRepository.createQueryBuilder.mockReturnValue(groupQb as any);

    const result = await service.getGroupList(
      'user-1',
      MaterialType.IMAGE,
      undefined,
      'success' as any,
    );

    expect(result).toHaveLength(1);
    expect(result[0].materialCount).toBe(1);

    const statusCondition = andWhereCalls.find(
      (call) => call.condition === 'material.status = :statusFilter',
    );

    expect(statusCondition).toBeDefined();
    expect(statusCondition?.params?.statusFilter).toBe('success');
  });

  it('should filter groups by parentId when provided', async () => {
    const now = new Date();
    materialGroupRepository.find.mockResolvedValue([
      {
        id: 2,
        userid: 'user-1',
        name: 'child-group',
        type: MaterialType.IMAGE,
        sortOrder: 1,
        parentId: 1,
        ptime: now,
        lmodify: now,
      },
    ]);

    const qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ groupId: 2, count: '1' }]),
    };

    materialRepository.createQueryBuilder.mockReturnValue(qb as any);

    const groupQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ parentId: 2, count: '1' }]),
    };
    materialGroupRepository.createQueryBuilder.mockReturnValue(groupQb as any);

    const result = await service.getGroupList('user-1', undefined, 1);

    expect(materialGroupRepository.find).toHaveBeenCalledWith({
      where: { userid: 'user-1', parentId: 1 },
      order: { sortOrder: 'ASC', ptime: 'ASC' },
    });
    expect(result[0].parentId).toBe(1);
    expect(result[0].materialCount).toBe(1);
    expect(result[0].childGroupCount).toBe(1);
  });
});

describe('MaterialService - getMaterialList CDN fileUrl', () => {
  let service: MaterialService;
  let materialRepository: any;
  let materialGroupRepository: any;

  beforeEach(() => {
    materialRepository = {
      createQueryBuilder: jest.fn(),
    };
    materialGroupRepository = { find: jest.fn() };
    service = new MaterialService(
      materialRepository as any,
      materialGroupRepository as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should return CDN auth URL for non-video material (image)', async () => {
    const list = [
      {
        materialId: 'm1',
        userid: 'user-1',
        type: MaterialType.IMAGE,
        title: 'img',
        originalFilename: 'a.png',
        fileSize: 100,
        fileUrl: 'https://oss.example.com/material/user-1/a.png',
        group_id: 1,
        group: { name: '默认' },
        videoPoolId: null,
        mimeType: 'image/png',
        describ: null,
        ptime: new Date(),
        lmodify: new Date(),
        status: 'normal',
      },
    ];
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([list, 1]),
    };
    materialRepository.createQueryBuilder.mockReturnValue(qb);

    const result = await service.getMaterialList('user-1', {
      page: 1,
      pageSize: 20,
      type: MaterialType.IMAGE,
    });

    expect(result.list).toHaveLength(1);
    expect(result.list[0].fileUrl).toMatch(
      /^https:\/\/static\.kingswayvideo\.com\/material\/user-1\/a\.png/,
    );
  });

  it('private deploy returns raw RustFS fileUrl for image material', async () => {
    const config = require('../config').default as { deployMode: string };
    const prevMode = config.deployMode;
    config.deployMode = 'private';
    const rawUrl =
      'http://127.0.0.1:30900/vod-material/user-1/uploadmaterial/20260714/a.png';
    const list = [
      {
        materialId: 'm-private',
        userid: 'user-1',
        type: MaterialType.IMAGE,
        title: 'img',
        originalFilename: 'a.png',
        fileSize: 100,
        fileUrl: rawUrl,
        group_id: null,
        group: null,
        videoPoolId: null,
        mimeType: 'image/png',
        describ: null,
        ptime: new Date(),
        lmodify: new Date(),
        status: 'success',
      },
    ];
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([list, 1]),
    };
    materialRepository.createQueryBuilder.mockReturnValue(qb);

    try {
      const result = await service.getMaterialList('user-1', {
        page: 1,
        pageSize: 20,
        type: MaterialType.IMAGE,
      });
      expect(result.list[0].fileUrl).toBe(rawUrl);
    } finally {
      config.deployMode = prevMode;
    }
  });

  it('should return raw fileUrl for video material (firstImage 由 Controller 富化)', async () => {
    const rawUrl = 'https://vod.polyv.net/xxx.mp4';
    const list = [
      {
        materialId: 'm2',
        userid: 'user-1',
        type: MaterialType.VIDEO,
        title: 'v',
        originalFilename: 'v.mp4',
        fileSize: 1000,
        fileUrl: rawUrl,
        group_id: 1,
        group: { name: '默认' },
        videoPoolId: 'pool-1',
        mimeType: 'video/mp4',
        describ: null,
        ptime: new Date(),
        lmodify: new Date(),
        status: 'normal',
      },
    ];
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([list, 1]),
    };
    materialRepository.createQueryBuilder.mockReturnValue(qb);

    const result = await service.getMaterialList('user-1', {
      page: 1,
      pageSize: 20,
      type: MaterialType.VIDEO,
    });

    expect(result.list[0].fileUrl).toBe(rawUrl);
    expect(result.list[0].firstImage).toBeUndefined();
  });
});

describe('MaterialService - getMaterialList status filter', () => {
  let service: MaterialService;
  let materialRepository: any;
  let andWhereCalls: { condition: string; params?: any }[];

  beforeEach(() => {
    andWhereCalls = [];

    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn(function (condition: string, params?: any) {
        andWhereCalls.push({ condition, params });
        return this;
      }),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      __andWhereCalls: andWhereCalls,
    };

    materialRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };

    service = new MaterialService(
      materialRepository as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should apply status condition when status is provided', async () => {
    await service.getMaterialList('user-1', {
      type: MaterialType.IMAGE,
      status: 'preuploading',
      page: 1,
      pageSize: 20,
    } as any);

    const statusCondition = andWhereCalls.find(
      (call) => call.condition === 'material.status = :statusFilter',
    );

    expect(statusCondition).toBeDefined();
    expect(statusCondition?.params?.statusFilter).toBe('preuploading');
  });

  it('should default to success status when status is not provided', async () => {
    await service.getMaterialList('user-1', {
      type: MaterialType.IMAGE,
      page: 1,
      pageSize: 20,
    } as any);

    const statusCondition = andWhereCalls.find(
      (call) => call.condition === 'material.status = :statusFilter',
    );
    const successCondition = andWhereCalls.find(
      (call) => call.condition === 'material.status = :successStatus',
    );

    expect(statusCondition).toBeUndefined();
    expect(successCondition).toBeDefined();
    expect(successCondition?.params?.successStatus).toBe('success');
  });
});

describe('MaterialService - getMaterialById CDN fileUrl', () => {
  let service: MaterialService;
  let materialRepository: any;

  beforeEach(() => {
    materialRepository = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    service = new MaterialService(
      materialRepository as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should return CDN auth URL for non-video material in getMaterialById', async () => {
    materialRepository.findOne.mockResolvedValue({
      materialId: 'm1',
      userid: 'user-1',
      type: MaterialType.PDF,
      title: 'doc',
      originalFilename: 'doc.pdf',
      fileSize: 200,
      fileUrl: 'https://oss.example.com/files/doc.pdf',
      group_id: 1,
      group: { name: '默认' },
      videoPoolId: null,
      mimeType: 'application/pdf',
      describ: null,
      ptime: new Date(),
      lmodify: new Date(),
      status: 'normal',
    });

    const result = await service.getMaterialById('m1', 'user-1');

    expect(result.success).toBe(true);
    const data = result.data as MaterialResponseDto | undefined;
    expect(data?.fileUrl).toMatch(
      /^https:\/\/static\.kingswayvideo\.com\/files\/doc\.pdf/,
    );
  });

  it('should return raw fileUrl for video in getMaterialById', async () => {
    const rawUrl = 'https://vod.polyv.net/v.mp4';
    materialRepository.findOne.mockResolvedValue({
      materialId: 'm2',
      userid: 'user-1',
      type: MaterialType.VIDEO,
      title: 'v',
      originalFilename: 'v.mp4',
      fileSize: 1000,
      fileUrl: rawUrl,
      group_id: 1,
      group: { name: '默认' },
      videoPoolId: 'pool-1',
      mimeType: 'video/mp4',
      describ: null,
      ptime: new Date(),
      lmodify: new Date(),
      status: 'normal',
    });

    const result = await service.getMaterialById('m2', 'user-1');

    expect(result.success).toBe(true);
    const data = result.data as MaterialResponseDto | undefined;
    expect(data?.fileUrl).toBe(rawUrl);
  });
});

describe('MaterialService - getMaterialWithCreate', () => {
  let service: MaterialService;
  let materialRepository: any;
  let materialGroupRepository: any;

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };
    materialGroupRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    service = new MaterialService(
      materialRepository as any,
      materialGroupRepository as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should return existing material when not deleted', async () => {
    const existing = { materialId: 'm1', userid: 'user-1', status: 'success' };
    materialRepository.findOne.mockResolvedValue(existing);

    const result = await service.getMaterialWithCreate({
      userId: 'user-1',
      materialId: 'm1',
    });

    expect(result).toBe(existing);
    expect(mockGetRepository).not.toHaveBeenCalled();
  });

  it('should create video material when material not exists but video exists', async () => {
    materialRepository.findOne
      .mockResolvedValueOnce(null) // by materialId
      .mockResolvedValueOnce(null); // by videoPoolId

    const createdMaterial = {
      materialId: 'm-video-1',
      userid: 'user-1',
      status: 'success',
    };
    materialRepository.create.mockReturnValue(createdMaterial);
    materialRepository.save.mockResolvedValue(createdMaterial);

    const mockVideoFindOne = jest.fn().mockResolvedValue({
      video_pool_id: 'v123',
      userid: 'user-1',
      title: 'Video Title',
      size: '100',
    });
    mockGetRepository.mockReturnValue({ findOne: mockVideoFindOne });

    const result = await service.getMaterialWithCreate({
      userId: 'user-1',
      materialId: 'v123',
    });

    expect(mockGetVPoolIdFromVid).toHaveBeenCalledWith('v123');
    // video_pool 按 userid 首字母分表，必须用 userId 而不是视频 id
    expect(mockGetRepository).toHaveBeenCalledWith('user-1');
    expect(mockVideoFindOne).toHaveBeenCalledWith({
      where: { video_pool_id: 'v123', userid: 'user-1' },
    });
    expect(materialRepository.create).toHaveBeenCalled();
    expect(materialRepository.save).toHaveBeenCalledWith(createdMaterial);
    expect(result).toBe(createdMaterial);
  });

  it('should look up video shard by userId even when materialId is a video pool id', async () => {
    materialRepository.findOne.mockResolvedValue(null);
    mockGetRepository.mockReturnValue({ findOne: jest.fn().mockResolvedValue(null) });

    await service.getMaterialWithCreate({
      userId: 'sf472ab8b6',
      materialId: 'e8f1a2b3c4d5e6f7',
    });

    expect(mockGetRepository).toHaveBeenCalledWith('sf472ab8b6');
    expect(mockGetRepository).not.toHaveBeenCalledWith('e8f1a2b3c4d5e6f7');
  });
});

describe('MaterialService - moveMaterialToGroup', () => {
  let service: MaterialService;
  let materialRepository: any;
  let materialGroupRepository: any;

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = { save: jest.fn().mockResolvedValue(undefined) };
    materialGroupRepository = { findOne: jest.fn() };

    service = new MaterialService(
      materialRepository as any,
      materialGroupRepository as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should return fail when target group not found', async () => {
    materialGroupRepository.findOne.mockResolvedValue(null);

    const result = await service.moveMaterialToGroup('user-1', {
      materialIds: ['m1'],
      groupId: 999,
    });

    expect(result.success).toBe(false);
    expect(result.message).toBe('目标分组不存在');
    expect(materialRepository.save).not.toHaveBeenCalled();
  });

  it('should return fail when no materials found', async () => {
    materialGroupRepository.findOne.mockResolvedValue({
      id: 1,
      userid: 'user-1',
    });
    jest.spyOn(service, 'getMaterialWithCreate').mockResolvedValue(undefined);

    const result = await service.moveMaterialToGroup('user-1', {
      materialIds: ['nonexistent'],
      groupId: 1,
    });

    expect(result.success).toBe(false);
    expect(result.message).toBe('没有找到要移动的素材');
    expect(materialRepository.save).not.toHaveBeenCalled();
  });

  it('should move materials to group', async () => {
    const targetGroup = { id: 2, userid: 'user-1', type: MaterialType.IMAGE };
    materialGroupRepository.findOne.mockResolvedValue(targetGroup);

    const videoMaterial = {
      materialId: 'm1',
      userid: 'user-1',
      type: MaterialType.IMAGE,
      videoPoolId: 'vpool-123',
      group_id: 1,
    };
    const imageMaterial = {
      materialId: 'm2',
      userid: 'user-1',
      type: MaterialType.IMAGE,
      videoPoolId: null,
      group_id: 1,
    };
    jest
      .spyOn(service, 'getMaterialWithCreate')
      .mockResolvedValueOnce(videoMaterial as any)
      .mockResolvedValueOnce(imageMaterial as any);

    const result = await service.moveMaterialToGroup('user-1', {
      materialIds: ['m1', 'm2'],
      groupId: 2,
    });

    expect(result.success).toBe(true);
    expect(materialRepository.save).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ group_id: 2, materialId: 'm1' }),
        expect.objectContaining({ group_id: 2, materialId: 'm2' }),
      ]),
    );
  });
});

describe('MaterialService - deleteGroup', () => {
  let service: MaterialService;
  let materialRepository: any;
  let materialGroupRepository: any;

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      find: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    materialGroupRepository = {
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    service = new MaterialService(
      materialRepository as any,
      materialGroupRepository as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should return fail when group not found', async () => {
    materialGroupRepository.findOne.mockResolvedValue(null);

    const result = await service.deleteGroup(999, 'user-1');

    expect(result.success).toBe(false);
    expect(result.message).toBe('分组不存在');
    expect(materialRepository.update).not.toHaveBeenCalled();
    expect(materialGroupRepository.remove).not.toHaveBeenCalled();
  });

  it('should ungroup materials and remove group when group has materials', async () => {
    const group = { id: 1, userid: 'user-1', name: 'My Group' };
    materialGroupRepository.findOne.mockResolvedValue(group);
    const videoMaterial = {
      materialId: 'm1',
      userid: 'user-1',
      type: MaterialType.VIDEO,
      videoPoolId: 'vpool-1',
      group_id: 1,
    };
    const imageMaterial = {
      materialId: 'm2',
      userid: 'user-1',
      type: MaterialType.IMAGE,
      videoPoolId: null,
      group_id: 1,
    };
    materialRepository.find.mockResolvedValue([videoMaterial, imageMaterial]);

    const result = await service.deleteGroup(1, 'user-1');

    expect(result.success).toBe(true);
    expect(materialRepository.update).toHaveBeenCalledWith(
      { group_id: 1, userid: 'user-1' },
      expect.objectContaining({ group_id: null }),
    );
    expect(materialGroupRepository.remove).toHaveBeenCalledWith(group);
  });

  it('should remove group without updating materials when group has no materials', async () => {
    const group = { id: 1, userid: 'user-1', name: 'Empty Group' };
    materialGroupRepository.findOne.mockResolvedValue(group);
    materialRepository.find.mockResolvedValue([]);

    const result = await service.deleteGroup(1, 'user-1');

    expect(result.success).toBe(true);
    expect(materialRepository.update).not.toHaveBeenCalled();
    expect(materialGroupRepository.remove).toHaveBeenCalledWith(group);
  });
});

describe('MaterialService - unique material title generation', () => {
  let service: MaterialService;
  let materialRepository: any;
  let materialGroupRepository: any;
  let redis: any;

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };
    materialGroupRepository = {
      findOne: jest.fn(),
    };
    redis = {
      zadd: jest.fn(),
      zrem: jest.fn().mockResolvedValue(1),
    };

    service = new MaterialService(
      materialRepository as any,
      materialGroupRepository as any,
      ccUserRepository as any,
      redis as any,
      userResourceAvailableService as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  it('should append number suffix when title already exists for same user and type (including batch)', async () => {

    // 数据库中已存在：标题、标题(1)
    materialRepository.find.mockResolvedValue([
      { title: '我的素材' },
      { title: '我的素材(1)' },
    ]);

    const createdMaterials: any[] = [];
    materialRepository.create.mockImplementation((payload: any) => {
      createdMaterials.push(payload);
      return payload;
    });
    materialRepository.save.mockImplementation(async (payload: any) => payload);

    const result = await service.uploadMaterial({
      user: { userid: 'user-1' } as any,
      body: {
        materials: [
          {
            title: '我的素材',
            filename: 'a.png',
            size: 100,
            type: MaterialType.IMAGE,
          },
          {
            title: '我的素材',
            filename: 'b.png',
            size: 200,
            type: MaterialType.IMAGE,
          },
        ],
      } as any,
      ip: '127.0.0.1',
    });

    expect(result.success).toBe(true);
    expect(createdMaterials).toHaveLength(2);
    expect(createdMaterials[0].title).toBe('我的素材(2)');
    expect(createdMaterials[1].title).toBe('我的素材(3)');
  });

  it('createVideoMaterial should generate unique title when duplicates exist', async () => {
    materialRepository.find.mockResolvedValue([
      { title: '视频标题' },
      { title: '视频标题(1)' },
    ]);

    const createdMaterials: any[] = [];
    materialRepository.create.mockImplementation((payload: any) => {
      createdMaterials.push(payload);
      return payload;
    });
    materialRepository.save.mockImplementation(async (payload: any) => payload);

    const saved = await service.createVideoMaterial({
      userId: 'user-1',
      videoPoolId: 'v123',
      title: '视频标题',
      filename: 'video.mp4',
      size: 1000,
      fileUrl: 'https://example.com/video.mp4',
    });

    expect(saved.title).toBe('视频标题(2)');
    expect(createdMaterials[0].title).toBe('视频标题(2)');
  });
});

describe('MaterialService - uploadMaterialSuccess', () => {
  let service: MaterialService;
  let materialRepository: any;

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    redis = {
      zrem: jest.fn().mockResolvedValue(1),
    };
    service = new MaterialService(
      materialRepository as any,
      {} as any,
      {} as any,
      redis as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      censor as any,
      {} as any,
      mockCacheManagerService as any,
    );
  });

  const baseMaterial = {
    materialId: 'mid-1',
    userid: 'user-1',
    type: MaterialType.AUDIO,
    status: 'preuploading',
    fileSize: 100,
  };

  it('should succeed for non-image material', async () => {
    materialRepository.findOne.mockResolvedValue(baseMaterial);

    const result = await service.uploadMaterialSuccess('user-1', {
      materialId: 'mid-1',
      fileUrl:
        'https://test-material.cuplayer.net/user-1/uploadmaterial/20260706/a.mp3',
    });

    expect(result).toEqual(portResult.success('上传成功'));
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: 'mid-1', userid: 'user-1', status: 'preuploading' },
      expect.objectContaining({
        status: 'success',
        fileUrl:
          'https://static.kingswayvideo.com/user-1/uploadmaterial/20260706/a.mp3',
      }),
    );
    expect(mockSpaceStatManager.updateSpaceStat).toHaveBeenCalledWith(
      expect.objectContaining({
        userid: 'user-1',
        diskspace: 100,
        indate: expect.any(Date),
      }),
      0,
    );
  });

  it('uploadMaterialSuccess 应调用 SpaceStatManager 而非 Java SpaceStatService', async () => {
    materialRepository.findOne.mockResolvedValue(baseMaterial);

    await service.uploadMaterialSuccess('user-1', {
      materialId: 'mid-1',
      fileUrl: 'https://cdn.example.com/a.mp3',
    });

    expect(mockSpaceStatManager.updateSpaceStat).toHaveBeenCalledWith(
      expect.objectContaining({ userid: 'user-1', diskspace: expect.any(Number) }),
      0,
    );
  });

  it('should succeed for image material without porn check', async () => {
    materialRepository.findOne.mockResolvedValue({
      ...baseMaterial,
      type: MaterialType.IMAGE,
    });

    const result = await service.uploadMaterialSuccess('user-1', {
      materialId: 'mid-1',
      fileUrl: 'https://cdn.example.com/b.jpg',
    });

    expect(result).toEqual(portResult.success('上传成功'));
    expect(materialRepository.update).toHaveBeenCalledWith(
      { materialId: 'mid-1', userid: 'user-1', status: 'preuploading' },
      expect.objectContaining({ status: 'success' }),
    );
    expect(mockSpaceStatManager.updateSpaceStat).toHaveBeenCalled();
  });

  it('private deploy keeps RustFS public fileUrl as-is', async () => {
    const config = require('../config').default as {
      deployMode: string;
    };
    const prevMode = config.deployMode;
    config.deployMode = 'private';
    materialRepository.findOne.mockResolvedValue({
      ...baseMaterial,
      type: MaterialType.IMAGE,
    });
    const rustfsUrl =
      'http://127.0.0.1:30900/vod-material/user-1/uploadmaterial/20260714/a.png';

    try {
      const result = await service.uploadMaterialSuccess('user-1', {
        materialId: 'mid-1',
        fileUrl: rustfsUrl,
      });

      expect(result).toEqual(portResult.success('上传成功'));
      // 条件更新带 userid / status 限定（避免取消上传后把 deleted 写回 success），
      // 云端与私有化两条分支共用同一 where，与上面的云端用例保持一致。
      expect(materialRepository.update).toHaveBeenCalledWith(
        { materialId: 'mid-1', userid: 'user-1', status: 'preuploading' },
        expect.objectContaining({
          status: 'success',
          fileUrl: rustfsUrl,
        }),
      );
    } finally {
      config.deployMode = prevMode;
    }
  });

  it('should not mark success when cancel already deleted the row', async () => {
    materialRepository.findOne.mockResolvedValue(baseMaterial);
    materialRepository.update.mockResolvedValue({ affected: 0 });

    const result = await service.uploadMaterialSuccess('user-1', {
      materialId: 'mid-1',
      fileUrl: 'https://cdn.example.com/a.mp3',
    });

    expect(result).toEqual(portResult.fail('素材状态错误'));
    expect(mockSpaceStatManager.updateSpaceStat).not.toHaveBeenCalled();
  });
});

describe('MaterialService - cancelMaterialUpload', () => {
  let service: MaterialService;
  let materialRepository: any;
  let redis: any;

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      find: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    redis = {
      zrem: jest.fn().mockResolvedValue(1),
    };
    service = createTestMaterialService({ materialRepository, redis });
  });

  it('should delete preuploading and error materials', async () => {
    materialRepository.find.mockResolvedValue([
      { materialId: 'm1' },
      { materialId: 'm2' },
    ]);

    const result = await service.cancelMaterialUpload('user-1', {
      materialIdList: ['m1', 'm2'],
    });

    expect(result).toEqual(portResult.success('取消成功'));
    expect(materialRepository.find).toHaveBeenCalled();
    const findWhere = materialRepository.find.mock.calls[0][0].where;
    expect(findWhere.userid).toBe('user-1');
    expect(JSON.stringify(findWhere.status)).toContain('preuploading');
    expect(JSON.stringify(findWhere.status)).toContain('error');
    expect(materialRepository.update).toHaveBeenCalledWith(
      expect.objectContaining({
        userid: 'user-1',
      }),
      expect.objectContaining({ status: 'deleted' }),
    );
  });
});

/**
 * PQYO-23574：素材删除前的「专栏学习资料」关联预检（execution-plan §4.3.3 / D11）。
 *
 * 接口契约（计划未钉死构造参数位置，此处固定，落地请对齐）：
 * - MaterialService 构造参数**末尾**新增 `@InjectRepository(VideoColumnLearningMaterial, 'default')`
 *   （即第 11 个参数）；本文件据此构造 service。
 * - `deleteMaterial(userId, { materialIds, force? })`：
 *   - 存在关联且 `force !== true` → `portResult.fail('素材已被专栏引用，请确认是否强制删除',
 *     { referenced: [{ materialId, columnId, columnName }] })`，**不执行删除**；
 *   - `force === true` → **先清理 `video_column_learning_material` 关联行**（D16），再照现有逻辑软删；
 *   - 无关联 → 与现状完全一致（回归），但本次删除的 materialId 仍会执行关联行清理
 *     （D16：清理不 gate 在 force / 预检命中上）。注意：删除动作在 `materials` 为空时提前 return，
 *     清理只覆盖本次查到的素材 ⇒「素材已删、关联行还在」的历史悬空行**不会被再次删除清掉**，
 *     该场景不在 D16 覆盖范围内（见 review R2-1）。
 *   - 软删成功后 → 对被引用专栏**同步失效观看端缓存**（D17）：rid 维度清 `前缀:rid_`，
 *     每个 vid 维度清 `前缀:rid_<vid>`；无引用则跳过；失败只记日志不抛错。
 *
 * D17 观测方式（二选一，本文件选「假 DataSource + mock redis」并说明理由）：
 * 共享纯函数模块（`src/video-column/watch-learning-material-cache.ts`）的导出名/签名计划未钉死，
 * `jest.mock` 该模块会把测试耦合到实现命名；而「按精确 key 失效、不做前缀扫描」才是对外契约，
 * 故装配 `learningMaterialRepository.manager.connection` 的假 DataSource（枚举 vid）+ mock initRedis，
 * 直接断言 `redis.del` 收到的 key 形态与 `where` 里的 columnId。
 * 查询方法不锁死：mock 同时给 `find()`（带 videoColumn 关系）与 `createQueryBuilder().getRawMany()`
 * 两条路径的等价数据。
 */
/**
 * PQYO-23574 装配契约：`learningMaterialRepository` 是 `@Optional()` 注入（为兼容既有单测），
 * 漏装配不会报错、只会静默失去「删除预检 + D16 关联行清理 + D17 缓存失效」三件事，
 * 所以这里读 **Nest 装配元数据**（模块 imports 里的 DynamicModule providers + 构造器注入 token）
 * 做护栏——不再匹配源码文本的正则：把实体从 `'default'` 组挪到 `'polyv'` 组时正则会误通过（review R2-3）。
 */
describe('MaterialService - 专栏学习资料依赖装配 (PQYO-23574 §4.3.3)', () => {
  const readRepo = (rel: string) =>
    readFileSync(join(__dirname, '..', '..', rel), 'utf8');

  it('MaterialModule 在 default(cuplayer) 连接注册 VideoColumnLearningMaterial 的 Repository（读装配元数据，非源码正则）', () => {
    const defaultToken = getRepositoryToken(
      VideoColumnLearningMaterial,
      'default',
    );
    const polyvToken = getRepositoryToken(
      VideoColumnLearningMaterial,
      'polyv',
    );

    const imports = (Reflect.getMetadata('imports', MaterialModule) ?? []) as Array<{
      module?: unknown;
      providers?: Array<{ provide?: unknown }>;
    }>;
    const forFeatureGroups = imports.filter(
      (imp) => imp.module === TypeOrmModule && Array.isArray(imp.providers),
    );
    expect(forFeatureGroups.length).toBeGreaterThan(0);

    // 恰好有一组 forFeature 提供该默认连接 token。
    const groupsWithDefaultToken = forFeatureGroups.filter((group) =>
      (group.providers ?? []).some(
        (provider) => provider.provide === defaultToken,
      ),
    );
    expect(groupsWithDefaultToken).toHaveLength(1);

    const defaultGroupTokens = (groupsWithDefaultToken[0].providers ?? []).map(
      (provider) => provider.provide,
    );
    expect(defaultGroupTokens).toContain(defaultToken);
    // 命名数据源（如 'polyv'）的 repository token 带 `<dataSource>_` 前缀；
    // 只有 default 组不带前缀 ⇒ 证明该组就是 default(cuplayer) 库，而非被挪到 polyv。
    expect(defaultGroupTokens).not.toContain(polyvToken);
    expect(
      defaultGroupTokens.some(
        (token) =>
          typeof token === 'string' &&
          token.startsWith(getDataSourcePrefix('polyv')),
      ),
    ).toBe(false);
  });

  it('MaterialService 构造函数按 default token 声明可选注入 learningMaterialRepository', () => {
    const defaultToken = getRepositoryToken(
      VideoColumnLearningMaterial,
      'default',
    );
    const declaredDeps = (Reflect.getMetadata(
      SELF_DECLARED_DEPS_METADATA,
      MaterialService,
    ) ?? []) as Array<{ index: number; param: unknown }>;
    const dependency = declaredDeps.find((dep) => dep.param === defaultToken);
    expect(dependency).toBeDefined();

    // @Optional() 同时登记在 optional 元数据里（漏装配时本依赖为 undefined，靠模块断言兜底）。
    const optionalIndices = (Reflect.getMetadata(
      OPTIONAL_DEPS_METADATA,
      MaterialService,
    ) ?? []) as number[];
    expect(optionalIndices).toContain(dependency?.index);
  });

  it('MaterialService 声明注入 learningMaterialRepository 并在删除预检里使用', () => {
    const serviceSource = readRepo('src/material/material.service.ts');

    assert.match(
      serviceSource,
      /private readonly learningMaterialRepository\??:\s*Repository<VideoColumnLearningMaterial>/,
      'service 必须声明 learningMaterialRepository 依赖',
    );

    const deleteBody = serviceSource.slice(
      serviceSource.indexOf('async deleteMaterial('),
    );
    assert.match(
      deleteBody,
      /findLearningMaterialReferences\(/,
      '删除素材前必须查专栏引用（D11 关联提醒）',
    );
  });

  it('deleteMaterial 必须真的调用 learningMaterialRepository.delete(...) 清理关联行（D16）', () => {
    const serviceSource = readRepo('src/material/material.service.ts');

    // 从 deleteMaterial 起截取（到文件尾），确保匹配的是删除路径里的清理调用；
    // 仅声明/注入依赖（构造函数里的 learningMaterialRepository）不算。
    const deleteBody = serviceSource.slice(
      serviceSource.indexOf('async deleteMaterial('),
    );

    assert.match(
      deleteBody,
      /learningMaterialRepository[\s\S]{0,200}?\.delete\(/,
      '强制删除素材时必须调用 learningMaterialRepository.delete(...) 清理 video_column_learning_material 关联行（D16），仅声明注入不算',
    );
  });

  it('deleteMaterial 必须真的调用 watch-learning-material-cache 的纯函数失效观看端缓存（D17，仅 import 不算）', () => {
    const serviceSource = readRepo('src/material/material.service.ts');
    const deleteBody = serviceSource.slice(
      serviceSource.indexOf('async deleteMaterial('),
    );

    // 计划钉死了共享纯函数模块路径（D17 §4.3.3 第 6 条），但未钉死导出名；
    // 这里从模块源码抽导出名 + 从 service 的 import 里抽本地名，再做「真的被调用」判断。
    const cacheModuleSource = readRepo(
      'src/video-column/watch-learning-material-cache.ts',
    );
    const exportedNames = [
      ...cacheModuleSource.matchAll(
        /export\s+(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/g,
      ),
    ].map((match) => match[1]);

    const importMatch = serviceSource.match(
      /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*video-column\/watch-learning-material-cache['"]/,
    );
    const importedNames = importMatch
      ? importMatch[1]
          .split(',')
          .map((part) => part.split(/\s+as\s+/).pop()?.trim())
          .filter((name): name is string => !!name)
      : [];

    const candidates = Array.from(new Set([...exportedNames, ...importedNames]));
    expect(candidates.length).toBeGreaterThan(0);

    const calledInDelete = candidates.filter((name) =>
      new RegExp(`\\b${name}\\s*\\(`).test(deleteBody),
    );

    // 用 throw 携带候选名，便于失败时定位（Jest 的 expect 不接受第二参 message）。
    if (calledInDelete.length === 0) {
      throw new Error(
        `deleteMaterial 必须调用 watch-learning-material-cache 导出的失效函数（候选：${candidates.join(', ')}），仅 import 不算`,
      );
    }
    expect(calledInDelete.length).toBeGreaterThan(0);
  });
});

describe('MaterialService - deleteMaterial 专栏学习资料关联预检 (PQYO-23574 §4.3.3 / D11 + D16)', () => {
  let service: MaterialService;
  let materialRepository: any;
  let learningMaterialRepository: any;

  const RID = 'rid-ref-1';

  /** 被引用专栏关联视频的 vid（观看页 URL 里的 video_pool_id），用于断言失效覆盖 vid 变体 */
  let columnVideoIds: string[];
  /** vid 枚举查询 `where(...)` 的实参，用于断言按被引用专栏的 columnId 枚举 */
  let vidEnumerationWhereArgs: unknown[];

  const referencedRow = {
    materialId: 'm1',
    columnId: 5,
    columnName: '专栏A',
    rid: RID,
    videoColumn: { columnName: '专栏A', rid: RID },
  };

  /**
   * 装配 `learningMaterialRepository.manager.connection` 的假 DataSource（D17）：
   * 共享纯函数从关联表 repository 取 DataSource、再 `getRepository(ClassifyVideo)` 枚举 vid，
   * 故只需让 `createQueryBuilder(...).getRawMany()` 返回 vid 列表，并记录 `where` 实参。
   * 详见文件头 D17 观测方式说明（选「假 DataSource + mock redis」而非 mock 共享模块）。
   */
  const wireWatchCacheDataSource = (repo: any) => {
    columnVideoIds = ['v-col-1', 'v-col-2'];
    vidEnumerationWhereArgs = [];
    const classifyVideoQueryBuilder: any = {
      leftJoin: jest.fn().mockReturnThis(),
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn((...args: unknown[]) => {
        vidEnumerationWhereArgs.push(...args);
        return classifyVideoQueryBuilder;
      }),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getRawMany: jest
        .fn()
        .mockResolvedValue(
          columnVideoIds.map((videoPoolId) => ({ videoPoolId })),
        ),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const classifyVideoRepo = {
      createQueryBuilder: jest.fn(() => classifyVideoQueryBuilder),
    };
    const fakeDataSource: any = {
      getRepository: jest.fn((entity: unknown) =>
        entity === ClassifyVideo ? classifyVideoRepo : repo,
      ),
    };
    fakeDataSource.manager = {
      connection: fakeDataSource,
      getRepository: fakeDataSource.getRepository,
    };
    repo.manager = fakeDataSource.manager;
  };

  /** 观看端缓存 key：`前缀:rid_vid`；vid 缺省归一为空串 → `前缀:rid_` */
  const watchCacheKey = (vid = '') =>
    `${COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE}:${RID}_${vid}`;

  /** 汇总 redis.del 全部实参（兼容一次删多 key 与多次删单 key 两种写法） */
  const deletedWatchCacheKeys = (redis: any): Set<string> =>
    new Set(redis.del.mock.calls.flat().map((key: unknown) => String(key)));

  const activePdf = () => ({
    materialId: 'm1',
    userid: 'user-1',
    type: MaterialType.PDF,
    status: 'success',
    title: '第一章课件',
    originalFilename: 'ch1.pdf',
    fileSize: 100,
    fileUrl: 'https://cdn.example.com/ch1.pdf',
  });

  const makeQueryBuilder = (rows: unknown[]) => ({
    leftJoin: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(rows),
    getRawMany: jest.fn().mockResolvedValue(rows),
  });

  const wireReferenced = (rows: unknown[]) => {
    learningMaterialRepository.find.mockResolvedValue(rows);
    learningMaterialRepository.createQueryBuilder.mockReturnValue(makeQueryBuilder(rows));
  };

  /**
   * 从 `learningMaterialRepository.delete(...)` 的调用参数里抽出被清理的 materialId。
   * 兼容批量 `delete({ materialId: In([...]) })` 与逐条 `delete({ materialId })` 两种写法。
   */
  const collectDeletedMaterialIds = (repo: any): string[] => {
    const extract = (criteria: any): string[] => {
      if (criteria == null) {
        return [];
      }
      if (typeof criteria === 'string') {
        return [criteria];
      }
      if (Array.isArray(criteria)) {
        return criteria.flatMap(extract);
      }
      const raw =
        criteria.materialId ?? criteria.material_id ?? criteria.materialIds;
      if (raw === undefined) {
        return [];
      }
      if (Array.isArray(raw)) {
        return raw;
      }
      // TypeORM FindOperator（In(...)）内部值
      const operatorValue = raw?._value ?? raw?.value;
      if (Array.isArray(operatorValue)) {
        return operatorValue;
      }
      if (typeof operatorValue === 'string') {
        return [operatorValue];
      }
      return typeof raw === 'string' ? [raw] : [];
    };
    return repo.delete.mock.calls.flatMap((call: any[]) => extract(call[0]));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      find: jest.fn(),
      save: jest.fn().mockImplementation(async (rows: any) => rows),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    learningMaterialRepository = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(() => makeQueryBuilder([])),
    };
    wireWatchCacheDataSource(learningMaterialRepository);

    service = new MaterialService(
      materialRepository as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      {} as any,
      mockCacheManagerService as any,
      learningMaterialRepository as any,
    );
  });

  it('被引用且 force≠true → 删除被拦截，返回 data.referenced（含专栏名），素材 status 未变', async () => {
    const material = activePdf();
    materialRepository.find.mockResolvedValue([material]);
    wireReferenced([referencedRow]);

    const result = await service.deleteMaterial('user-1', {
      materialIds: ['m1'],
    } as any);

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/专栏/);
    expect(result.message).toMatch(/强制删除/);
    const referenced = (result.data as any)?.referenced;
    expect(Array.isArray(referenced)).toBe(true);
    expect(referenced[0]).toMatchObject({
      materialId: 'm1',
      columnId: 5,
      columnName: '专栏A',
    });
    expect(material.status).toBe('success');
    expect(materialRepository.save).not.toHaveBeenCalled();
    // D16b：未强制时不清理关联行，专栏侧列表不变。
    expect(learningMaterialRepository.delete).not.toHaveBeenCalled();
  });

  it('被引用且 force=true → 先清理关联行（覆盖这些 materialId）再软删素材（D16）', async () => {
    const material = activePdf();
    materialRepository.find.mockResolvedValue([material]);
    wireReferenced([referencedRow]);

    const result = await service.deleteMaterial('user-1', {
      materialIds: ['m1'],
      force: true,
    } as any);

    expect(result.success).toBe(true);
    expect(material.status).toBe('deleted');
    expect(materialRepository.save).toHaveBeenCalled();
    expect(learningMaterialRepository.delete).toHaveBeenCalled();
    expect(collectDeletedMaterialIds(learningMaterialRepository)).toEqual(
      expect.arrayContaining(['m1']),
    );
  });

  it('force=true 批量删除被引用素材 → 关联行清理覆盖全部 materialId（D16）', async () => {
    const m1 = activePdf();
    const m2 = { ...activePdf(), materialId: 'm2', title: '第二章课件' };
    materialRepository.find.mockResolvedValue([m1, m2]);
    wireReferenced([
      referencedRow,
      {
        ...referencedRow,
        materialId: 'm2',
        columnId: 6,
        columnName: '专栏B',
        videoColumn: { columnName: '专栏B' },
      },
    ]);

    const result = await service.deleteMaterial('user-1', {
      materialIds: ['m1', 'm2'],
      force: true,
    } as any);

    expect(result.success).toBe(true);
    expect(m1.status).toBe('deleted');
    expect(m2.status).toBe('deleted');
    expect(learningMaterialRepository.delete).toHaveBeenCalled();
    expect(collectDeletedMaterialIds(learningMaterialRepository)).toEqual(
      expect.arrayContaining(['m1', 'm2']),
    );
  });

  it('活跃素材且无引用 → 软删成功（回归）；本次删除的 materialId 仍执行关联行清理（D16）', async () => {
    const material = activePdf();
    materialRepository.find.mockResolvedValue([material]);
    wireReferenced([]);

    const result = await service.deleteMaterial('user-1', {
      materialIds: ['m1'],
    } as any);

    expect(result.success).toBe(true);
    expect(material.status).toBe('deleted');
    expect(materialRepository.save).toHaveBeenCalled();
    // 清理不 gate 在 force / 预检命中上：本次删除的 materialId 一律执行关联行 delete。
    // 不覆盖「素材已删但关联行还在」的历史悬空行（`materials` 为空时提前 return，见 R2-1）。
    expect(learningMaterialRepository.delete).toHaveBeenCalled();
    expect(collectDeletedMaterialIds(learningMaterialRepository)).toEqual(
      expect.arrayContaining(['m1']),
    );
  });

  it('被引用且 force=true → 软删成功后按 rid 失效观看端缓存（专栏页 + 每个 vid；D17）', async () => {
    const material = activePdf();
    materialRepository.find.mockResolvedValue([material]);
    wireReferenced([referencedRow]);

    const result = await service.deleteMaterial('user-1', {
      materialIds: ['m1'],
      force: true,
    } as any);

    expect(result.success).toBe(true);
    expect(material.status).toBe('deleted');

    const redis = await initRedis();
    // key 形态锁定：`前缀:rid_`（专栏页）+ `前缀:rid_<vid>`（每个专栏视频页），不多不少。
    expect(deletedWatchCacheKeys(redis)).toEqual(
      new Set([
        watchCacheKey(),
        ...columnVideoIds.map((vid) => watchCacheKey(vid)),
      ]),
    );
    // rid 由被引用专栏决定；columnId 用于枚举该专栏的 vid（不是全表扫描）。
    expect(JSON.stringify(vidEnumerationWhereArgs)).toContain(
      String(referencedRow.columnId),
    );
  });

  it('无引用 → 不触发观看端缓存失效（D17 第 3 条）', async () => {
    const material = activePdf();
    materialRepository.find.mockResolvedValue([material]);
    wireReferenced([]);

    const result = await service.deleteMaterial('user-1', {
      materialIds: ['m1'],
      force: true,
    } as any);

    expect(result.success).toBe(true);
    expect(material.status).toBe('deleted');

    const redis = await initRedis();
    expect(redis.del).not.toHaveBeenCalled();
  });
});


/**
 * PQYO-23574 D18 第 3 / 4 条 —— 替换素材、改素材名后的观看端学习资料缓存失效。
 *
 * 契约：execution-plan §4.3.4 写路径清单第 3/4 条 + §10 D18-1 / D18-2 + CONTEXT.md D18。
 * 观测方式：部分 mock 共享模块，只断言 `clearWatchLearningMaterialCacheForMaterial`
 * 是否被调用、参数是不是**本次变更的素材**（模块内部「素材→专栏两路解析 + 精确 key」
 * 由 `src/video-column/watch-learning-material-cache.spec.ts` 用真模块单独覆盖）。
 * 负向守卫：失败路径与「title 未真变」一律不得触发清缓存。
 */
describe('MaterialService - D18 替换 / 改名 失效观看端学习资料缓存', () => {
  let service: MaterialService;
  let materialRepository: any;
  let aliOssService: any;
  let learningMaterialRepository: any;

  const MID = 'mid-d18-1';
  const USER = 'user-1';
  const FILE_URL = `https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com/${USER}/uploadmaterial/20260101/${MID}.pdf`;
  const TEMP_KEY = `${USER}/uploadmaterial/20260101/replace-tmp/${MID}-abc123.pdf`;

  const cacheModule = jest.requireMock(
    '../video-column/watch-learning-material-cache',
  ) as {
    clearWatchLearningMaterialCacheForMaterial: jest.Mock;
  };
  const clearForMaterial =
    cacheModule.clearWatchLearningMaterialCacheForMaterial;

  const fakeDataSource = { marker: 'd18-data-source' } as any;

  const baseMaterial = (over: Record<string, unknown> = {}) => ({
    materialId: MID,
    userid: USER,
    type: MaterialType.PDF,
    status: 'success',
    title: '旧名称',
    originalFilename: 'old.pdf',
    fileSize: 100,
    fileUrl: FILE_URL,
    mimeType: 'application/pdf',
    videoPoolId: null,
    group_id: 1,
    ptime: new Date('2026-01-01T00:00:00Z'),
    lmodify: new Date('2026-01-01T00:00:00Z'),
    ...over,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    materialRepository = {
      findOne: jest.fn(),
      // 唯一化查询（generateUniqueTitle）默认无同名
      find: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      save: jest.fn().mockImplementation(async (material: unknown) => material),
    };
    aliOssService = {
      headObjectSize: jest.fn().mockResolvedValue(1000),
      replaceObject: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    learningMaterialRepository = {
      manager: { connection: fakeDataSource },
    };

    service = new MaterialService(
      materialRepository as any,
      {} as any, // materialGroupRepository
      {} as any, // ccUserRepository
      {} as any, // redis
      {} as any, // userResourceAvailableService
      mockSpaceStatService as any,
      mockMaterialCdnService as any,
      mockCensorService as any,
      aliOssService as any,
      mockCacheManagerService as any,
      learningMaterialRepository as any,
    );
  });

  describe('replaceMaterialSuccess（D18-1）', () => {
    it('替换成功后按该素材清缓存（fileUrl/fileSize/title 都变）', async () => {
      materialRepository.findOne.mockResolvedValue(baseMaterial());

      const result = await service.replaceMaterialSuccess(MID, USER, {
        tempKey: TEMP_KEY,
        fileName: 'new-name.pdf',
        fileSize: 1000,
      } as any);

      expect(result.success).toBe(true);
      expect(materialRepository.update).toHaveBeenCalled();
      expect(clearForMaterial).toHaveBeenCalledTimes(1);
      expect(clearForMaterial.mock.calls[0][0]).toBe(MID);
    });

    it('替换失败（素材未上传成功）→ 不清缓存（成功后调，失败不调）', async () => {
      materialRepository.findOne.mockResolvedValue(
        baseMaterial({ status: 'preuploading' }),
      );

      const result = await service.replaceMaterialSuccess(MID, USER, {
        tempKey: TEMP_KEY,
        fileName: 'new-name.pdf',
        fileSize: 1000,
      } as any);

      expect(result.success).toBe(false);
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(clearForMaterial).not.toHaveBeenCalled();
    });

    it('替换失败（临时文件校验不通过）→ 不清缓存', async () => {
      materialRepository.findOne.mockResolvedValue(baseMaterial());

      const result = await service.replaceMaterialSuccess(MID, USER, {
        tempKey: `${USER}/uploadmaterial/20260101/not-a-temp-key.pdf`,
        fileName: 'new-name.pdf',
        fileSize: 1000,
      } as any);

      expect(result.success).toBe(false);
      expect(materialRepository.update).not.toHaveBeenCalled();
      expect(clearForMaterial).not.toHaveBeenCalled();
    });
  });

  describe('updateMaterial（D18-2）', () => {
    it('title 真变 → 按该素材清缓存', async () => {
      materialRepository.findOne.mockResolvedValue(
        baseMaterial({ title: '旧名称' }),
      );

      const result = await service.updateMaterial(MID, USER, {
        title: '新名称',
      } as any);

      expect(result.success).toBe(true);
      expect(clearForMaterial).toHaveBeenCalledTimes(1);
      expect(clearForMaterial.mock.calls[0][0]).toBe(MID);
    });

    it('只改描述（title 未变）→ 不清缓存（负向守卫）', async () => {
      materialRepository.findOne.mockResolvedValue(
        baseMaterial({ title: '旧名称' }),
      );

      const result = await service.updateMaterial(MID, USER, {
        describ: '只改了描述',
      } as any);

      expect(result.success).toBe(true);
      expect(clearForMaterial).not.toHaveBeenCalled();
    });

    it('传入与当前相同的 title（未真变）→ 不清缓存（负向守卫）', async () => {
      materialRepository.findOne.mockResolvedValue(
        baseMaterial({ title: '旧名称' }),
      );

      const result = await service.updateMaterial(MID, USER, {
        title: '旧名称',
      } as any);

      expect(result.success).toBe(true);
      expect(clearForMaterial).not.toHaveBeenCalled();
    });

    it('素材不存在 / 已删除 → 不清缓存', async () => {
      materialRepository.findOne.mockResolvedValue(null);

      const result = await service.updateMaterial(MID, USER, {
        title: '新名称',
      } as any);

      expect(result.success).toBe(false);
      expect(clearForMaterial).not.toHaveBeenCalled();
    });
  });
});
