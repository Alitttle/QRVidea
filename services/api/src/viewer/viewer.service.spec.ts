jest.mock('../common/decorators/redisCache', () => {
  const actual = jest.requireActual('../common/decorators/redisCache');
  return {
    ...actual,
    deleteRedisCache: jest.fn().mockResolvedValue(1),
  };
});

import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ViewerService } from './viewer.service';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import Redis from 'ioredis';
import { GetViewerListDto } from './dto/get-viewer-list.dto';
import { Viewer } from './entity/viewer.entity';
import { ViewerToTag } from './entity/viewer-to-tag.entity';
import { ViewerToUser } from './entity/viewer-to-user.entity';
import { VTagService } from './vtag.service';
import { VTag } from './entity/vtag.entity';
import { WhitelistService } from '../video-column/whitelist.service';
import { CensorService } from '../censor/censor.service';
import { OAuthProvider, ViewerOAuth } from './entity/viewer-oauth.entity';
import { DeleteResult } from 'typeorm';
import { ViewerLoginSource } from './viewer-login-source';

describe('ViewerService', () => {
  let service: ViewerService;
  let mockDataSource: jest.Mocked<DataSource>;
  let mockJwtService: jest.Mocked<JwtService>;
  let mockRedis: jest.Mocked<Redis>;
  let mockVTagService: jest.Mocked<VTagService>;
  let mockWhitelistService: jest.Mocked<WhitelistService>;
  let mockQueryBuilder: any;
  let mockCloneQueryBuilder: any;

  beforeEach(async () => {
    // Clone builder for distinct count (getAllViewerListForSuperAdmin)
    mockCloneQueryBuilder = {
      select: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ cnt: '1' }),
    };
    // Create mock QueryBuilder
    mockQueryBuilder = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      innerJoinAndMapOne: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
      getCount: jest.fn(),
      getOne: jest.fn(),
      clone: jest.fn().mockReturnValue(mockCloneQueryBuilder),
      innerJoin: jest.fn().mockReturnThis(),
      getRawOne: jest.fn(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };

    // Create mock DataSource
    const mockManager = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      find: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    } as unknown as jest.Mocked<EntityManager>;

    mockDataSource = {
      transaction: jest.fn().mockImplementation(async (callback) => {
        return callback(mockManager);
      }),
      manager: mockManager,
    } as unknown as jest.Mocked<DataSource>;

    // Create mock JwtService
    mockJwtService = {
      sign: jest.fn().mockReturnValue('mock-token'),
    } as unknown as jest.Mocked<JwtService>;

    // Create mock Redis
    mockRedis = {
      set: jest.fn().mockResolvedValue('OK'),
    } as unknown as jest.Mocked<Redis>;

    // Create mock VTagService
    mockVTagService = {
      getViewerTags: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<VTagService>;

    // Create mock WhitelistService
    mockWhitelistService = {
      updateViewerPhone: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<WhitelistService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewerService,
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSource,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        {
          provide: VTagService,
          useValue: mockVTagService,
        },
        {
          provide: WhitelistService,
          useValue: mockWhitelistService,
        },
        {
          provide: CensorService,
          useValue: { checkDefaultBadword: jest.fn().mockResolvedValue({ ok: true }) },
        },
      ],
    }).compile();

    service = module.get<ViewerService>(ViewerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getViewerList', () => {
    const mockViewers: Viewer[] = [
      {
        id: '1',
        nickname: '张三',
        avatar: 'avatar1.jpg',
        email: 'zhangsan@example.com',
        phone: '13800138001',
        password: '',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      } as Viewer,
      {
        id: '2',
        nickname: '李四',
        avatar: 'avatar2.jpg',
        email: 'lisi@example.com',
        phone: '13800138002',
        password: '',
        created_at: new Date('2024-01-02'),
        updated_at: new Date('2024-01-02'),
      } as Viewer,
    ];

    it('should return paginated viewer list without nickname filter', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      const userId = 'test-user-id';

      // Mock getCount to return total items
      mockQueryBuilder.getCount.mockResolvedValue(2);

      // Mock getMany to return ViewerToUser objects with viewer property
      const mockViewerToUsers = mockViewers.map(viewer => ({
        viewer: {
          ...viewer,
          viewerToTags: [],
        },
      }));
      mockQueryBuilder.getMany.mockResolvedValue(mockViewerToUsers);

      // Act
      const result = await service.getViewerList(query, userId);

      // Assert
      expect(mockDataSource.manager.createQueryBuilder).toHaveBeenCalledWith(ViewerToUser, 'viewerToUser');
      expect(mockQueryBuilder.innerJoinAndMapOne).toHaveBeenCalledWith(
        'viewerToUser.viewer',
        Viewer,
        'viewer',
        expect.stringContaining('CONVERT(viewer.id USING utf8mb4)'),
      );
      expect(mockQueryBuilder.where).toHaveBeenCalledWith('viewerToUser.userId = :userId', { userId });
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith('viewerToUser.createdAt', 'DESC');
      expect(mockQueryBuilder.skip).toHaveBeenCalledWith(0);
      expect(mockQueryBuilder.take).toHaveBeenCalledWith(20);

      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(20);
      expect(result.totalItems).toBe(2);
      expect(result.totalPages).toBe(1);
      expect(result.hasNext).toBe(false);
      expect(result.hasPrevious).toBe(false);
      expect(result.contents).toHaveLength(2);
      expect(result.contents[0].nickname).toBe('张三');
      expect(result.contents[1].nickname).toBe('李四');
    });

    it('should handle pagination correctly', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 2, pageSize: 10 };
      const userId = 'test-user-id';

      mockQueryBuilder.getCount.mockResolvedValue(25);
      mockQueryBuilder.getMany.mockResolvedValue([]);

      // Act
      const result = await service.getViewerList(query, userId);

      // Assert
      expect(mockDataSource.manager.createQueryBuilder).toHaveBeenCalledWith(ViewerToUser, 'viewerToUser');
      expect(mockQueryBuilder.skip).toHaveBeenCalledWith(10);
      expect(mockQueryBuilder.take).toHaveBeenCalledWith(10);
      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(10);
      expect(result.totalItems).toBe(25);
      expect(result.totalPages).toBe(3);
      expect(result.hasNext).toBe(true);
      expect(result.hasPrevious).toBe(true);
    });

    it('should filter by nickname or phone number', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 1, pageSize: 20, nickname: '138' };
      const userId = 'test-user-id';

      const filteredViewer = {
        ...mockViewers[0],
        viewerToTags: [],
      };
      mockQueryBuilder.getCount.mockResolvedValue(1);
      mockQueryBuilder.getMany.mockResolvedValue([{ viewer: filteredViewer }]);

      // Act
      const result = await service.getViewerList(query, userId);

      // Assert
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        '(viewer.nickname LIKE :nickname OR viewer.phone LIKE :nickname OR viewerToUser.real_name LIKE :nickname)',
        { nickname: '%138%' },
      );
      expect(result.totalItems).toBe(1);
      expect(result.contents).toHaveLength(1);
    });

    it('should not throw when JOIN rows are missing mapped viewer', async () => {
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      const userId = 'test-user-id';

      mockQueryBuilder.getCount.mockResolvedValue(1);
      mockQueryBuilder.getMany.mockResolvedValue([
        { id: 'vtu-1', createdAt: new Date(), isBlocked: false },
      ]);

      const result = await service.getViewerList(query, userId);

      expect(result.totalItems).toBe(1);
      expect(result.contents).toHaveLength(0);
    });

  });

  describe('createViewer', () => {
    it('creates a new viewer with empty nickname when phone does not exist', async () => {
      const dto = { phone: '13800138000' };
      const createdViewer = {
        id: 'viewer-1',
        nickname: '',
        avatar: '',
        email: '',
        phone: '13800138000',
        password: '',
      } as Viewer;
      const createdAssociation = {
        viewerId: 'viewer-1',
        userId: 'test-user-id',
      } as ViewerToUser;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockDataSource.manager.create
        .mockReturnValueOnce(createdViewer)
        .mockReturnValueOnce(createdAssociation);
      mockDataSource.manager.save
        .mockResolvedValueOnce(createdViewer)
        .mockResolvedValueOnce(createdAssociation);

      const result = await service.createViewer(dto, 'test-user-id');

      expect(mockDataSource.manager.create).toHaveBeenNthCalledWith(1, Viewer, {
        nickname: '',
        avatar: '',
        email: '',
        phone: '13800138000',
        password: '',
        loginSource: ViewerLoginSource.ADMIN,
      });
      expect(result.success).toBe(true);
      expect(result.message).toBe('添加用户成功');
    });

    it('reuses an existing viewer and adds association when phone exists but is not associated', async () => {
      const dto = { phone: '13800138000' };
      const existingViewer = {
        id: 'viewer-1',
        nickname: '已有昵称',
        phone: '13800138000',
      } as Viewer;
      const createdAssociation = {
        viewerId: 'viewer-1',
        userId: 'test-user-id',
      } as ViewerToUser;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.findOne
        .mockResolvedValueOnce(existingViewer)
        .mockResolvedValueOnce(null);
      mockDataSource.manager.create.mockReturnValueOnce(createdAssociation);
      mockDataSource.manager.save.mockResolvedValueOnce(createdAssociation);

      const result = await service.createViewer(dto, 'test-user-id');

      expect(mockDataSource.manager.create).toHaveBeenCalledTimes(1);
      expect(mockDataSource.manager.create).toHaveBeenCalledWith(ViewerToUser, {
        viewerId: 'viewer-1',
        userId: 'test-user-id',
        realName: '',
      });
      expect(mockDataSource.manager.save).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
    });

    it('fails when the current user already has the viewer association', async () => {
      const existingViewer = {
        id: 'viewer-1',
        nickname: '已有昵称',
        phone: '13800138000',
      } as Viewer;
      const existingAssociation = {
        id: 'relation-1',
        viewerId: 'viewer-1',
        userId: 'test-user-id',
      } as ViewerToUser;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.findOne
        .mockResolvedValueOnce(existingViewer)
        .mockResolvedValueOnce(existingAssociation);

      const result = await service.createViewer(
        { phone: '13800138000' },
        'test-user-id',
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe('该用户已存在');
      expect(mockDataSource.manager.save).not.toHaveBeenCalled();
    });
  });

  describe('removeViewer', () => {
    it('deletes the viewer association and related tags in one transaction', async () => {
      mockDataSource.manager.delete
        .mockResolvedValueOnce({ affected: 1 } as DeleteResult)
        .mockResolvedValueOnce({ affected: 2 } as DeleteResult);

      const result = await service.removeViewer('viewer-1', 'test-user-id');

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(mockDataSource.manager.delete).toHaveBeenNthCalledWith(
        1,
        ViewerToUser,
        {
          viewerId: 'viewer-1',
          userId: 'test-user-id',
        },
      );
      expect(mockDataSource.manager.delete).toHaveBeenNthCalledWith(
        2,
        ViewerToTag,
        {
          viewerId: 'viewer-1',
          operatorId: 'test-user-id',
        },
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('移除用户成功');
    });

    it('returns fail and does not delete tags when the association does not exist', async () => {
      mockDataSource.manager.delete.mockResolvedValue({ affected: 0 } as DeleteResult);

      const result = await service.removeViewer('viewer-1', 'test-user-id');

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(mockDataSource.manager.delete).toHaveBeenCalledWith(ViewerToUser, {
        viewerId: 'viewer-1',
        userId: 'test-user-id',
      });
      expect(result.success).toBe(false);
      expect(result.message).toBe('该用户不存在');
      expect(mockDataSource.manager.delete).toHaveBeenCalledTimes(1);
    });
  });

  describe('getViewerById', () => {
    const mockViewer = {
      id: 'test-viewer-id',
      nickname: '张三',
      avatar: 'avatar1.jpg',
      email: 'zhangsan@example.com',
      phone: '13800138001',
      password: 'hashed-password',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-01'),
    } as Viewer;

    const mockTags = [
      { id: 'tag1', name: '标签1' } as VTag,
      { id: 'tag2', name: '标签2' } as VTag,
    ];

    it('should return viewer info with tags when viewer exists and is associated', async () => {
      // Arrange
      const viewerId = 'test-viewer-id';
      const userId = 'test-user-id';

      // Mock isViewerAssociatedWithUser to return true
      mockDataSource.manager.findOne.mockImplementation((entity, options) => {
        if (entity === ViewerToUser) {
          return Promise.resolve({} as ViewerToUser);
        }
        if (entity === Viewer) {
          return Promise.resolve(mockViewer);
        }
        return Promise.resolve(null);
      });

      // Mock getViewerTags to return tags
      mockVTagService.getViewerTags.mockResolvedValue(mockTags);

      // Act
      const result = await service.getViewerById(viewerId, userId);

      // Assert
      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(ViewerToUser, {
        where: { viewerId, userId },
      });
      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(Viewer, {
        where: { id: viewerId },
        relations: ['viewerToTags', 'viewerToTags.tag', 'oauthAccounts'],
      });
      expect(mockVTagService.getViewerTags).toHaveBeenCalledWith(viewerId, userId);
      expect(result.id).toBe(viewerId);
      expect(result.nickname).toBe('张三');
      expect(result.tags).toEqual(['标签1', '标签2']);
    });

    it('should throw NotFoundException when viewer is not associated with user', async () => {
      // Arrange
      const viewerId = 'test-viewer-id';
      const userId = 'test-user-id';

      // Mock isViewerAssociatedWithUser to return false
      mockDataSource.manager.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getViewerById(viewerId, userId)).rejects.toThrow('观众不存在或无权访问');
      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(ViewerToUser, {
        where: { viewerId, userId },
      });
    });

    it('should throw NotFoundException when viewer does not exist', async () => {
      // Arrange
      const viewerId = 'non-existent-viewer-id';
      const userId = 'test-user-id';

      // Mock isViewerAssociatedWithUser to return true
      mockDataSource.manager.findOne.mockImplementation((entity, options) => {
        if (entity === ViewerToUser) {
          return Promise.resolve({} as ViewerToUser);
        }
        if (entity === Viewer) {
          return Promise.resolve(null);
        }
        return Promise.resolve(null);
      });

      // Act & Assert
      await expect(service.getViewerById(viewerId, userId)).rejects.toThrow('观众不存在');
      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(ViewerToUser, {
        where: { viewerId, userId },
      });
      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(Viewer, {
        where: { id: viewerId },
        relations: ['viewerToTags', 'viewerToTags.tag', 'oauthAccounts'],
      });
    });
  });

  describe('getAllViewerListForSuperAdmin', () => {
    const mockViewers: Viewer[] = [
      {
        id: '1',
        nickname: '张三',
        avatar: 'avatar1.jpg',
        email: 'zhangsan@example.com',
        phone: '13800138001',
        password: '',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
        oauthAccounts: [],
      } as Viewer,
    ];

    it('should return paginated viewer list without filter', async () => {
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      mockCloneQueryBuilder.getRawOne.mockResolvedValue({ cnt: '1' });
      mockQueryBuilder.getMany.mockResolvedValue(mockViewers);

      const result = await service.getAllViewerListForSuperAdmin(query);

      expect(mockDataSource.manager.createQueryBuilder).toHaveBeenCalledWith(
        Viewer,
        'viewer',
      );
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'viewer.oauthAccounts',
        'viewerOAuth',
      );
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        'viewer.created_at',
        'DESC',
      );
      expect(mockQueryBuilder.skip).toHaveBeenCalledWith(0);
      expect(mockQueryBuilder.take).toHaveBeenCalledWith(20);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(20);
      expect(result.totalItems).toBe(1);
      expect(result.contents).toHaveLength(1);
      expect(result.contents[0].nickname).toBe('张三');
      expect(result.contents[0].phone).toBe('13800138001');
    });

    it('should return empty list when no viewers', async () => {
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      mockCloneQueryBuilder.getRawOne.mockResolvedValue({ cnt: '0' });

      const result = await service.getAllViewerListForSuperAdmin(query);

      expect(result.totalItems).toBe(0);
      expect(result.contents).toHaveLength(0);
    });

    it('should filter by nickname when provided', async () => {
      const query: GetViewerListDto = {
        page: 1,
        pageSize: 20,
        nickname: '张',
      };
      mockCloneQueryBuilder.getRawOne.mockResolvedValue({ cnt: '1' });
      mockQueryBuilder.getMany.mockResolvedValue(mockViewers);

      await service.getAllViewerListForSuperAdmin(query);

      expect(mockQueryBuilder.leftJoin).toHaveBeenCalledWith(
        'viewer.viewerToUsers',
        'vtuNameSearch',
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        '(viewer.nickname LIKE :nickname OR viewer.phone LIKE :nickname OR viewer.email LIKE :nickname OR vtuNameSearch.real_name LIKE :nickname)',
        { nickname: '%张%' },
      );
    });

    it('should filter by isActivated when Y', async () => {
      const query: GetViewerListDto = {
        page: 1,
        pageSize: 20,
        isActivated: 'Y',
      };
      mockCloneQueryBuilder.getRawOne.mockResolvedValue({ cnt: '1' });
      mockQueryBuilder.getMany.mockResolvedValue(mockViewers);

      await service.getAllViewerListForSuperAdmin(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'viewerOAuth.id IS NOT NULL',
      );
    });

    it('should filter by isActivated when N', async () => {
      const query: GetViewerListDto = {
        page: 1,
        pageSize: 20,
        isActivated: 'N',
      };
      mockCloneQueryBuilder.getRawOne.mockResolvedValue({ cnt: '0' });
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.getAllViewerListForSuperAdmin(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'viewerOAuth.id IS NULL',
      );
    });
  });

  describe('updateViewerPhone', () => {
    const mockViewer = {
      id: 'viewer-1',
      nickname: 'test',
      avatar: '',
      email: '',
      phone: '13800138000',
      password: 'secret',
      created_at: new Date(),
      updated_at: new Date(),
    } as Viewer;

    it('should update viewer phone and return viewer without password', async () => {
      mockDataSource.manager.findOne.mockResolvedValue(mockViewer);

      const result = await service.updateViewerPhone({
        viewerId: 'viewer-1',
        phone: '13900139000',
      });

      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(Viewer, {
        where: { id: 'viewer-1' },
      });
      expect(mockWhitelistService.updateViewerPhone).toHaveBeenCalledWith({
        viewerId: 'viewer-1',
        phone: '13900139000',
        manager: mockDataSource.manager,
        replace: true,
      });
      expect(result.viewer).toBeDefined();
      expect((result.viewer as any).password).toBeUndefined();
      expect(result.viewer.phone).toBe('13800138000');
    });

    it('should throw NotFoundException when viewer does not exist', async () => {
      mockDataSource.manager.findOne.mockResolvedValue(null);

      await expect(
        service.updateViewerPhone({
          viewerId: 'non-existent',
          phone: '13900139000',
        }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.updateViewerPhone({
          viewerId: 'non-existent',
          phone: '13900139000',
        }),
      ).rejects.toThrow('观众不存在');
    });
  });

  describe('saveOAuthUser', () => {
    it('creates viewer when oauth flow creates a new viewer', async () => {
      const createdViewer = {
        id: 'viewer-1',
        nickname: '微信用户',
        avatar: 'avatar.jpg',
        email: '',
        phone: '',
        password: '',
      } as Viewer;
      const createdOauth = {
        id: 'oauth-1',
        viewer_id: 'viewer-1',
      } as ViewerOAuth;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockDataSource.manager.create
        .mockReturnValueOnce(createdViewer)
        .mockReturnValueOnce(createdOauth);
      mockDataSource.manager.save
        .mockResolvedValueOnce(createdViewer)
        .mockResolvedValueOnce(createdOauth);

      await service.saveOAuthUser({
        provider: OAuthProvider.WEIXIN,
        openid: 'openid-1',
        nickname: '微信用户',
        avatar: 'avatar.jpg',
        access_token: 'token',
      });

      expect(mockDataSource.manager.create).toHaveBeenNthCalledWith(1, Viewer, {
        nickname: '微信用户',
        avatar: 'avatar.jpg',
        email: '',
        phone: '',
        password: '',
        loginSource: ViewerLoginSource.WEIXIN,
      });
    });
  });

  describe('createStandaloneWebGuestViewer', () => {
    it('should create guest viewer and token without loading VideoColumn', async () => {
      const savedViewer = {
        id: 'guest-viewer-1',
        nickname: '游客',
        avatar: '',
        email: '',
        phone: '',
        password: 'hashed',
        loginSource: ViewerLoginSource.WEB_GUEST,
      } as Viewer;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.create.mockReturnValue(savedViewer);
      mockDataSource.manager.save.mockResolvedValue(savedViewer);

      const getTokenSpy = jest
        .spyOn(service, 'getToken')
        .mockResolvedValue('standalone-guest-jwt');

      const result = await service.createStandaloneWebGuestViewer();

      expect(mockDataSource.manager.findOne).not.toHaveBeenCalled();
      expect(mockDataSource.manager.create).toHaveBeenCalledWith(
        Viewer,
        expect.objectContaining({
          nickname: '游客',
          loginSource: ViewerLoginSource.WEB_GUEST,
        }),
      );
      expect(getTokenSpy).toHaveBeenCalledWith({
        viewer: savedViewer,
        expireTime: 30 * 24 * 60 * 60,
        isGuestToken: true,
      });
      expect(result.token).toBe('standalone-guest-jwt');
      expect(result.viewer).not.toHaveProperty('password');

      getTokenSpy.mockRestore();
    });
  });

  describe('createWebGuestViewer', () => {
    const rid = 'abcd1234';

    it('should reject when column missing', async () => {
      mockDataSource.manager.findOne.mockResolvedValue(null);

      await expect(service.createWebGuestViewer(rid)).rejects.toThrow(
        '专栏不存在或未开启 Web 发布渠道',
      );
    });

    it('should reject unsupported publish channel', async () => {
      mockDataSource.manager.findOne.mockResolvedValue({
        rid,
        publishChannel: 'unknown',
      });

      await expect(service.createWebGuestViewer(rid)).rejects.toThrow(
        '专栏不存在或未开启 Web 发布渠道',
      );
    });

    it('should create guest for web column', async () => {
      mockDataSource.manager.findOne.mockResolvedValue({
        rid,
        publishChannel: 'web',
      });
      const savedViewer = {
        id: 'guest-viewer-2',
        nickname: '游客',
        loginSource: ViewerLoginSource.WEB_GUEST,
      } as Viewer;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.create.mockReturnValue(savedViewer);
      mockDataSource.manager.save.mockResolvedValue(savedViewer);

      const getTokenSpy = jest
        .spyOn(service, 'getToken')
        .mockResolvedValue('column-guest-jwt');

      const result = await service.createWebGuestViewer(rid);

      expect(result.token).toBe('column-guest-jwt');
      expect(getTokenSpy).toHaveBeenCalledWith(
        expect.objectContaining({ isGuestToken: true }),
      );
      getTokenSpy.mockRestore();
    });

    it('should create guest for legacy weixinH5 column (Mexico)', async () => {
      mockDataSource.manager.findOne.mockResolvedValue({
        rid,
        publishChannel: 'weixinH5',
      });
      const savedViewer = {
        id: 'guest-viewer-3',
        nickname: '游客',
        loginSource: ViewerLoginSource.WEB_GUEST,
      } as Viewer;

      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(mockDataSource.manager),
      );
      mockDataSource.manager.create.mockReturnValue(savedViewer);
      mockDataSource.manager.save.mockResolvedValue(savedViewer);

      const getTokenSpy = jest
        .spyOn(service, 'getToken')
        .mockResolvedValue('legacy-guest-jwt');

      const result = await service.createWebGuestViewer(rid);

      expect(result.token).toBe('legacy-guest-jwt');
      getTokenSpy.mockRestore();
    });
  });

  describe('checkIfBlocked', () => {
    it('returns false when rid is empty', async () => {
      await expect(
        service.checkIfBlocked({ rid: '', viewerId: 'v1' }),
      ).resolves.toBe(false);
    });

    it('returns true when the viewer is blocked for the column owner', async () => {
      mockDataSource.manager.findOne
        .mockResolvedValueOnce({ columnId: 1, rid: 'col12345' })
        .mockResolvedValueOnce({ user: { userId: 'user-1' } })
        .mockResolvedValueOnce({ isBlocked: true });

      await expect(
        service.checkIfBlocked({ rid: 'col12345', viewerId: 'v1' }),
      ).resolves.toBe(true);
    });

    it('returns true when another viewer with the same phone is blocked', async () => {
      mockDataSource.manager.findOne
        .mockResolvedValueOnce({ columnId: 1, rid: 'col12345' })
        .mockResolvedValueOnce({ user: { userId: 'user-1' } })
        .mockResolvedValueOnce({ isBlocked: false })
        .mockResolvedValueOnce({ isBlocked: true });
      mockDataSource.manager.find.mockResolvedValueOnce([
        { id: 'imported-viewer' },
      ]);

      await expect(
        service.checkIfBlocked({
          rid: 'col12345',
          viewerId: 'wechat-guest',
          phone: '13800138000',
        }),
      ).resolves.toBe(true);
    });
  });
});
