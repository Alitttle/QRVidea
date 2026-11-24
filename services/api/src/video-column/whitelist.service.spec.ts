jest.mock('../common/decorators/redisCache', () => {
  const actual = jest.requireActual('../common/decorators/redisCache');
  return {
    ...actual,
    deleteRedisCache: jest.fn().mockResolvedValue(1),
  };
});

import { Test, TestingModule } from '@nestjs/testing';
import { WhitelistService } from './whitelist.service';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import { AccessPermissionType } from './enums/access-permission-type.enum';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { VTag } from '../viewer/entity/vtag.entity';
import { HttpException, HttpStatus } from '@nestjs/common';
import { deleteRedisCache } from '../common/decorators/redisCache';
import { ANTI_RECORD_IDENTITY_CACHE } from '../common/redisStaticVal';

describe('WhitelistService', () => {
  let service: WhitelistService;
  let accessPermissionRepository: jest.Mocked<Repository<VideoColumnAccessPermission>>;
  let viewerRepository: jest.Mocked<Repository<Viewer>>;
  let vtagRepository: jest.Mocked<Repository<VTag>>;
  let mockDataSource: jest.Mocked<DataSource>;

  const mockQueryBuilder = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getCount: jest.fn().mockResolvedValue(0),
  };

  const mockManager = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    exists: jest.fn(),
    query: jest.fn().mockResolvedValue([]),
    createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
  };

  beforeEach(async () => {
    // 重置所有 mock
    jest.clearAllMocks();
    for (const mock of Object.values(mockManager)) mock.mockReset();
    mockManager.createQueryBuilder.mockReturnValue(mockQueryBuilder);
    mockQueryBuilder.getCount.mockReset().mockResolvedValue(0);
    mockManager.query.mockReset();
    mockManager.query.mockResolvedValue([]);

    const mockDataSourceValue = {
      transaction: jest.fn().mockImplementation(async (callback) => {
        return await callback(mockManager);
      }),
      createQueryBuilder: jest.fn().mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn(),
        insert: jest.fn().mockReturnThis(),
        into: jest.fn().mockReturnThis(),
        values: jest.fn().mockReturnThis(),
        orIgnore: jest.fn().mockReturnThis(),
        execute: jest.fn(),
      }),
      manager: mockManager,
    } as unknown as DataSource;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WhitelistService,
        {
          provide: getRepositoryToken(VideoColumnAccessPermission, 'default'),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue({
              where: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              orderBy: jest.fn().mockReturnThis(),
              skip: jest.fn().mockReturnThis(),
              take: jest.fn().mockReturnThis(),
              getManyAndCount: jest.fn(),
            }),
            delete: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Viewer, 'default'),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(VTag, 'default'),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSourceValue,
        },
      ],
    }).compile();

    service = module.get<WhitelistService>(WhitelistService);
    accessPermissionRepository = module.get(
      getRepositoryToken(VideoColumnAccessPermission, 'default'),
    );
    viewerRepository = module.get(getRepositoryToken(Viewer, 'default'));
    vtagRepository = module.get(getRepositoryToken(VTag, 'default'));
    mockDataSource = module.get(getDataSourceToken('default'));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('checkSubscriptionEligibility', () => {
    it('should return eligible=true when no permissions configured', async () => {
      mockManager.findOne.mockResolvedValue({
        id: 'viewer-1',
        phone: '13800138000',
      });
      mockManager.exists.mockResolvedValue(false);

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(true);
    });

    it('should return requirePhone=true when viewer has no phone', async () => {
      mockManager.exists.mockResolvedValue(true);
      mockManager.findOne.mockResolvedValue({
        id: 'viewer-1',
        phone: '',
      });

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(false);
      expect(result.requirePhone).toBe(true);
      expect(result.reason).toBe('请填写手机号码以验证订阅资格');
    });

    it('should return eligible=true when phone is in permission list', async () => {
      mockManager.exists.mockResolvedValue(true);
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce({
          id: 1,
          columnId: 1,
          type: AccessPermissionType.PHONE,
          value: '13800138000',
          userId: 'user-1',
        });

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(true);
    });

    it('should return eligible=true when viewer_id is in permission list', async () => {
      mockManager.exists.mockResolvedValue(true);
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce(null) // phone permission not found
        .mockResolvedValueOnce({
          id: 2,
          columnId: 1,
          type: AccessPermissionType.VIEWER_ID,
          value: 'viewer-1',
          userId: 'user-1',
        });
      mockManager.find.mockResolvedValue([]); // no tags

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(true);
    });

    it('should return eligible=true when tag is in permission list', async () => {
      mockManager.exists.mockResolvedValue(true);
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce(null) // phone permission not found
        .mockResolvedValueOnce(null) // viewer_id permission not found
        .mockResolvedValueOnce({
          id: 3,
          columnId: 1,
          type: AccessPermissionType.TAG,
          value: 'tag-1',
          userId: 'user-1',
        });
      mockManager.find.mockResolvedValue([
        { viewerId: 'viewer-1', tagId: 'tag-1', operatorId: 'user-1' },
      ]);

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(true);
    });

    it('should return eligible=false with #z005 when no configured types', async () => {
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce(null) // phone permission not found
        .mockResolvedValueOnce(null); // viewer_id permission not found
      mockManager.find
        .mockResolvedValueOnce([]) // no tags
        .mockResolvedValueOnce([]); // no configured permission types

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(false);
      expect(result.code).toBe('#z005');
      expect(result.reason).toBe(
        '您没有订阅该专栏的权限（未命中观看权限） #z005',
      );
    });

    it('should return #z002 when phone type configured but not matched', async () => {
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockManager.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { type: AccessPermissionType.PHONE },
          { type: AccessPermissionType.TAG },
        ]);

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(false);
      expect(result.code).toBe('#z002');
      expect(result.reason).toContain('#z002');
    });

    it('should return #z003 when only tag type configured but not matched', async () => {
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockManager.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ type: AccessPermissionType.TAG }]);

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(false);
      expect(result.code).toBe('#z003');
    });

    it('should return #z001 when only viewer_id type configured but not matched', async () => {
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
        })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      mockManager.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ type: AccessPermissionType.VIEWER_ID }]);

      const result = await service.checkSubscriptionEligibility({
        columnId: 1,
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.eligible).toBe(false);
      expect(result.code).toBe('#z001');
    });

    it('should throw when viewer not found', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(
        service.checkSubscriptionEligibility({
          columnId: 1,
          viewerId: 'viewer-1',
          userId: 'user-1',
        }),
      ).rejects.toThrow(HttpException);
    });
  });

  describe('addAccessPermission', () => {
    it('should add access permissions successfully', async () => {
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue({
          columnId: 1,
          classify: { user: { userId: 'user-1' } },
        }),
      };

      const mockInsertQueryBuilder = {
        insert: jest.fn().mockReturnThis(),
        into: jest.fn().mockReturnThis(),
        values: jest.fn().mockReturnThis(),
        orIgnore: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 2 }),
      };

      mockDataSource.createQueryBuilder
        .mockReturnValueOnce(mockQueryBuilder as any)
        .mockReturnValueOnce(mockInsertQueryBuilder as any);

      const result = await service.addAccessPermission(
        {
          columnId: 1,
          settings: [
            { type: AccessPermissionType.PHONE, value: '13800138000' },
            { type: AccessPermissionType.PHONE, value: '13800138001' },
          ],
        },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data.successCount).toBe(2);
    });

    it('should throw when column not found or not owned by user', async () => {
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      };

      mockDataSource.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any,
      );

      await expect(
        service.addAccessPermission(
          {
            columnId: 1,
            settings: [{ type: AccessPermissionType.PHONE, value: '13800138000' }],
          },
          'user-1',
        ),
      ).rejects.toThrow(HttpException);
    });
  });

  describe('removeAccessPermission', () => {
    it('should remove access permissions successfully', async () => {
      accessPermissionRepository.delete.mockResolvedValue({ affected: 2 } as any);

      const result = await service.removeAccessPermission(
        {
          columnId: 1,
          type: AccessPermissionType.PHONE,
          values: ['13800138000', '13800138001'],
        },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data.deletedCount).toBe(2);
    });

    it('should remove all permissions when type and values not specified', async () => {
      accessPermissionRepository.delete.mockResolvedValue({ affected: 5 } as any);

      const result = await service.removeAccessPermission(
        {
          columnId: 1,
        },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data.deletedCount).toBe(5);
    });
  });

  describe('queryAccessPermissions', () => {
    it('should query access permissions successfully', async () => {
      const mockPermissions = [
        {
          id: 1,
          columnId: 1,
          type: AccessPermissionType.PHONE,
          value: '13800138000',
          userId: 'user-1',
          created_at: new Date(),
        },
        {
          id: 2,
          columnId: 1,
          type: AccessPermissionType.TAG,
          value: 'tag-1',
          userId: 'user-1',
          created_at: new Date(),
        },
      ];

      const mockQueryBuilder = accessPermissionRepository.createQueryBuilder();
      (mockQueryBuilder.getManyAndCount as jest.Mock).mockResolvedValue([
        mockPermissions,
        2,
      ]);

      vtagRepository.findOne.mockResolvedValue({
        id: 'tag-1',
        name: 'VIP标签',
      } as any);

      const result = await service.queryAccessPermissions(
        {
          columnId: 1,
          page: 1,
          pageSize: 20,
        },
        'user-1',
      );

      expect(result.success).toBe(true);
      expect(result.data.list).toHaveLength(2);
      expect(result.data.total).toBe(2);
      expect(result.data.list[1].displayValue).toBe('VIP标签');
    });
  });

  describe('subscribeWithPhone', () => {
    it('should subscribe with phone successfully', async () => {
      const currentViewer = {
        id: 'viewer-1',
        phone: '',
        nickname: 'Test Viewer',
      };

      const updatedViewer = {
        id: 'viewer-1',
        phone: '13800138000',
        nickname: 'Test Viewer',
      };

      mockManager.findOne
        .mockResolvedValueOnce(currentViewer) // current viewer
        .mockResolvedValueOnce(null) // viewer-to-user not blocked
        .mockResolvedValueOnce(null) // existing viewer with phone
        .mockResolvedValueOnce({
          columnId: 1,
          rid: 'test1234',
        }) // column
        .mockResolvedValueOnce(updatedViewer) // viewer in checkSubscriptionEligibility
        .mockResolvedValueOnce({ id: 1, type: 'PHONE', value: '13800138000' }) // phone permission found
        .mockResolvedValueOnce(null); // viewer_id permission (不会执行到这里)

      mockManager.exists.mockResolvedValue(false); // no permissions
      mockManager.find.mockResolvedValue([]); // same-phone viewers + viewerTags

      const result = await service.subscribeWithPhone({
        dto: {
          rid: 'test1234',
          phone: '13800138000',
          password: 'test123',
        },
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.success).toBe(true);
      expect(result.data.eligible).toBe(true);
      expect(mockManager.save).toHaveBeenCalled();
    });

    it('should throw when viewer already has phone', async () => {
      const currentViewer = {
        id: 'viewer-1',
        phone: '13800138000',
        nickname: 'Test Viewer',
      };

      mockManager.findOne.mockReset();
      mockManager.findOne.mockResolvedValue(currentViewer);
      mockManager.find.mockResolvedValue([]); // same-phone block check precedes duplicate binding

      try {
        await service.subscribeWithPhone({
          dto: {
            rid: 'test1234',
            phone: '13800138001',
            password: 'test123',
          },
          viewerId: 'viewer-1',
          userId: 'user-1',
        });
        fail('should throw');
      } catch (e) {
        expect(e).toBeInstanceOf(HttpException);
        const ex = e as HttpException;
        expect(ex.getStatus()).toBe(400);
        expect(ex.getResponse()).toEqual({
          statusCode: 400,
          message: '您已经绑定了手机号码，无法重复绑定 #z008',
          code: '#z008',
        });
      }
    });

    it('should merge data when existing viewer has no OAuth', async () => {
      const currentViewer = {
        id: 'viewer-1',
        phone: '',
        nickname: 'Current',
      };

      const existingViewer = {
        id: 'viewer-2',
        phone: '13800138000',
        nickname: 'Existing',
      };

      const updatedViewer = {
        id: 'viewer-1',
        phone: '13800138000',
        nickname: 'Existing',
      };

      // subscribeWithPhone 中的调用顺序：
      // 1. findOne(Viewer, { where: { id: viewerId } }) - currentViewer
      // 2. findOne(Viewer, { where: { phone: dto.phone } }) - existingViewer
      // 3. exists(ViewerOAuth, ...) - hasOAuth
      // 4. find(ViewerToTag, ...) - existingTags (空数组，不会进入循环)
      // 5. findOne(VideoColumn, { where: { rid: dto.rid } }) - column
      // checkSubscriptionEligibility 中的调用：
      // 6. findOne(Viewer, { where: { id: viewerId } }) - viewer (更新后的)
      // 7. exists(VideoColumnAccessPermission, ...) - hasPermissions
      // 8. findOne(VideoColumnAccessPermission, ...) - phone permission
      // 9. findOne(VideoColumnAccessPermission, ...) - viewer_id permission

      // 确保 mock 被正确重置
      mockManager.findOne.mockReset();
      mockManager.exists.mockReset();
      mockManager.find.mockReset();

      mockManager.findOne
        .mockResolvedValueOnce(currentViewer) // 1. currentViewer
        .mockResolvedValueOnce(null) // viewer-to-user not blocked
        .mockResolvedValueOnce(null) // other same-phone viewer not blocked
        .mockResolvedValueOnce(existingViewer) // 2. existingViewer
        .mockResolvedValueOnce({
          columnId: 1,
          rid: 'test1234',
        }) // 5. column
        .mockResolvedValueOnce(updatedViewer) // 6. viewer in checkSubscriptionEligibility
        .mockResolvedValueOnce({ id: 1, type: 'PHONE', value: '13800138000' }) // 8. phone permission found
        .mockResolvedValueOnce(null); // 9. viewer_id permission (不会执行到这里)

      mockManager.exists
        .mockResolvedValueOnce(false) // 3. no OAuth
        .mockResolvedValueOnce(false); // 7. no permissions
      mockManager.find
        .mockResolvedValueOnce([{ id: 'viewer-2' }]) // same-phone viewers for block check
        .mockResolvedValueOnce([]) // 4. existingTags (空数组)
        .mockResolvedValueOnce([]) // 5. existingViewerLinks (ViewerToUser，空数组，无关联可迁移)
        .mockResolvedValueOnce([]); // 10. viewerTags in checkSubscriptionEligibility (空数组)

      const result = await service.subscribeWithPhone({
        dto: {
          rid: 'test1234',
          phone: '13800138000',
        },
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.success).toBe(true);
      expect(mockManager.delete).toHaveBeenCalledWith(Viewer, {
        id: 'viewer-2',
      });
    });

    it('should migrate viewer_to_user real_name when merging existing viewer (PQYO-23196 Bug 2)', async () => {
      const currentViewer = { id: 'viewer-1', phone: '', nickname: '游客' };
      const existingViewer = {
        id: 'viewer-2',
        phone: '13800138000',
        nickname: '',
      };
      const oldLink = {
        id: 'link-old',
        viewerId: 'viewer-2',
        userId: 'user-1',
        realName: '小敏',
      };

      mockManager.findOne.mockReset();
      mockManager.exists.mockReset();
      mockManager.find.mockReset();
      mockManager.save.mockClear();
      mockManager.delete.mockClear();
      (deleteRedisCache as jest.Mock).mockClear();

      mockManager.findOne
        .mockResolvedValueOnce(currentViewer) // updateViewerPhone: currentViewer
        .mockResolvedValueOnce(null) // current account block check
        .mockResolvedValueOnce(existingViewer) // updateViewerPhone: existingViewer by phone
        .mockResolvedValueOnce(null) // updateViewerPhone: currentLink（该 userId 当前观众无关联）
        .mockResolvedValueOnce({ columnId: 1, rid: 'test1234' }) // subscribeWithPhone: column
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13800138000',
          nickname: '游客',
        }) // checkSubscriptionEligibility: viewer
        .mockResolvedValueOnce({ id: 1, type: 'PHONE', value: '13800138000' }); // phone permission found

      mockManager.exists.mockResolvedValueOnce(false); // no OAuth

      mockManager.find
        .mockResolvedValueOnce([]) // same-phone block check
        .mockResolvedValueOnce([]) // updateViewerPhone: existingTags (ViewerToTag)
        .mockResolvedValueOnce([oldLink]) // updateViewerPhone: existingViewerLinks (ViewerToUser)
        .mockResolvedValueOnce([]) // checkSubscriptionEligibility: viewerTags
        .mockResolvedValueOnce([]); // configured permissions

      const result = await service.subscribeWithPhone({
        dto: { rid: 'test1234', phone: '13800138000' },
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.success).toBe(true);
      // 旧观众的 viewer_to_user 关联改挂到当前观众，real_name 不丢
      expect(mockManager.save).toHaveBeenCalledWith(
        ViewerToUser,
        expect.objectContaining({
          id: 'link-old',
          viewerId: 'viewer-1',
          realName: '小敏',
        }),
      );
      expect(mockManager.delete).toHaveBeenCalledWith(Viewer, {
        id: 'viewer-2',
      });
      // 姓名迁移后失效防录屏身份缓存
      expect(deleteRedisCache).toHaveBeenCalledWith(
        ANTI_RECORD_IDENTITY_CACHE,
        ['viewer-1', 'user-1'],
      );
    });

    it('moves the imported viewer subscription before deleting that viewer', async () => {
      const currentViewer = { id: 'viewer-1', phone: '', nickname: '游客' };
      const existingViewer = {
        id: 'viewer-2',
        phone: '13560001847',
        nickname: '王',
      };

      mockManager.findOne.mockReset();
      mockManager.exists.mockReset();
      mockManager.find.mockReset();
      mockManager.query.mockReset();
      mockManager.delete.mockClear();

      mockManager.findOne
        .mockResolvedValueOnce(currentViewer)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existingViewer)
        .mockResolvedValueOnce({ columnId: 3, rid: '03acd40b' })
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '13560001847',
          nickname: '王',
        })
        .mockResolvedValueOnce({ id: 1, type: 'PHONE', value: '13560001847' });
      mockManager.exists.mockResolvedValue(false);
      mockManager.find.mockResolvedValue([]);
      mockManager.query.mockImplementation(async (sql: string) => {
        if (sql.includes('FROM `video_column_to_viewer` WHERE `viewerId`')) {
          return [{ relationId: 12, videoColumnColumnId: 3 }];
        }
        if (sql.includes('AND `viewerId` = ? LIMIT 1')) {
          return [];
        }
        return [];
      });

      const result = await service.subscribeWithPhone({
        dto: { rid: '03acd40b', phone: '13560001847' },
        viewerId: 'viewer-1',
        userId: 'user-1',
      });

      expect(result.success).toBe(true);
      expect(mockManager.query).toHaveBeenCalledWith(
        'UPDATE `video_column_to_viewer` SET `viewerId` = ? WHERE `relationId` = ?',
        ['viewer-1', '12'],
      );
      const deleteViewerOrder = mockManager.delete.mock.invocationCallOrder[0];
      const moveOrder = mockManager.query.mock.invocationCallOrder.find(
        (_, index) =>
          String(mockManager.query.mock.calls[index][0]).startsWith(
            'UPDATE `video_column_to_viewer`',
          ),
      );
      expect(moveOrder).toBeLessThan(deleteViewerOrder);
      expect(mockManager.delete).toHaveBeenCalledWith(Viewer, {
        id: 'viewer-2',
      });
    });

    it('should return fail when eligibility check fails', async () => {
      const currentViewer = {
        id: 'viewer-1',
        phone: '', // 空字符串，表示还没有绑定手机号
        nickname: 'Test Viewer',
      };

      const updatedViewer = {
        id: 'viewer-1',
        phone: '13800138000', // 更新后的手机号
        nickname: 'Test Viewer',
      };

      // subscribeWithPhone 中的调用顺序：
      // 1. findOne(Viewer) - currentViewer
      // 2. findOne(ViewerToUser) - block check; find(Viewer) - same-phone block check
      // 3. findOne(Viewer by phone) - existingViewer
      // 4. findOne(VideoColumn) - column
      // checkSubscriptionEligibility：
      // 4. findOne(Viewer)
      // 5-6. phone / viewer_id permission
      // 7. find(ViewerToTag)
      // 8. find(configured permission types)

      mockManager.findOne.mockReset();
      mockManager.exists.mockReset();
      mockManager.find.mockReset();

      mockManager.findOne
        .mockResolvedValueOnce(currentViewer)
        .mockResolvedValueOnce(null) // current account block check
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          columnId: 1,
          rid: 'test1234',
        })
        .mockResolvedValueOnce(updatedViewer)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      mockManager.exists.mockResolvedValueOnce(true);
      mockManager.find
        .mockResolvedValueOnce([]) // same-phone block check
        .mockResolvedValueOnce([]) // viewerTags
        .mockResolvedValueOnce([{ type: AccessPermissionType.PHONE }]);

      await expect(
        service.subscribeWithPhone({
          dto: {
            rid: 'test1234',
            phone: '13800138000',
          },
          viewerId: 'viewer-1',
          userId: 'user-1',
        }),
      ).rejects.toMatchObject({
        response: {
          code: '#z002',
          message: '您没有订阅该专栏的权限（手机号未在白名单） #z002',
        },
      });
    });

    it('should reject subscribe when the phone belongs to a blocked viewer', async () => {
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 'viewer-1',
          phone: '',
          nickname: 'Guest',
        })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ isBlocked: true });
      mockManager.find.mockResolvedValueOnce([{ id: 'viewer-2' }]);

      await expect(
        service.subscribeWithPhone({
          dto: {
            rid: 'test1234',
            phone: '13800138000',
          },
          viewerId: 'viewer-1',
          userId: 'user-1',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.FORBIDDEN,
        message: '您已被拉黑，无法访问',
      });
      expect(mockManager.delete).not.toHaveBeenCalled();
    });
  });
});
