/**
 * PQYO-23196：ViewerService 姓名读写行为（D2/D5/D6/D7/D8/D9/D12/D18）。
 * Nest TestingModule + mocks；import 本模块即要求 controller/service 可编译。
 */
jest.mock('../common/decorators/redisCache', () => {
  const actual = jest.requireActual('../common/decorators/redisCache');
  return {
    ...actual,
    deleteRedisCache: jest.fn().mockResolvedValue(1),
  };
});

import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ViewerService } from './viewer.service';
import { VTagService } from './vtag.service';
import { WhitelistService } from '../video-column/whitelist.service';
import { CensorService } from '../censor/censor.service';
import { ViewerToUser } from './entity/viewer-to-user.entity';
import { Viewer } from './entity/viewer.entity';
import { deleteRedisCache } from '../common/decorators/redisCache';
import { ANTI_RECORD_IDENTITY_CACHE } from '../common/redisStaticVal';

describe('ViewerService realName behavioral (PQYO-23196)', () => {
  let service: ViewerService;
  let mockManager: jest.Mocked<EntityManager>;
  let mockCensor: { checkDefaultBadword: jest.Mock };
  let mockQueryBuilder: any;

  beforeEach(async () => {
    mockQueryBuilder = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getCount: jest.fn().mockResolvedValue(0),
      getOne: jest.fn().mockResolvedValue(null),
      clone: jest.fn().mockReturnThis(),
      stream: jest.fn(),
    };

    mockManager = {
      findOne: jest.fn(),
      create: jest.fn((_e, row) => row),
      save: jest.fn(async (_e, row) => row),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      find: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    } as any;

    const mockDataSource = {
      transaction: jest.fn(async (cb) => cb(mockManager)),
      manager: mockManager,
    } as unknown as DataSource;

    mockCensor = {
      checkDefaultBadword: jest.fn().mockResolvedValue({ ok: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewerService,
        { provide: getDataSourceToken('default'), useValue: mockDataSource },
        { provide: JwtService, useValue: { sign: jest.fn() } },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: { set: jest.fn(), get: jest.fn() },
        },
        {
          provide: VTagService,
          useValue: { getViewerTags: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: WhitelistService,
          useValue: { updateViewerPhone: jest.fn() },
        },
        { provide: CensorService, useValue: mockCensor },
      ],
    }).compile();

    service = module.get(ViewerService);
    jest.clearAllMocks();
  });

  describe('updateViewerRealName', () => {
    it('D9：严禁词失败带 badwords', async () => {
      mockCensor.checkDefaultBadword.mockResolvedValue({
        ok: false,
        message: '内容命中系统严禁词：违禁',
        badwords: ['违禁'],
      });
      const result = await service.updateViewerRealName(
        { viewerId: 'v1', realName: '违禁名' },
        'u1',
      );
      expect(result.status).toBe('fail');
      expect(result.message).toContain('违禁');
      expect((result.data as any)?.badwords).toEqual(['违禁']);
    });

    it('D8：同账号重名自动加数字（张三 → 张三1）', async () => {
      mockManager.findOne.mockResolvedValueOnce({
        id: 'rel-1',
        viewerId: 'v1',
        userId: 'u1',
        realName: '',
      } as ViewerToUser);
      // base 行（realName=张三 的 v2）nameIndex=1 → 探 张三1 空
      mockQueryBuilder.getOne
        .mockResolvedValueOnce({ id: 'base-1', nameIndex: 1 })
        .mockResolvedValueOnce(null);

      const result = await service.updateViewerRealName(
        { viewerId: 'v1', realName: '张三' },
        'u1',
      );
      expect(result.status).toBe('success');
      expect(result.data?.realName).toBe('张三2');
      // 回写 base 行计数器
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { id: 'base-1' },
        { nameIndex: 2 },
      );
      expect(mockManager.save).toHaveBeenCalledWith(
        ViewerToUser,
        expect.objectContaining({ id: 'rel-1', realName: '张三2' }),
      );
    });

    it('D18：成功写入当前账号 ViewerToUser.realName', async () => {
      const row = {
        id: 'rel-1',
        viewerId: 'v1',
        userId: 'u1',
        realName: '旧',
      } as ViewerToUser;
      mockManager.findOne.mockResolvedValue(row);
      mockQueryBuilder.getOne.mockResolvedValue(null);

      const result = await service.updateViewerRealName(
        { viewerId: 'v1', realName: '新名' }, // DTO Transform 后已 trim
        'u1',
      );
      expect(result.status).toBe('success');
      expect(row.realName).toBe('新名');
      expect(mockManager.save).toHaveBeenCalledWith(ViewerToUser, row);
    });

    it('更新 realName 为空串 → 清空姓名', async () => {
      const row = {
        id: 'rel-1',
        viewerId: 'v1',
        userId: 'u1',
        realName: '旧名',
      } as ViewerToUser;
      mockManager.findOne.mockResolvedValue(row);
      mockQueryBuilder.getOne.mockResolvedValue(null);

      const result = await service.updateViewerRealName(
        { viewerId: 'v1', realName: '' },
        'u1',
      );
      expect(result.status).toBe('success');
      expect(row.realName).toBe('');
    });

    it('更新 real_name 成功后按 viewerId+ownerUserId 精确删缓存', async () => {
      const row = {
        id: 'rel-1',
        viewerId: 'v1',
        userId: 'u1',
        realName: '旧',
      } as ViewerToUser;
      mockManager.findOne.mockResolvedValue(row);
      mockQueryBuilder.getOne.mockResolvedValue(null);

      await service.updateViewerRealName(
        { viewerId: 'v1', realName: '新名' },
        'u1',
      );

      expect(deleteRedisCache).toHaveBeenCalledWith(
        ANTI_RECORD_IDENTITY_CACHE,
        ['v1', 'u1'],
      );
    });
  });

  describe('createViewer 重名自动加数字（D8）', () => {
    it('新增观众姓名与已有重名 → 落库 张三2 并回写计数器', async () => {
      // 新手机号、无关联
      mockManager.findOne.mockResolvedValue(null);
      mockManager.save.mockImplementation(async (_e: any, row: any) => ({
        ...row,
        id: row.id || 'viewer-new',
      }));
      // base 行 nameIndex=1 → 探 张三2 空
      mockQueryBuilder.getOne
        .mockResolvedValueOnce({ id: 'base-1', nameIndex: 1 })
        .mockResolvedValueOnce(null);

      const result = await service.createViewer(
        { phone: '13800138099', realName: '张三' } as any,
        'u1',
      );

      expect(result.status).toBe('success');
      expect(mockManager.save).toHaveBeenCalledWith(
        ViewerToUser,
        expect.objectContaining({ realName: '张三2' }),
      );
      expect(mockManager.update).toHaveBeenCalledWith(
        ViewerToUser,
        { id: 'base-1' },
        { nameIndex: 2 },
      );
    });
  });

  describe('getViewerList D6', () => {
    it('关键词搜索 andWhere 含 viewerToUser.real_name LIKE', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);
      mockQueryBuilder.getCount.mockResolvedValue(0);
      await service.getViewerList(
        { page: 1, pageSize: 20, nickname: '张' },
        'u1',
      );
      const calls = mockQueryBuilder.andWhere.mock.calls.map((c: any[]) =>
        String(c[0]),
      );
      expect(calls.some((s: string) => /real_name/.test(s))).toBe(true);
      expect(calls.some((s: string) => /LIKE/i.test(s))).toBe(true);
    });
  });

  describe('D2 updateViewerInfo', () => {
    it('微信更新只 save Viewer，不写 ViewerToUser.realName', async () => {
      const viewer = {
        id: 'v1',
        nickname: '旧昵',
        avatar: '',
        email: '',
        phone: '13800138000',
      } as Viewer;
      const saved = await (service as any).updateViewerInfo(
        mockManager,
        viewer,
        { nickname: '新昵', avatar: '', email: '', phone: '' },
      );
      expect(saved.nickname).toBe('新昵');
      expect(mockManager.save).toHaveBeenCalledWith(Viewer, expect.any(Object));
      const saveTargets = mockManager.save.mock.calls.map((c) => c[0]);
      expect(saveTargets).not.toContain(ViewerToUser);
    });
  });
});
