import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException } from '@nestjs/common';
import { UserVideoCategoryService } from './user-video-category.service';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { UserCategoryItemType } from './enums/user-category-item-type.enum';
import { portResult } from '../common/common';
import { VideoService } from '../video/video.service';
import { VideoColumnService } from '../video-column/video-column.service';
import { CataService } from '../cata/cata.service';
import { CataContentItemService } from '../cata-content-item/cata-content-item.service';
import { CataEntityFactory } from '../cata/entity/cata.entity';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';

jest.mock('../common/initRedis', () => {
  const mockRedis = {
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    eval: jest.fn().mockResolvedValue(1),
    evalsha: jest.fn().mockResolvedValue(1),
  };
  return {
    __esModule: true,
    default: jest.fn().mockResolvedValue(mockRedis),
  };
});
jest.mock('../common/initLogger', () => ({
  outputLogger: { info: jest.fn() },
}));

jest.mock('../cata/entity/cata.entity', () => ({
  CataEntityFactory: {
    getRepository: jest.fn(),
  },
}));

describe('UserVideoCategoryService', () => {
  let service: UserVideoCategoryService;
  let videoSettingRepo: jest.Mocked<Repository<VideoSetting>>;
  let videoColumnRepo: jest.Mocked<Repository<VideoColumn>>;
  let videoService: jest.Mocked<
    Pick<
      VideoService,
      | 'getVPoolIdFromVid'
      | 'getVideoPoolByPoolId'
      | 'getVideosBasicInfo'
      | 'getVideoInfo'
    >
  >;
  let videoColumnService: jest.Mocked<
    Pick<
      VideoColumnService,
      'getVideosByColumnIdWithViewerCount' | 'findOne'
    >
  >;
  let cataService: jest.Mocked<
    Pick<
      CataService,
      | 'addCata'
      | 'getCata'
      | 'updateCata'
      | 'updateCataExt'
      | 'moveCata'
      | 'deleteCata'
    >
  >;
  let cataContentItemService: jest.Mocked<
    Pick<
      CataContentItemService,
      | 'findVideoDuplicate'
      | 'findColumnDuplicate'
      | 'getNextSortOrderForCata'
      | 'createVideoItem'
      | 'createColumnItem'
      | 'findOneByRelationForUser'
      | 'removeItem'
      | 'countByCata'
      | 'listByCataPaged'
      | 'getItemDetailByIndex'
      | 'updateSortOrder'
      | 'moveOrderIncrementFrom'
    >
  >;

  const userId = 'u1';
  const ccUserId = 'cc-u1';

  const mockCataRepo = {
    find: jest.fn(),
    count: jest.fn(),
  };

  const mockVideoPoolRepo = {
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepo);
    jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue(mockVideoPoolRepo as any);

    videoSettingRepo = {
      findOne: jest.fn(),
      create: jest.fn((x) => x),
      save: jest.fn((x) => Promise.resolve(x)),
    } as any;

    videoColumnRepo = {
      findOne: jest.fn(),
    } as any;

    videoService = {
      getVPoolIdFromVid: jest.fn((vid: string) => vid.split('_')[0] || vid),
      getVideoPoolByPoolId: jest.fn().mockResolvedValue({
        video_pool_id: 'vid',
        userid: userId,
        title: '标题',
      }),
      getVideosBasicInfo: jest.fn().mockResolvedValue([]),
      getVideoInfo: jest
        .fn()
        .mockResolvedValue(portResult.success('', { video_pool_id: 'a' })),
    };

    videoColumnService = {
      getVideosByColumnIdWithViewerCount: jest.fn().mockResolvedValue({
        list: [],
        total: 0,
        page: 1,
        pageSize: 10,
      }),
      findOne: jest.fn().mockResolvedValue(
        portResult.success('ok', { columnId: 9, videoCount: 1 }),
      ),
    };

    cataService = {
      addCata: jest
        .fn()
        .mockResolvedValue(portResult.success('创建分类成功', { cataid: 10 })),
      getCata: jest.fn(),
      updateCata: jest.fn().mockResolvedValue(portResult.success('ok', true)),
      updateCataExt: jest.fn().mockResolvedValue(portResult.success('ok', true)),
      moveCata: jest.fn().mockResolvedValue(portResult.success('ok', true)),
      deleteCata: jest.fn().mockResolvedValue(portResult.success('ok', true)),
    };

    cataContentItemService = {
      findVideoDuplicate: jest.fn().mockResolvedValue(null),
      findColumnDuplicate: jest.fn().mockResolvedValue(null),
      getNextSortOrderForCata: jest.fn().mockResolvedValue(1000),
      createVideoItem: jest
        .fn()
        .mockResolvedValue({ relationId: 99, video_pool_id: 'vid' }),
      createColumnItem: jest
        .fn()
        .mockResolvedValue({ relationId: 88, columnId: 5 }),
      findOneByRelationForUser: jest.fn(),
      removeItem: jest.fn().mockResolvedValue(undefined),
      countByCata: jest.fn().mockResolvedValue(2),
      listByCataPaged: jest.fn(),
      getItemDetailByIndex: jest.fn(),
      updateSortOrder: jest.fn().mockResolvedValue(undefined),
      moveOrderIncrementFrom: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserVideoCategoryService,
        {
          provide: getRepositoryToken(VideoSetting, 'default'),
          useValue: videoSettingRepo,
        },
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: videoColumnRepo,
        },
        { provide: VideoService, useValue: videoService },
        { provide: VideoColumnService, useValue: videoColumnService },
        { provide: CataService, useValue: cataService },
        { provide: CataContentItemService, useValue: cataContentItemService },
      ],
    }).compile();

    service = module.get(UserVideoCategoryService);
  });

  describe('createCategory', () => {
    it('should create via CataService and return category stub', async () => {
      // parentId 默认 1 时不会先 getCata 父级，仅 addCata 后拉取新分类一次
      cataService.getCata.mockResolvedValueOnce({
        cataid: 10,
        parentid: 1,
        cataname: '根',
        catatree: '1,10',
        catasort: '0',
        userid: ccUserId,
      } as any);

      const res = await service.createCategory({
        userId,
        polyvUserId: ccUserId,
        dto: { categoryName: '根' },
      });

      expect(res.success).toBe(true);
      expect(cataService.addCata).toHaveBeenCalledWith({
        userid: ccUserId,
        parentid: 1,
        cataname: '根',
      });
      expect(res.data?.category.categoryName).toBe('根');
    });

    it('should pass ext to addCata when cover or description set', async () => {
      cataService.getCata
        .mockResolvedValueOnce({
          cataid: 1,
          userid: ccUserId,
          catatree: '1',
        } as any)
        .mockResolvedValueOnce({
          cataid: 10,
          parentid: 1,
          cataname: 'n',
          catatree: '1,10',
          catasort: '0',
          userid: ccUserId,
          ext: '{"cuplayerCategory":{"coverImageUrl":"https://i","description":"x"}}',
        } as any);

      await service.createCategory({
        userId,
        polyvUserId: ccUserId,
        dto: {
          categoryName: 'n',
          coverImageUrl: 'https://i',
          description: 'x',
        },
      });

      expect(cataService.addCata).toHaveBeenCalledWith(
        expect.objectContaining({
          userid: ccUserId,
          parentid: 1,
          cataname: 'n',
          ext: expect.stringContaining('cuplayerCategory'),
        }),
      );
    });

    it('should map BadRequestException from addCata to fail', async () => {
      cataService.getCata.mockResolvedValueOnce({
        cataid: 1,
        userid: ccUserId,
        catatree: '1',
      } as any);
      cataService.addCata.mockRejectedValue(
        new BadRequestException('分类名称重复'),
      );
      const res = await service.createCategory({
        userId,
        polyvUserId: ccUserId,
        dto: { categoryName: 'dup' },
      });
      expect(res.success).toBe(false);
      expect(res.message).toContain('重复');
    });

    it('should fail when parent cata is missing', async () => {
      cataService.getCata.mockResolvedValueOnce(null);
      const res = await service.createCategory({
        userId,
        polyvUserId: ccUserId,
        dto: { categoryName: 'x', parentId: 99 },
      });
      expect(res.success).toBe(false);
      expect(res.message).toContain('父分类');
      expect(cataService.addCata).not.toHaveBeenCalled();
    });

    it('should fail when parent is already at max category depth', async () => {
      cataService.getCata.mockResolvedValueOnce({
        cataid: 7,
        userid: ccUserId,
        catatree: '1,2,3,7',
      } as any);
      const res = await service.createCategory({
        userId,
        polyvUserId: ccUserId,
        dto: { categoryName: 'too-deep', parentId: 7 },
      });
      expect(res.success).toBe(false);
      expect(res.message).toContain('层级');
      expect(cataService.addCata).not.toHaveBeenCalled();
    });
  });

  describe('updateCategory', () => {
    it('should update name via CataService', async () => {
      cataService.getCata
        .mockResolvedValueOnce({
          cataid: 1,
          userid: ccUserId,
          cataname: 'A',
          catatree: '1,1',
        } as any)
        .mockResolvedValueOnce({
          cataid: 1,
          userid: ccUserId,
          cataname: 'B',
          catatree: '1,1',
          catasort: '0',
        } as any);

      const res = await service.updateCategory(userId, ccUserId, {
        categoryId: 1,
        categoryName: 'B',
      });

      expect(res.success).toBe(true);
      expect(cataService.updateCata).toHaveBeenCalledWith(
        ccUserId,
        1,
        'B',
      );
    });

    it('should merge cover into ext via updateCataExt', async () => {
      const oldExt = '{"cuplayerCategory":{"description":"d"}}';
      cataService.getCata
        .mockResolvedValueOnce({
          cataid: 2,
          userid: ccUserId,
          catatree: '1,2',
          ext: oldExt,
        } as any)
        .mockResolvedValueOnce({
          cataid: 2,
          userid: ccUserId,
          catatree: '1,2',
          ext: oldExt,
        } as any)
        .mockResolvedValueOnce({
          cataid: 2,
          userid: ccUserId,
          catatree: '1,2',
          ext: '{"cuplayerCategory":{"description":"d","coverImageUrl":"https://cover"}}',
        } as any);

      const res = await service.updateCategory(userId, ccUserId, {
        categoryId: 2,
        coverImageUrl: 'https://cover',
      });

      expect(res.success).toBe(true);
      expect(cataService.updateCataExt).toHaveBeenCalledWith(
        ccUserId,
        2,
        expect.stringContaining('https://cover'),
      );
    });
  });

  describe('listCategoriesByParent', () => {
    it('should reject when parent cata missing', async () => {
      cataService.getCata.mockResolvedValue(null);
      const res = await service.listCategoriesByParent(ccUserId, 99);
      expect(res.success).toBe(false);
      expect(res.message).toContain('父分类');
    });

    it('should list first-level children when virtual root cataid=1 has no row', async () => {
      cataService.getCata.mockResolvedValue(null);
      mockCataRepo.find.mockResolvedValue([
        {
          cataid: 101,
          parentid: 1,
          cataname: '子',
          catatree: '1,101',
          catasort: '0',
          userid: ccUserId,
          isdel: 0,
          ext: null,
        },
      ]);
      mockCataRepo.count.mockResolvedValueOnce(0);

      const res = await service.listCategoriesByParent(ccUserId, undefined);

      expect(res.success).toBe(true);
      expect(res.data).toHaveLength(1);
      expect(res.data?.[0].categoryId).toBe(101);
      expect(mockCataRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ parentid: 1 }),
        }),
      );
    });

    it('should return children with hasChildren from count', async () => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
      } as any);
      mockCataRepo.find.mockResolvedValue([
        {
          cataid: 101,
          parentid: 1,
          cataname: '子',
          catatree: '1,101',
          catasort: '0',
          userid: ccUserId,
          isdel: 0,
          ext: '{"cuplayerCategory":{"coverImageUrl":"https://img","description":"hi"}}',
        },
      ]);
      mockCataRepo.count.mockResolvedValueOnce(0);

      const res = await service.listCategoriesByParent(ccUserId, undefined);

      expect(res.success).toBe(true);
      expect(res.data).toHaveLength(1);
      expect(res.data?.[0].categoryId).toBe(101);
      expect(res.data?.[0].hasChildren).toBe(false);
      expect(res.data?.[0].coverImageUrl).toBe('https://img');
      expect(res.data?.[0].description).toBe('hi');
    });
  });

  describe('addVideo', () => {
    it('should fail when polyv video missing', async () => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
        catatree: '1,1',
      } as any);
      videoService.getVideoPoolByPoolId.mockResolvedValue(null);

      const res = await service.addVideo(userId, ccUserId, {
        categoryId: 1,
        videoPoolIds: ['vid'],
      });

      expect(res.success).toBe(false);
      expect(videoSettingRepo.save).not.toHaveBeenCalled();
    });

    it('should create video_setting when missing then cata_content_item', async () => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
        catatree: '1,1',
      } as any);
      videoSettingRepo.findOne.mockResolvedValue(null);
      videoService.getVideoPoolByPoolId.mockResolvedValue({
        video_pool_id: 'vid',
        userid: userId,
        title: 'x',
      } as any);
      cataContentItemService.createVideoItem.mockResolvedValue({
        relationId: 42,
      } as any);

      const res = await service.addVideo(userId, ccUserId, {
        categoryId: 1,
        videoPoolIds: ['vid'],
      });

      expect(res.success).toBe(true);
      expect(res.data?.items?.[0]?.relationId).toBe(42);
      expect(videoSettingRepo.create).toHaveBeenCalled();
      expect(cataContentItemService.getNextSortOrderForCata).toHaveBeenCalledWith(
        userId,
        1,
      );
      expect(mockVideoPoolRepo.update).toHaveBeenCalled();
    });
  });

  describe('addColumn', () => {
    it('should fail when column not owned', async () => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
      } as any);
      videoColumnRepo.findOne.mockResolvedValue({
        columnId: 5,
        classify: { user: { userId: 'other' } },
      } as any);

      const res = await service.addColumn(userId, ccUserId, {
        categoryId: 1,
        columnIds: [5],
      });

      expect(res.success).toBe(false);
    });
  });

  describe('listItems', () => {
    it('should paginate via CataContentItemService', async () => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
      } as any);
      cataContentItemService.countByCata.mockResolvedValue(2);
      cataContentItemService.listByCataPaged.mockResolvedValue([
        {
          relationId: 1,
          itemType: UserCategoryItemType.VIDEO,
          sortOrder: 0,
          videoSetting: { video_pool_id: 'a' },
        },
        {
          relationId: 2,
          itemType: UserCategoryItemType.COLUMN,
          sortOrder: 1,
          columnId: 9,
        },
      ] as any);

      const res = await service.listItems(ccUserId, 1, {
        page: 1,
        pageSize: 10,
      });

      expect(res.success).toBe(true);
      expect(res.data?.total).toBe(2);
      expect(cataContentItemService.listByCataPaged).toHaveBeenCalledWith(
        ccUserId,
        1,
        0,
        10,
      );
      expect(videoService.getVideoInfo).toHaveBeenCalledWith('a', ccUserId);
    });

    it('should fail when category not owned', async () => {
      cataService.getCata.mockResolvedValue(null);
      const res = await service.listItems(ccUserId, 99, {});
      expect(res.success).toBe(false);
    });
  });

  describe('changeItemOrder', () => {
    beforeEach(() => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
      } as any);
    });

    it('should return success without update when indices equal', async () => {
      const res = await service.changeItemOrder(userId, ccUserId, 1, {
        currentIndex: 1,
        newIndex: 1,
      } as any);
      expect(res.success).toBe(true);
      expect(cataContentItemService.updateSortOrder).not.toHaveBeenCalled();
    });

    it('should fail when category missing', async () => {
      cataService.getCata.mockResolvedValue(null);
      const res = await service.changeItemOrder(userId, ccUserId, 9, {
        currentIndex: 1,
        newIndex: 2,
      } as any);
      expect(res.success).toBe(false);
    });

    it('should update sort via CataContentItemService', async () => {
      cataContentItemService.countByCata.mockResolvedValue(2);
      cataContentItemService.getItemDetailByIndex
        .mockResolvedValueOnce({ relationId: 11, order: 2000 })
        .mockResolvedValueOnce({ relationId: 10, order: 1000 })
        .mockResolvedValueOnce(null);

      const res = await service.changeItemOrder(userId, ccUserId, 1, {
        currentIndex: 2,
        newIndex: 1,
      } as any);

      expect(res.success).toBe(true);
      expect(cataContentItemService.updateSortOrder).toHaveBeenCalled();
    });
  });

  describe('listItemsDetailed', () => {
    it('should return detailed video and column data', async () => {
      cataService.getCata.mockResolvedValue({
        cataid: 1,
        userid: ccUserId,
      } as any);
      cataContentItemService.countByCata.mockResolvedValue(2);
      cataContentItemService.listByCataPaged.mockResolvedValue([
        {
          relationId: 1,
          itemType: UserCategoryItemType.VIDEO,
          sortOrder: 1000,
          videoSetting: { video_pool_id: 'vp1', total_like_count: 3 },
        },
        {
          relationId: 2,
          itemType: UserCategoryItemType.COLUMN,
          sortOrder: 2000,
          columnId: 9,
        },
      ] as any);
      videoService.getVideosBasicInfo.mockResolvedValueOnce([
        { videoPoolId: 'vp1', title: 'v1' } as any,
      ]);
      videoColumnService.getVideosByColumnIdWithViewerCount.mockResolvedValueOnce(
        {
          list: [{ videoPoolId: 'c1v1' }] as any,
          total: 1,
          page: 1,
          pageSize: 1000,
        },
      );

      const res = await service.listItemsDetailed(ccUserId, 1, {
        page: 1,
        pageSize: 10,
      });

      expect(res.success).toBe(true);
      expect(res.data?.list).toHaveLength(2);
      expect(videoColumnService.getVideosByColumnIdWithViewerCount).toHaveBeenCalledWith(
        expect.objectContaining({ columnId: 9, checkShelfStatus: false }),
      );
    });
  });

  describe('deleteCategory', () => {
    it('should delegate to CataService.deleteCata with cuplayer userId', async () => {
      await service.deleteCategory(userId, ccUserId, 5);
      expect(cataService.deleteCata).toHaveBeenCalledWith(ccUserId, 5, userId);
    });
  });
});
