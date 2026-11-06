import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import { VTagService } from './vtag.service';
import { VTag } from './entity/vtag.entity';
import { Viewer } from './entity/viewer.entity';
import { ViewerToTag } from './entity/viewer-to-tag.entity';
import { CreateVTagDto } from './dto/create-vtag.dto';
import { UpdateVTagDto } from './dto/update-vtag.dto';
import { GetVTagListDto } from './dto/get-vtag-list.dto';
import { AddTagToViewerDto } from './dto/add-tag-to-viewer.dto';
import { RemoveTagFromViewerDto } from './dto/remove-tag-from-viewer.dto';
import { GetViewersByTagDto } from './dto/get-viewers-by-tag.dto';

describe('VTagService', () => {
  let service: VTagService;
  let dataSource: DataSource;
  let entityManager: EntityManager;

  const mockDataSource = {
    manager: {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      count: jest.fn(),
      remove: jest.fn(),
      createQueryBuilder: jest.fn(),
    },
    transaction: jest.fn(),
  };

  const mockEntityManager = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    count: jest.fn(),
    remove: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VTagService,
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<VTagService>(VTagService);
    dataSource = module.get(getDataSourceToken('default'));
    entityManager = mockEntityManager;

    // 重置所有mock
    jest.clearAllMocks();
    mockDataSource.transaction.mockImplementation((callback) => callback(entityManager));
  });

  describe('createVTag', () => {
    it('应该成功创建标签', async () => {
      const createVTagDto: CreateVTagDto = {
        name: 'VIP用户',
        type: 'custom',
        color: '#1890ff',
        description: 'VIP用户标签',
        sortOrder: 0,
      };

      const mockVTag = {
        id: 'tag-123',
        ...createVTagDto,
        isActive: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDataSource.manager.create.mockReturnValue(mockVTag);
      mockDataSource.manager.save.mockResolvedValue(mockVTag);

      const result = await service.createVTag(createVTagDto, 'user-123');

      expect(mockDataSource.manager.create).toHaveBeenCalledWith(VTag, {
        name: 'VIP用户',
        type: 'custom',
        color: '#1890ff',
        description: 'VIP用户标签',
        sortOrder: 0,
        isActive: 1,
        userId: 'user-123',
      });
      expect(mockDataSource.manager.save).toHaveBeenCalledWith(VTag, mockVTag);
      expect(result).toEqual(mockVTag);
    });

    it('应该使用默认值创建标签', async () => {
      const createVTagDto: CreateVTagDto = {
        name: '测试标签',
      };

      const mockVTag = {
        id: 'tag-456',
        name: '测试标签',
        type: 'custom',
        color: '#1890ff',
        description: '',
        sortOrder: 0,
        isActive: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDataSource.manager.create.mockReturnValue(mockVTag);
      mockDataSource.manager.save.mockResolvedValue(mockVTag);

      const result = await service.createVTag(createVTagDto, 'user-456');

      expect(mockDataSource.manager.create).toHaveBeenCalledWith(VTag, {
        name: '测试标签',
        type: 'custom',
        color: '#1890ff',
        description: '',
        sortOrder: 0,
        isActive: 1,
        userId: 'user-456',
      });
      expect(result).toEqual(mockVTag);
    });
  });

  describe('updateVTag', () => {
    it('应该成功更新标签', async () => {
      const tagId = 'tag-123';
      const updateVTagDto: UpdateVTagDto = {
        name: '更新后的标签',
        color: '#ff0000',
        description: '更新描述',
        sortOrder: 1,
        isActive: false,
      };

      const existingVTag = {
        id: tagId,
        name: '原始标签',
        color: '#1890ff',
        description: '原始描述',
        sortOrder: 0,
        isActive: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedVTag = {
        ...existingVTag,
        name: '更新后的标签',
        color: '#ff0000',
        description: '更新描述',
        sortOrder: 1,
        isActive: 0,
      };

      mockDataSource.manager.findOne.mockResolvedValue(existingVTag);
      mockDataSource.manager.save.mockResolvedValue(updatedVTag);

      const result = await service.updateVTag(
        tagId,
        updateVTagDto,
        'user-123',
      );

      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(VTag, {
        where: { id: tagId, userId: 'user-123' },
      });
      expect(mockDataSource.manager.save).toHaveBeenCalledWith(VTag, updatedVTag);
      expect(result).toEqual(updatedVTag);
    });

    it('标签不存在时应该抛出NotFoundException', async () => {
      const tagId = 'non-existent-tag';
      const updateVTagDto: UpdateVTagDto = {
        name: '新名称',
      };

      mockDataSource.manager.findOne.mockResolvedValue(null);

      await expect(
        service.updateVTag(tagId, updateVTagDto, 'user-123'),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.updateVTag(tagId, updateVTagDto, 'user-123'),
      ).rejects.toThrow(`标签ID ${tagId} 不存在`);
    });
  });

  describe('deleteVTag', () => {
    it('应该成功删除标签', async () => {
      const tagId = 'tag-123';
      const mockVTag = {
        id: tagId,
        name: '测试标签',
      };

      mockEntityManager.findOne.mockResolvedValue(mockVTag);
      mockEntityManager.delete.mockResolvedValue({ affected: 2 });
      mockEntityManager.remove.mockResolvedValue(undefined);

      await service.deleteVTag(tagId, 'user-123');

      expect(mockEntityManager.findOne).toHaveBeenCalledWith(VTag, {
        where: { id: tagId, userId: 'user-123' },
      });
      expect(mockEntityManager.delete).toHaveBeenCalledWith(ViewerToTag, {
        tagId,
      });
      expect(mockEntityManager.remove).toHaveBeenCalledWith(VTag, mockVTag);
    });

    it('删除标签时应级联移除观众关联', async () => {
      const tagId = 'tag-123';
      const mockVTag = {
        id: tagId,
        name: '测试标签',
      };

      mockEntityManager.findOne.mockResolvedValue(mockVTag);
      mockEntityManager.delete.mockResolvedValue({ affected: 5 });
      mockEntityManager.remove.mockResolvedValue(undefined);

      await service.deleteVTag(tagId, 'user-123');

      expect(mockEntityManager.delete).toHaveBeenCalledWith(ViewerToTag, {
        tagId,
      });
      expect(mockEntityManager.remove).toHaveBeenCalledWith(VTag, mockVTag);
    });

    it('标签不存在时应该抛出NotFoundException', async () => {
      const tagId = 'non-existent-tag';

      mockEntityManager.findOne.mockResolvedValue(null);

      await expect(
        service.deleteVTag(tagId, 'user-123'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getVTagById', () => {
    it('应该成功获取标签详情', async () => {
      const tagId = 'tag-123';
      const mockVTag = {
        id: tagId,
        name: '测试标签',
        type: 'custom',
        color: '#1890ff',
        description: '测试描述',
        sortOrder: 0,
        isActive: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDataSource.manager.findOne.mockResolvedValue(mockVTag);

      const result = await service.getVTagById(tagId, 'user-123');

      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(VTag, {
        where: { id: tagId, userId: 'user-123' },
      });
      expect(result).toEqual(mockVTag);
    });

    it('标签不存在时应该抛出NotFoundException', async () => {
      const tagId = 'non-existent-tag';

      mockDataSource.manager.findOne.mockResolvedValue(null);

      await expect(
        service.getVTagById(tagId, 'user-123'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addTagToViewer', () => {
    it('应该成功给观众打单个标签', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
        remark: '手动添加',
      };

      const mockViewer = { id: 'viewer-123' };
      const mockVTag = { id: 'tag-123', isActive: 1 };
      const mockViewerToTag = {
        id: 'relation-123',
        viewerId: 'viewer-123',
        tagId: 'tag-123',
        operatorId: 'user-123',
        remark: '手动添加',
        createdAt: new Date(),
      };

      mockEntityManager.findOne
        .mockResolvedValueOnce(mockViewer) // 第一次查找观众
        .mockResolvedValueOnce(mockVTag) // 第二次查找标签
        .mockResolvedValueOnce(null); // 第三次查找关联关系

      mockEntityManager.create.mockReturnValue(mockViewerToTag);
      mockEntityManager.save.mockResolvedValue(mockViewerToTag);

      const result = await service.addTagToViewer(addTagToViewerDto, 'user-123');

      expect(mockEntityManager.findOne).toHaveBeenCalledTimes(3);
      expect(mockEntityManager.create).toHaveBeenCalledWith(ViewerToTag, {
        viewerId: 'viewer-123',
        tagId: 'tag-123',
        operatorId: 'user-123',
        remark: '手动添加',
      });
      expect(result).toEqual([mockViewerToTag]);
    });

    it('应该成功给观众打多个标签', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123', 'tag-456'],
        remark: '批量添加',
      };

      const mockViewer = { id: 'viewer-123' };
      const mockVTag1 = { id: 'tag-123', isActive: 1 };
      const mockVTag2 = { id: 'tag-456', isActive: 1 };
      const mockViewerToTag1 = {
        id: 'relation-123',
        viewerId: 'viewer-123',
        tagId: 'tag-123',
        operatorId: 'user-123',
        remark: '批量添加',
        createdAt: new Date(),
      };
      const mockViewerToTag2 = {
        id: 'relation-456',
        viewerId: 'viewer-123',
        tagId: 'tag-456',
        operatorId: 'user-123',
        remark: '批量添加',
        createdAt: new Date(),
      };

      // 模拟查找过程：观众、标签1、关联1、标签2、关联2
      mockEntityManager.findOne
        .mockResolvedValueOnce(mockViewer) // 查找观众
        .mockResolvedValueOnce(mockVTag1) // 查找标签1
        .mockResolvedValueOnce(null) // 查找关联1
        .mockResolvedValueOnce(mockVTag2) // 查找标签2
        .mockResolvedValueOnce(null); // 查找关联2

      mockEntityManager.create
        .mockReturnValueOnce(mockViewerToTag1)
        .mockReturnValueOnce(mockViewerToTag2);

      mockEntityManager.save
        .mockResolvedValueOnce(mockViewerToTag1)
        .mockResolvedValueOnce(mockViewerToTag2);

      const result = await service.addTagToViewer(addTagToViewerDto, 'user-123');

      expect(mockEntityManager.findOne).toHaveBeenCalledTimes(5);
      expect(result).toEqual([mockViewerToTag1, mockViewerToTag2]);
    });

    it('当标签已存在时应该跳过并继续处理其他标签', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123', 'tag-456'],
        remark: '批量添加',
      };

      const mockViewer = { id: 'viewer-123' };
      const mockVTag1 = { id: 'tag-123', isActive: 1 };
      const mockVTag2 = { id: 'tag-456', isActive: 1 };
      const existingRelation = { id: 'existing-relation' };
      const mockViewerToTag2 = {
        id: 'relation-456',
        viewerId: 'viewer-123',
        tagId: 'tag-456',
        operatorId: 'user-123',
        remark: '批量添加',
        createdAt: new Date(),
      };

      // 标签1已存在，标签2需要创建
      mockEntityManager.findOne
        .mockResolvedValueOnce(mockViewer) // 查找观众
        .mockResolvedValueOnce(mockVTag1) // 查找标签1
        .mockResolvedValueOnce(existingRelation) // 查找关联1（已存在）
        .mockResolvedValueOnce(mockVTag2) // 查找标签2
        .mockResolvedValueOnce(null); // 查找关联2

      mockEntityManager.create.mockReturnValue(mockViewerToTag2);
      mockEntityManager.save.mockResolvedValue(mockViewerToTag2);

      const result = await service.addTagToViewer(addTagToViewerDto, 'user-123');

      expect(mockEntityManager.findOne).toHaveBeenCalledTimes(5);
      expect(result).toEqual([mockViewerToTag2]); // 只返回新创建的标签
    });

    it('当所有标签都已存在时应该抛出错误', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123', 'tag-456'],
        remark: '批量添加',
      };

      const mockViewer = { id: 'viewer-123' };
      const mockVTag1 = { id: 'tag-123', isActive: 1 };
      const mockVTag2 = { id: 'tag-456', isActive: 1 };
      const existingRelation1 = { id: 'existing-relation-1' };
      const existingRelation2 = { id: 'existing-relation-2' };

      // 两个标签都已存在
      mockEntityManager.findOne
        .mockResolvedValueOnce(mockViewer) // 查找观众
        .mockResolvedValueOnce(mockVTag1) // 查找标签1
        .mockResolvedValueOnce(existingRelation1) // 查找关联1（已存在）
        .mockResolvedValueOnce(mockVTag2) // 查找标签2
        .mockResolvedValueOnce(existingRelation2); // 查找关联2（已存在）

      await expect(service.addTagToViewer(addTagToViewerDto, 'user-123')).rejects.toThrow(
        '所有标签都已存在，无需重复添加',
      );
    });

    it('观众不存在时应该抛出NotFoundException', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'non-existent-viewer',
        tagIds: ['tag-123'],
      };

      mockEntityManager.findOne.mockResolvedValue(null); // 观众不存在

      await expect(service.addTagToViewer(addTagToViewerDto, 'user-123')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('标签不存在时应该自动创建标签', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['non-existent-tag'],
      };

      const mockViewer = { id: 'viewer-123' };
      const mockVTag = {
        id: 'non-existent-tag',
        name: '标签-non-exis',
        type: 'custom',
        color: '#1890ff',
        description: '自动创建的标签',
        sortOrder: 0,
        isActive: 1,
        userId: 'user-123',
      };
      const mockViewerToTag = {
        id: 'relation-123',
        viewerId: 'viewer-123',
        tagId: 'non-existent-tag',
        operatorId: 'user-123',
        remark: '',
        createdAt: new Date(),
      };

      mockEntityManager.findOne
        .mockResolvedValueOnce(mockViewer) // 观众存在
        .mockResolvedValueOnce(null) // 标签不存在
        .mockResolvedValueOnce(null); // 关联不存在

      mockEntityManager.create
        .mockReturnValueOnce(mockVTag) // 创建标签
        .mockReturnValueOnce(mockViewerToTag); // 创建关联

      mockEntityManager.save
        .mockResolvedValueOnce(mockVTag) // 保存标签
        .mockResolvedValueOnce(mockViewerToTag); // 保存关联

      const result = await service.addTagToViewer(addTagToViewerDto, 'user-123');

      expect(mockEntityManager.create).toHaveBeenCalledWith(VTag, {
        name: 'non-existent-tag',
        type: 'custom',
        color: '#1890ff',
        description: '自动创建的标签',
        sortOrder: 0,
        isActive: 1,
        userId: 'user-123',
      });
      expect(result).toEqual([mockViewerToTag]);
    });

    it('观众已经拥有此标签时应该跳过并继续处理其他标签', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
      };

      const mockViewer = { id: 'viewer-123' };
      const mockVTag = { id: 'tag-123', isActive: 1 };
      const existingRelation = { id: 'existing-relation' };

      mockEntityManager.findOne
        .mockResolvedValueOnce(mockViewer)
        .mockResolvedValueOnce(mockVTag)
        .mockResolvedValueOnce(existingRelation); // 关联已存在

      await expect(service.addTagToViewer(addTagToViewerDto, 'user-123')).rejects.toThrow(
        '所有标签都已存在，无需重复添加',
      );
    });
  });

  describe('removeTagFromViewer', () => {
    it('应该成功移除观众的单个标签', async () => {
      const removeTagFromViewerDto: RemoveTagFromViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
      };

      const mockViewer = { id: 'viewer-123' };
      const mockDeleteResult = { affected: 1 };

      mockEntityManager.findOne.mockResolvedValue(mockViewer);
      mockEntityManager.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.removeTagFromViewer(
        removeTagFromViewerDto,
        'user-123',
      );

      expect(mockEntityManager.findOne).toHaveBeenCalledWith(Viewer, {
        where: { id: 'viewer-123' },
      });
      expect(mockEntityManager.delete).toHaveBeenCalledWith(ViewerToTag, {
        viewerId: 'viewer-123',
        tagId: expect.anything(), // In操作符
        operatorId: 'user-123',
      });
      expect(result).toBe(1);
    });

    it('应该成功移除观众的多个标签', async () => {
      const removeTagFromViewerDto: RemoveTagFromViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123', 'tag-456'],
      };

      const mockViewer = { id: 'viewer-123' };
      const mockDeleteResult = { affected: 2 };

      mockEntityManager.findOne.mockResolvedValue(mockViewer);
      mockEntityManager.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.removeTagFromViewer(
        removeTagFromViewerDto,
        'user-123',
      );

      expect(result).toBe(2);
    });

    it('观众不存在时应该抛出NotFoundException', async () => {
      const removeTagFromViewerDto: RemoveTagFromViewerDto = {
        viewerId: 'non-existent-viewer',
        tagIds: ['tag-123'],
      };

      mockEntityManager.findOne.mockResolvedValue(null);

      await expect(
        service.removeTagFromViewer(removeTagFromViewerDto, 'user-123'),
      ).rejects.toThrow(NotFoundException);
    });

    it('观众没有指定的标签时应该抛出NotFoundException', async () => {
      const removeTagFromViewerDto: RemoveTagFromViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123', 'tag-456'],
      };

      const mockViewer = { id: 'viewer-123' };
      const mockDeleteResult = { affected: 0 };

      mockEntityManager.findOne.mockResolvedValue(mockViewer);
      mockEntityManager.delete.mockResolvedValue(mockDeleteResult);

      await expect(
        service.removeTagFromViewer(removeTagFromViewerDto, 'user-123'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getViewerTags', () => {
    it('应该成功获取观众的标签列表', async () => {
      const viewerId = 'viewer-123';
      const mockViewer = { id: viewerId };
      const mockTag1 = { id: 'tag-1', name: '标签1' };
      const mockTag2 = { id: 'tag-2', name: '标签2' };
      const mockViewerToTags = [
        { id: 'relation-1', viewerId, tag: mockTag1 },
        { id: 'relation-2', viewerId, tag: mockTag2 },
      ];

      mockDataSource.manager.findOne.mockResolvedValue(mockViewer);
      mockDataSource.manager.find.mockResolvedValue(mockViewerToTags);

      const result = await service.getViewerTags(viewerId, 'user-123');

      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(Viewer, {
        where: { id: viewerId },
      });
      expect(mockDataSource.manager.find).toHaveBeenCalledWith(ViewerToTag, {
        where: { viewerId, operatorId: 'user-123' },
        relations: ['tag'],
      });
      expect(result).toEqual([mockTag1, mockTag2]);
    });

    it('观众不存在时应该抛出NotFoundException', async () => {
      const viewerId = 'non-existent-viewer';

      mockDataSource.manager.findOne.mockResolvedValue(null);

      await expect(
        service.getViewerTags(viewerId, 'user-123'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getViewersByTag', () => {
    it('应该成功根据标签获取观众列表', async () => {
      const query: GetViewersByTagDto = {
        tagId: 'tag-123',
        page: 1,
        pageSize: 20,
      };

      const mockVTag = { id: 'tag-123', name: '测试标签' };
      const mockViewerToTags = [
        { viewerId: 'viewer-1' },
        { viewerId: 'viewer-2' },
        { viewerId: 'viewer-3' },
      ];
      const mockViewers = [
        {
          id: 'viewer-1',
          nickname: '观众1',
          avatar: '',
          email: '',
          phone: '',
          password: '',
          created_at: new Date(),
          updated_at: new Date(),
        } as Viewer,
        {
          id: 'viewer-2',
          nickname: '观众2',
          avatar: '',
          email: '',
          phone: '',
          password: '',
          created_at: new Date(),
          updated_at: new Date(),
        } as Viewer,
        {
          id: 'viewer-3',
          nickname: '观众3',
          avatar: '',
          email: '',
          phone: '',
          password: '',
          created_at: new Date(),
          updated_at: new Date(),
        } as Viewer,
      ];

      mockDataSource.manager.findOne.mockResolvedValue(mockVTag);
      mockDataSource.manager.find
        .mockResolvedValueOnce(mockViewerToTags) // 第一次查找关联
        .mockResolvedValueOnce(mockViewers); // 第二次查找观众
      mockDataSource.manager.count.mockResolvedValue(3);

      const result = await service.getViewersByTag(query, 'user-123');

      expect(mockDataSource.manager.findOne).toHaveBeenCalledWith(VTag, {
        where: { id: 'tag-123', userId: 'user-123' },
      });
      expect(result.totalItems).toBe(3);
      expect(result.contents).toHaveLength(3);
      // 验证返回的是ViewerListItemDto对象
      expect(result.contents[0].id).toBe('viewer-1');
      expect(result.contents[0].nickname).toBe('观众1');
      expect(result.contents[1].id).toBe('viewer-2');
      expect(result.contents[1].nickname).toBe('观众2');
      expect(result.contents[2].id).toBe('viewer-3');
      expect(result.contents[2].nickname).toBe('观众3');
      // 验证标签字段存在且为空数组（因为查询时没有加载标签关系）
      expect(result.contents[0].tags).toEqual([]);
      expect(result.contents[1].tags).toEqual([]);
      expect(result.contents[2].tags).toEqual([]);
    });

    it('标签不存在时应该抛出NotFoundException', async () => {
      const query: GetViewersByTagDto = {
        tagId: 'non-existent-tag',
      };

      mockDataSource.manager.findOne.mockResolvedValue(null);

      await expect(
        service.getViewersByTag(query, 'user-123'),
      ).rejects.toThrow(NotFoundException);
    });

    it('没有观众使用此标签时应该返回空列表', async () => {
      const query: GetViewersByTagDto = {
        tagId: 'tag-123',
      };

      const mockVTag = { id: 'tag-123', name: '测试标签' };
      const mockViewerToTags: any[] = [];

      mockDataSource.manager.findOne.mockResolvedValue(mockVTag);
      mockDataSource.manager.find.mockResolvedValueOnce(mockViewerToTags);
      mockDataSource.manager.count.mockResolvedValue(0);

      const result = await service.getViewersByTag(query, 'user-123');

      expect(result.totalItems).toBe(0);
      expect(result.contents).toEqual([]);
    });
  });

  describe('batchAddTagsToViewers', () => {
    it('应该成功批量给观众打标签', async () => {
      const viewerIds = ['viewer-1', 'viewer-2', 'viewer-3'];
      const tagId = 'tag-123';
      const userId = 'user-123';

      const mockVTag = { id: tagId, isActive: 1 };
      const mockViewer1 = { id: 'viewer-1' };
      const mockViewer2 = { id: 'viewer-2' };
      const mockViewer3 = { id: 'viewer-3' };

      mockEntityManager.findOne
        .mockResolvedValueOnce(mockVTag) // 查找标签
        .mockResolvedValueOnce(mockViewer1) // 查找观众1
        .mockResolvedValueOnce(null) // 查找关联1（不存在）
        .mockResolvedValueOnce(mockViewer2) // 查找观众2
        .mockResolvedValueOnce({ id: 'existing-relation' }) // 查找关联2（已存在）
        .mockResolvedValueOnce(mockViewer3) // 查找观众3
        .mockResolvedValueOnce(null); // 查找关联3（不存在）

      mockEntityManager.create.mockReturnValue({});
      mockEntityManager.save.mockResolvedValue({});

      const result = await service.batchAddTagsToViewers(viewerIds, tagId, userId);

      expect(result).toBe(2); // 观众2已经有标签，所以只成功2个
      expect(mockEntityManager.save).toHaveBeenCalledTimes(2);
    });

    it('标签不属于当前账号时不能批量打标签', async () => {
      const viewerIds = ['viewer-1'];
      const tagId = 'non-existent-tag';
      const userId = 'user-123';

      mockEntityManager.findOne.mockResolvedValueOnce(null);

      await expect(
        service.batchAddTagsToViewers(viewerIds, tagId, userId),
      ).rejects.toThrow(NotFoundException);
      expect(mockEntityManager.create).not.toHaveBeenCalled();
    });
  });

  describe('batchRemoveTagsFromViewers', () => {
    it('应该成功批量移除观众的标签', async () => {
      const viewerIds = ['viewer-1', 'viewer-2', 'viewer-3'];
      const tagId = 'tag-123';
      const userId = 'user-123';

      const mockViewerToTag1 = { id: 'relation-1' };
      const mockViewerToTag3 = { id: 'relation-3' };

      mockEntityManager.findOne
        .mockResolvedValueOnce({ id: tagId, userId }) // 标签归属校验
        .mockResolvedValueOnce(mockViewerToTag1) // 观众1有关联
        .mockResolvedValueOnce(null) // 观众2没有关联
        .mockResolvedValueOnce(mockViewerToTag3); // 观众3有关联

      mockEntityManager.remove.mockResolvedValue(undefined);

      const result = await service.batchRemoveTagsFromViewers(
        viewerIds,
        tagId,
        userId,
      );

      expect(result).toBe(2); // 只有观众1和观众3有关联
      expect(mockEntityManager.remove).toHaveBeenCalledTimes(2);
    });

    it('标签不属于当前账号时不能批量移除', async () => {
      mockEntityManager.findOne.mockResolvedValueOnce(null);

      await expect(
        service.batchRemoveTagsFromViewers(['viewer-1'], 'tag-foreign', 'user-1'),
      ).rejects.toThrow(NotFoundException);
      expect(mockEntityManager.remove).not.toHaveBeenCalled();
    });
  });

  describe('getVTagList', () => {
    it('应该成功获取标签列表（默认不包含观众数量）', async () => {
      const query: GetVTagListDto = {
        page: 1,
        pageSize: 20,
        includeViewerCount: 'N',
      };
      const userId = 'user-123';

      const mockVTags = [
        { id: 'tag-1', name: '标签1', userId: 'user-123' },
        { id: 'tag-2', name: '标签2', userId: 'user-123' },
      ];

      mockDataSource.manager.count.mockResolvedValue(2);
      mockDataSource.manager.find.mockResolvedValue(mockVTags);

      const result = await service.getVTagList(query, userId);

      expect(mockDataSource.manager.count).toHaveBeenCalledWith(VTag, {
        where: { userId },
      });
      expect(mockDataSource.manager.find).toHaveBeenCalledWith(VTag, {
        where: { userId },
        order: { sortOrder: 'ASC', createdAt: 'DESC' },
        skip: 0,
        take: 20,
      });
      expect(result.totalItems).toBe(2);
      expect(result.contents).toEqual(mockVTags);
      // 默认不包含viewerCount属性
      expect(result.contents[0]).not.toHaveProperty('viewerCount');
    });

    it('应该成功获取标签列表（包含观众数量）', async () => {
      const query: GetVTagListDto = {
        page: 1,
        pageSize: 20,
        includeViewerCount: 'Y',
      };
      const userId = 'user-123';

      const mockVTags = [
        { id: 'tag-1', name: '标签1', userId: 'user-123' },
        { id: 'tag-2', name: '标签2', userId: 'user-123' },
        { id: 'tag-3', name: '标签3', userId: 'user-123' },
      ];

      const mockViewerCounts = [
        { tagId: 'tag-1', viewerCount: '5' },
        { tagId: 'tag-2', viewerCount: '3' },
        // tag-3 没有观众，所以不在结果中
      ];

      mockDataSource.manager.count.mockResolvedValue(3);
      mockDataSource.manager.find.mockResolvedValue(mockVTags);

      // 模拟createQueryBuilder
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue(mockViewerCounts),
      };
      mockDataSource.manager.createQueryBuilder = jest.fn().mockReturnValue(mockQueryBuilder);

      const result = await service.getVTagList(query, userId);

      expect(mockDataSource.manager.createQueryBuilder).toHaveBeenCalledWith(ViewerToTag, 'viewerToTag');
      expect(mockQueryBuilder.select).toHaveBeenCalledWith('viewerToTag.tagId', 'tagId');
      expect(mockQueryBuilder.addSelect).toHaveBeenCalledWith('COUNT(viewerToTag.viewerId)', 'viewerCount');
      expect(mockQueryBuilder.where).toHaveBeenCalledWith('viewerToTag.tagId IN (:...tagIds)', { tagIds: ['tag-1', 'tag-2', 'tag-3'] });
      expect(mockQueryBuilder.groupBy).toHaveBeenCalledWith('viewerToTag.tagId');

      expect(result.totalItems).toBe(3);
      expect(result.contents).toHaveLength(3);
      // 检查是否添加了viewerCount属性
      expect(result.contents[0]).toHaveProperty('viewerCount', 5);
      expect(result.contents[1]).toHaveProperty('viewerCount', 3);
      expect(result.contents[2]).toHaveProperty('viewerCount', 0); // tag-3没有观众
    });

    it('应该处理空标签列表（包含观众数量）', async () => {
      const query: GetVTagListDto = {
        page: 1,
        pageSize: 20,
        includeViewerCount: 'Y',
      };
      const userId = 'user-123';

      mockDataSource.manager.count.mockResolvedValue(0);
      mockDataSource.manager.find.mockResolvedValue([]);

      const result = await service.getVTagList(query, userId);

      expect(result.totalItems).toBe(0);
      expect(result.contents).toEqual([]);
      // 不应该调用createQueryBuilder，因为标签列表为空
      expect(mockDataSource.manager.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('应该支持搜索条件', async () => {
      const query: GetVTagListDto = {
        page: 1,
        pageSize: 10,
        name: 'VIP',
        type: 'custom',
        isActive: true,
        includeViewerCount: 'N',
      };
      const userId = 'user-123';

      const mockVTags = [
        { id: 'tag-1', name: 'VIP用户', type: 'custom', isActive: 1, userId: 'user-123' },
      ];

      mockDataSource.manager.count.mockResolvedValue(1);
      mockDataSource.manager.find.mockResolvedValue(mockVTags);

      const result = await service.getVTagList(query, userId);

      expect(mockDataSource.manager.count).toHaveBeenCalledWith(VTag, {
        where: {
          userId,
          name: expect.any(Object), // Like操作符
          type: 'custom',
          isActive: 1,
        },
      });
      expect(result.totalItems).toBe(1);
      expect(result.contents).toEqual(mockVTags);
    });

    it('应该处理分页', async () => {
      const query: GetVTagListDto = {
        page: 2,
        pageSize: 10,
        includeViewerCount: 'N',
      };
      const userId = 'user-123';

      mockDataSource.manager.count.mockResolvedValue(25);
      mockDataSource.manager.find.mockResolvedValue([]);

      const result = await service.getVTagList(query, userId);

      expect(mockDataSource.manager.find).toHaveBeenCalledWith(VTag, {
        where: { userId },
        order: { sortOrder: 'ASC', createdAt: 'DESC' },
        skip: 10, // (2-1) * 10 = 10
        take: 10,
      });
      expect(result.totalItems).toBe(25);
      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(10);
    });
  });
});
