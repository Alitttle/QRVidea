import { Test, TestingModule } from '@nestjs/testing';
import { VTagController } from './vtag.controller';
import { VTagService } from './vtag.service';
import { CreateVTagDto } from './dto/create-vtag.dto';
import { UpdateVTagDto } from './dto/update-vtag.dto';
import { GetVTagListDto } from './dto/get-vtag-list.dto';
import { AddTagToViewerDto } from './dto/add-tag-to-viewer.dto';
import { RemoveTagFromViewerDto } from './dto/remove-tag-from-viewer.dto';
import { GetViewersByTagDto } from './dto/get-viewers-by-tag.dto';
import { VTag } from './entity/vtag.entity';
import { ViewerToTag } from './entity/viewer-to-tag.entity';
import { Viewer } from './entity/viewer.entity';
import { VTagListResponseDto } from './dto/vtag-list-response.dto';
import { ViewerListResponseDto } from './dto/viewer-list-response.dto';
import { ViewerTagsResponseDto } from './dto/viewer-tags-response.dto';
import { portResult } from '../common/common';
import { RequestWithUser } from '../types/request';

describe('VTagController', () => {
  let controller: VTagController;
  let vtagService: VTagService;

  const mockRequest: RequestWithUser = {
    user: {
      userid: 'user-123',
      username: 'testuser',
      email: 'test@example.com',
      name: 'Test User',
      isAdministrator: false,
      webDomain: 'example.com',
      jwtType: 'manage',
    },
    token: 'mock-token',
  } as RequestWithUser;

  const mockVTagService = {
    createVTag: jest.fn(),
    updateVTag: jest.fn(),
    deleteVTag: jest.fn(),
    getVTagById: jest.fn(),
    getVTagList: jest.fn(),
    addTagToViewer: jest.fn(),
    removeTagFromViewer: jest.fn(),
    getViewerTags: jest.fn(),
    getViewersByTag: jest.fn(),
    batchAddTagsToViewers: jest.fn(),
    batchRemoveTagsFromViewers: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VTagController],
      providers: [
        {
          provide: VTagService,
          useValue: mockVTagService,
        },
      ],
    }).compile();

    controller = module.get<VTagController>(VTagController);
    vtagService = module.get<VTagService>(VTagService);

    jest.clearAllMocks();
  });

  describe('createVTag', () => {
    it('应该成功创建标签并返回正确响应', async () => {
      const createVTagDto: CreateVTagDto = {
        name: 'VIP用户',
        type: 'custom',
        color: '#1890ff',
        description: 'VIP用户标签',
        sortOrder: 0,
      };

      const mockVTag: VTag = {
        id: 'tag-123',
        name: 'VIP用户',
        type: 'custom',
        color: '#1890ff',
        description: 'VIP用户标签',
        sortOrder: 0,
        isActive: 1,
        userId: 'user-123',
        createdAt: new Date(),
        updatedAt: new Date(),
        viewerToTags: [],
      } as VTag;

      mockVTagService.createVTag.mockResolvedValue(mockVTag);

      const result = await controller.createVTag(createVTagDto, mockRequest);

      expect(mockVTagService.createVTag).toHaveBeenCalledWith(createVTagDto, 'user-123');
      expect(result.success).toBe(true);
      expect(result.message).toBe('创建标签成功');
      expect(result.data).toEqual(mockVTag);
    });

    it('创建标签失败时应该返回错误响应', async () => {
      const createVTagDto: CreateVTagDto = {
        name: 'VIP用户',
      };

      const errorMessage = '标签名称已存在';
      mockVTagService.createVTag.mockRejectedValue(new Error(errorMessage));

      const result = await controller.createVTag(createVTagDto, mockRequest);

      expect(mockVTagService.createVTag).toHaveBeenCalledWith(createVTagDto, 'user-123');
      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('updateVTag', () => {
    it('应该成功更新标签并返回正确响应', async () => {
      const tagId = 'tag-123';
      const updateVTagDto: UpdateVTagDto = {
        name: '更新后的标签',
        color: '#ff0000',
        isActive: false,
      };

      const updatedVTag: VTag = {
        id: tagId,
        name: '更新后的标签',
        type: 'custom',
        color: '#ff0000',
        description: 'VIP用户标签',
        sortOrder: 0,
        isActive: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        viewerToTags: [],
      };

      mockVTagService.updateVTag.mockResolvedValue(updatedVTag);

      const result = await controller.updateVTag(
        tagId,
        updateVTagDto,
        mockRequest,
      );

      expect(mockVTagService.updateVTag).toHaveBeenCalledWith(
        tagId,
        updateVTagDto,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('更新标签成功');
      expect(result.data).toEqual(updatedVTag);
    });

    it('更新标签失败时应该返回错误响应', async () => {
      const tagId = 'tag-123';
      const updateVTagDto: UpdateVTagDto = {
        name: '更新后的标签',
      };

      const errorMessage = '标签不存在';
      mockVTagService.updateVTag.mockRejectedValue(new Error(errorMessage));

      const result = await controller.updateVTag(
        tagId,
        updateVTagDto,
        mockRequest,
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('deleteVTag', () => {
    it('应该成功删除标签并返回正确响应', async () => {
      const tagId = 'tag-123';

      mockVTagService.deleteVTag.mockResolvedValue(undefined);

      const result = await controller.deleteVTag(tagId, mockRequest);

      expect(mockVTagService.deleteVTag).toHaveBeenCalledWith(
        tagId,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('删除标签成功');
    });

    it('删除标签失败时应该返回错误响应', async () => {
      const tagId = 'tag-123';

      const errorMessage = '标签正在被使用，无法删除';
      mockVTagService.deleteVTag.mockRejectedValue(new Error(errorMessage));

      const result = await controller.deleteVTag(tagId, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('getVTagById', () => {
    it('应该成功获取标签详情并返回正确响应', async () => {
      const tagId = 'tag-123';
      const mockVTag: VTag = {
        id: tagId,
        name: '测试标签',
        type: 'custom',
        color: '#1890ff',
        description: '测试描述',
        sortOrder: 0,
        isActive: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        viewerToTags: [],
      };

      mockVTagService.getVTagById.mockResolvedValue(mockVTag);

      const result = await controller.getVTagById(tagId, mockRequest);

      expect(mockVTagService.getVTagById).toHaveBeenCalledWith(
        tagId,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('获取标签详情成功');
      expect(result.data).toEqual(mockVTag);
    });

    it('获取标签详情失败时应该返回错误响应', async () => {
      const tagId = 'non-existent-tag';

      const errorMessage = '标签不存在';
      mockVTagService.getVTagById.mockRejectedValue(new Error(errorMessage));

      const result = await controller.getVTagById(tagId, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('getVTagList', () => {
    it('应该成功获取标签列表并返回正确响应', async () => {
      const query: GetVTagListDto = {
        page: 1,
        pageSize: 20,
        name: 'VIP',
        type: 'custom',
        isActive: true,
      };

      const mockVTags: VTag[] = [
        {
          id: 'tag-1',
          name: 'VIP用户',
          type: 'custom',
          color: '#1890ff',
          description: 'VIP用户标签',
          sortOrder: 0,
          isActive: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
          viewerToTags: [],
        },
        {
          id: 'tag-2',
          name: '测试用户',
          type: 'custom',
          color: '#52c41a',
          description: '测试用户标签',
          sortOrder: 1,
          isActive: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
          viewerToTags: [],
        },
      ];

      const mockResponse = new VTagListResponseDto({
        pageSize: 20,
        page: 1,
        totalItems: 2,
        contents: mockVTags,
      });

      mockVTagService.getVTagList.mockResolvedValue(mockResponse);

      const result = await controller.getVTagList(query, mockRequest);

      expect(mockVTagService.getVTagList).toHaveBeenCalledWith(query, 'user-123');
      expect(result.success).toBe(true);
      expect(result.message).toBe('获取标签列表成功');
      expect(result.data).toEqual(mockResponse);
    });

    it('获取标签列表失败时应该返回错误响应', async () => {
      const query: GetVTagListDto = {
        page: 1,
        pageSize: 20,
      };

      const errorMessage = '获取标签列表失败';
      mockVTagService.getVTagList.mockRejectedValue(new Error(errorMessage));

      const result = await controller.getVTagList(query, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('addTagToViewer', () => {
    it('应该成功给观众打标签并返回正确响应', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
        remark: '手动添加',
      };

      const mockViewerToTag: ViewerToTag = {
        id: 'relation-123',
        viewerId: 'viewer-123',
        tagId: 'tag-123',
        operatorId: 'operator-123',
        remark: '手动添加',
        createdAt: new Date(),
        viewer: {} as Viewer,
        tag: {} as VTag,
      };

      mockVTagService.addTagToViewer.mockResolvedValue([mockViewerToTag]);

      const result = await controller.addTagToViewer(addTagToViewerDto, mockRequest);

      expect(mockVTagService.addTagToViewer).toHaveBeenCalledWith(addTagToViewerDto, 'user-123');
      expect(result.success).toBe(true);
      expect(result.message).toBe('给观众打标签成功');
      expect(result.data).toEqual({
        addedCount: 1,
        addedTags: [mockViewerToTag],
      });
    });

    it('给观众打标签失败时应该返回错误响应', async () => {
      const addTagToViewerDto: AddTagToViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
      };

      const errorMessage = '观众已经拥有此标签';
      mockVTagService.addTagToViewer.mockRejectedValue(new Error(errorMessage));

      const result = await controller.addTagToViewer(addTagToViewerDto, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('removeTagFromViewer', () => {
    it('应该成功移除观众的标签并返回正确响应', async () => {
      const removeTagFromViewerDto: RemoveTagFromViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
      };

      mockVTagService.removeTagFromViewer.mockResolvedValue(1);

      const result = await controller.removeTagFromViewer(
        removeTagFromViewerDto,
        mockRequest,
      );

      expect(mockVTagService.removeTagFromViewer).toHaveBeenCalledWith(
        removeTagFromViewerDto,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('移除观众标签成功');
      expect(result.data).toEqual({
        removedCount: 1,
      });
    });

    it('移除观众标签失败时应该返回错误响应', async () => {
      const removeTagFromViewerDto: RemoveTagFromViewerDto = {
        viewerId: 'viewer-123',
        tagIds: ['tag-123'],
      };

      const errorMessage = '该观众没有此标签';
      mockVTagService.removeTagFromViewer.mockRejectedValue(new Error(errorMessage));

      const result = await controller.removeTagFromViewer(
        removeTagFromViewerDto,
        mockRequest,
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('getViewerTags', () => {
    it('应该成功获取观众的标签列表并返回正确响应', async () => {
      const viewerId = 'viewer-123';
      const mockTags: VTag[] = [
        {
          id: 'tag-1',
          name: 'VIP用户',
          type: 'custom',
          color: '#1890ff',
          description: 'VIP用户标签',
          sortOrder: 0,
          isActive: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
          viewerToTags: [],
        },
        {
          id: 'tag-2',
          name: '测试用户',
          type: 'custom',
          color: '#52c41a',
          description: '测试用户标签',
          sortOrder: 1,
          isActive: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
          viewerToTags: [],
        },
      ];

      const mockResponse = new ViewerTagsResponseDto(mockTags);
      mockVTagService.getViewerTags.mockResolvedValue(mockTags);

      const result = await controller.getViewerTags(viewerId, mockRequest);

      expect(mockVTagService.getViewerTags).toHaveBeenCalledWith(viewerId, mockRequest.user.userid);
      expect(result.success).toBe(true);
      expect(result.message).toBe('获取观众标签列表成功');
      expect(result.data).toEqual(mockResponse);
    });

    it('获取观众标签列表失败时应该返回错误响应', async () => {
      const viewerId = 'viewer-123';

      const errorMessage = '观众不存在';
      mockVTagService.getViewerTags.mockRejectedValue(new Error(errorMessage));

      const result = await controller.getViewerTags(viewerId, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('getViewersByTag', () => {
    it('应该成功根据标签获取观众列表并返回正确响应', async () => {
      const query: GetViewersByTagDto = {
        tagId: 'tag-123',
        page: 1,
        pageSize: 20,
      };

      const mockViewers: Viewer[] = [
        {
          id: 'viewer-1',
          nickname: '观众1',
          avatar: '',
          email: '',
          phone: '',
          password: '',
          created_at: new Date(),
          updated_at: new Date(),
          oauthAccounts: [],
          videoColumns: [],
          viewerToTags: [],
        },
        {
          id: 'viewer-2',
          nickname: '观众2',
          avatar: '',
          email: '',
          phone: '',
          password: '',
          created_at: new Date(),
          updated_at: new Date(),
          oauthAccounts: [],
          videoColumns: [],
          viewerToTags: [],
        },
      ];

      const mockResponse = new ViewerListResponseDto({
        pageSize: 20,
        page: 1,
        totalItems: 2,
        contents: mockViewers.map(viewer => ({ viewer, isBlocked: false })),
      });

      mockVTagService.getViewersByTag.mockResolvedValue(mockResponse);

      const result = await controller.getViewersByTag(query, mockRequest);

      expect(mockVTagService.getViewersByTag).toHaveBeenCalledWith(
        query,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('根据标签获取观众列表成功');
      expect(result.data).toEqual(mockResponse);
    });

    it('根据标签获取观众列表失败时应该返回错误响应', async () => {
      const query: GetViewersByTagDto = {
        tagId: 'tag-123',
      };

      const errorMessage = '标签不存在';
      mockVTagService.getViewersByTag.mockRejectedValue(new Error(errorMessage));

      const result = await controller.getViewersByTag(query, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('batchAddTagsToViewers', () => {
    it('应该成功批量给观众打标签并返回正确响应', async () => {
      const body = {
        viewerIds: [
          '550e8400-e29b-41d4-a716-446655440001',
          '550e8400-e29b-41d4-a716-446655440002',
          '550e8400-e29b-41d4-a716-446655440003',
        ],
        tagId: '550e8400-e29b-41d4-a716-446655440000',
        operatorId: 'operator-123',
      };

      const successCount = 3;
      mockVTagService.batchAddTagsToViewers.mockResolvedValue(successCount);

      const result = await controller.batchAddTagsToViewers(body, mockRequest);

      expect(mockVTagService.batchAddTagsToViewers).toHaveBeenCalledWith(
        body.viewerIds,
        body.tagId,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('批量打标签成功');
      expect(result.data).toEqual({ successCount });
    });

    it('观众ID列表为空时应该返回错误响应', async () => {
      const body = {
        viewerIds: [],
        tagId: '550e8400-e29b-41d4-a716-446655440000',
      };

      // 注意：在单元测试中，ValidationPipe 不会自动运行
      // 验证应该在集成测试或E2E测试中测试
      // 这里我们测试控制器对已验证数据的处理
      const errorMessage = '观众ID列表不能为空';
      mockVTagService.batchAddTagsToViewers.mockRejectedValue(new Error(errorMessage));

      const result = await controller.batchAddTagsToViewers(body, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });

    it('标签ID为空时应该返回错误响应', async () => {
      const body = {
        viewerIds: ['550e8400-e29b-41d4-a716-446655440001'],
        tagId: '',
      };

      // 注意：在单元测试中，ValidationPipe 不会自动运行
      // 验证应该在集成测试或E2E测试中测试
      // 这里我们测试控制器对已验证数据的处理
      const errorMessage = '标签ID不能为空';
      mockVTagService.batchAddTagsToViewers.mockRejectedValue(new Error(errorMessage));

      const result = await controller.batchAddTagsToViewers(body, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });

    it('批量打标签失败时应该返回错误响应', async () => {
      const body = {
        viewerIds: [
          '550e8400-e29b-41d4-a716-446655440001',
          '550e8400-e29b-41d4-a716-446655440002',
        ],
        tagId: '550e8400-e29b-41d4-a716-446655440000',
      };

      const errorMessage = '标签不存在';
      mockVTagService.batchAddTagsToViewers.mockRejectedValue(new Error(errorMessage));

      const result = await controller.batchAddTagsToViewers(body, mockRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('batchRemoveTagsFromViewers', () => {
    it('应该成功批量移除观众的标签并返回正确响应', async () => {
      const body = {
        viewerIds: [
          '550e8400-e29b-41d4-a716-446655440001',
          '550e8400-e29b-41d4-a716-446655440002',
          '550e8400-e29b-41d4-a716-446655440003',
        ],
        tagId: '550e8400-e29b-41d4-a716-446655440000',
      };

      const successCount = 2;
      mockVTagService.batchRemoveTagsFromViewers.mockResolvedValue(successCount);

      const result = await controller.batchRemoveTagsFromViewers(
        body,
        mockRequest,
      );

      expect(mockVTagService.batchRemoveTagsFromViewers).toHaveBeenCalledWith(
        body.viewerIds,
        body.tagId,
        'user-123',
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('批量移除标签成功');
      expect(result.data).toEqual({ successCount });
    });

    it('观众ID列表为空时应该返回错误响应', async () => {
      const body = {
        viewerIds: [],
        tagId: '550e8400-e29b-41d4-a716-446655440000',
      };

      // 注意：在单元测试中，ValidationPipe 不会自动运行
      // 验证应该在集成测试或E2E测试中测试
      // 这里我们测试控制器对已验证数据的处理
      const errorMessage = '观众ID列表不能为空';
      mockVTagService.batchRemoveTagsFromViewers.mockRejectedValue(new Error(errorMessage));

      const result = await controller.batchRemoveTagsFromViewers(
        body,
        mockRequest,
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });

    it('标签ID为空时应该返回错误响应', async () => {
      const body = {
        viewerIds: ['550e8400-e29b-41d4-a716-446655440001'],
        tagId: '',
      };

      // 注意：在单元测试中，ValidationPipe 不会自动运行
      // 验证应该在集成测试或E2E测试中测试
      // 这里我们测试控制器对已验证数据的处理
      const errorMessage = '标签ID不能为空';
      mockVTagService.batchRemoveTagsFromViewers.mockRejectedValue(new Error(errorMessage));

      const result = await controller.batchRemoveTagsFromViewers(
        body,
        mockRequest,
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });

    it('批量移除标签失败时应该返回错误响应', async () => {
      const body = {
        viewerIds: [
          '550e8400-e29b-41d4-a716-446655440001',
          '550e8400-e29b-41d4-a716-446655440002',
        ],
        tagId: '550e8400-e29b-41d4-a716-446655440000',
      };

      const errorMessage = '批量移除标签失败';
      mockVTagService.batchRemoveTagsFromViewers.mockRejectedValue(
        new Error(errorMessage),
      );

      const result = await controller.batchRemoveTagsFromViewers(
        body,
        mockRequest,
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });
});
