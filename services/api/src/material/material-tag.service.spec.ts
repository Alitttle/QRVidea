import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MaterialTagService } from './material-tag.service';
import { MaterialService } from './material.service';
import { VideoService } from '../video/video.service';
import { MaterialTag } from './entity/material-tag.entity';

jest.mock('./material.service', () => ({
  MaterialService: jest.fn().mockImplementation(() => ({ getMaterialWithCreate: jest.fn() })),
}));
jest.mock('../video/video.service', () => ({
  VideoService: jest.fn().mockImplementation(() => ({})),
}));
import { MaterialToTag } from './entity/material-to-tag.entity';
import { Material } from './entity/material.entity';
import {
  CreateMaterialTagDto,
  UpdateMaterialTagDto,
  GetMaterialTagListDto,
  AddTagToMaterialDto,
  RemoveTagFromMaterialDto,
  GetMaterialsByTagDto,
} from './dto/material-tag.dto';

describe('MaterialTagService', () => {
  let service: MaterialTagService;
  let materialTagRepository: any;
  let materialToTagRepository: any;
  let materialRepository: any;
  let mockMaterialService: {
    getMaterialWithCreate: jest.Mock;
    generateUniqueTitle: jest.Mock;
  };

  const createMockRepository = () => ({
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    count: jest.fn(),
    remove: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  });

  beforeEach(async () => {
    materialTagRepository = createMockRepository();
    materialToTagRepository = createMockRepository();
    materialRepository = createMockRepository();
    mockMaterialService = {
      getMaterialWithCreate: jest.fn(),
      generateUniqueTitle: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialTagService,
        {
          provide: getRepositoryToken(MaterialTag, 'polyv'),
          useValue: materialTagRepository,
        },
        {
          provide: getRepositoryToken(MaterialToTag, 'polyv'),
          useValue: materialToTagRepository,
        },
        {
          provide: getRepositoryToken(Material, 'polyv'),
          useValue: materialRepository,
        },
        {
          provide: MaterialService,
          useValue: mockMaterialService,
        },
        {
          provide: VideoService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<MaterialTagService>(MaterialTagService);
    jest.clearAllMocks();
  });

  describe('createMaterialTag', () => {
    it('应该成功创建素材标签', async () => {
      const dto: CreateMaterialTagDto = { name: '精选', color: '#1890ff' };
      const userId = 'user-1';
      mockMaterialService.generateUniqueTitle.mockResolvedValue(dto.name);
      const savedTag = {
        tagId: 'tag-uuid',
        userid: userId,
        name: dto.name,
        color: dto.color,
        ptime: new Date(),
        lmodify: new Date(),
      };
      materialTagRepository.create.mockReturnValue(savedTag);
      materialTagRepository.save.mockResolvedValue(savedTag);

      const result = await service.createMaterialTag(dto, userId);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(savedTag);
      expect(materialTagRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userid: userId,
          name: dto.name,
          color: dto.color,
        }),
      );
    });

    it('应该使用默认颜色创建标签', async () => {
      const dto: CreateMaterialTagDto = { name: '默认' };
      mockMaterialService.generateUniqueTitle.mockResolvedValue(dto.name);
      const savedTag = {
        tagId: 'tag-uuid',
        userid: 'user-1',
        name: dto.name,
        color: '#1890ff',
        ptime: new Date(),
        lmodify: new Date(),
      };
      materialTagRepository.create.mockReturnValue(savedTag);
      materialTagRepository.save.mockResolvedValue(savedTag);

      const result = await service.createMaterialTag(dto, 'user-1');

      expect(result.success).toBe(true);
      expect(materialTagRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ color: '#1890ff' }),
      );
    });

    it('标签名称为空时应返回失败', async () => {
      const result = await service.createMaterialTag(
        { name: '', color: '#1890ff' },
        'user-1',
      );
      expect(result.success).toBe(false);
      expect(result.message).toBe('标签名称不能为空');
      expect(materialTagRepository.save).not.toHaveBeenCalled();
    });

    it('同一账号下已存在同名标签时应生成「名称(1)」', async () => {
      const dto: CreateMaterialTagDto = { name: '精选' };
      const userId = 'user-1';
      mockMaterialService.generateUniqueTitle.mockResolvedValue('精选(1)');
      const savedTag = {
        tagId: 'tag-uuid',
        userid: userId,
        name: '精选(1)',
        color: '#1890ff',
        ptime: new Date(),
        lmodify: new Date(),
      };
      materialTagRepository.create.mockReturnValue(savedTag);
      materialTagRepository.save.mockResolvedValue(savedTag);

      const result = await service.createMaterialTag(dto, userId);

      expect(result.success).toBe(true);
      expect(materialTagRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: '精选(1)' }),
      );
    });

    it('已存在「名称」「名称(1)」时应生成「名称(2)」', async () => {
      const dto: CreateMaterialTagDto = { name: '精选' };
      const userId = 'user-1';
      mockMaterialService.generateUniqueTitle.mockResolvedValue('精选(2)');
      const savedTag = {
        tagId: 'tag-uuid',
        userid: userId,
        name: '精选(2)',
        color: '#1890ff',
        ptime: new Date(),
        lmodify: new Date(),
      };
      materialTagRepository.create.mockReturnValue(savedTag);
      materialTagRepository.save.mockResolvedValue(savedTag);

      const result = await service.createMaterialTag(dto, userId);

      expect(result.success).toBe(true);
      expect(materialTagRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: '精选(2)' }),
      );
    });
  });

  describe('updateMaterialTag', () => {
    it('应该成功更新标签', async () => {
      const tagId = 'tag-1';
      const userId = 'user-1';
      const dto: UpdateMaterialTagDto = { name: '新名称', color: '#ff0000' };
      const existingTag = {
        tagId,
        userid: userId,
        name: '旧名称',
        color: '#1890ff',
        lmodify: new Date(),
      };
      materialTagRepository.findOne.mockResolvedValue(existingTag);
      materialTagRepository.save.mockImplementation((t) => Promise.resolve(t));

      const result = await service.updateMaterialTag(tagId, dto, userId);

      expect(result.success).toBe(true);
      expect(existingTag.name).toBe(dto.name);
      expect(existingTag.color).toBe(dto.color);
    });

    it('标签不存在时应返回失败', async () => {
      materialTagRepository.findOne.mockResolvedValue(null);

      const result = await service.updateMaterialTag(
        'tag-1',
        { name: '新名称' },
        'user-1',
      );

      expect(result.success).toBe(false);
      expect(result.message).toBe('标签不存在');
    });
  });

  describe('deleteMaterialTag', () => {
    it('应该成功删除未使用的标签', async () => {
      const tag = {
        tagId: 'tag-1',
        userid: 'user-1',
        name: '标签',
      };
      materialTagRepository.findOne.mockResolvedValue(tag);
      materialToTagRepository.count.mockResolvedValue(0);
      materialTagRepository.remove.mockResolvedValue(undefined);

      const result = await service.deleteMaterialTag('tag-1', 'user-1');

      expect(result.success).toBe(true);
      expect(materialTagRepository.remove).toHaveBeenCalledWith(tag);
    });

    it('有关联素材时应返回失败', async () => {
      const tag = { tagId: 'tag-1', userid: 'user-1' };
      materialTagRepository.findOne.mockResolvedValue(tag);
      materialToTagRepository.count.mockResolvedValue(3);

      const result = await service.deleteMaterialTag('tag-1', 'user-1');

      expect(result.success).toBe(false);
      expect(result.message).toContain('3');
      expect(materialTagRepository.remove).not.toHaveBeenCalled();
    });
  });

  describe('getMaterialTagById', () => {
    it('应该返回标签详情', async () => {
      const tag = { tagId: 'tag-1', userid: 'user-1', name: '标签' };
      materialTagRepository.findOne.mockResolvedValue(tag);

      const result = await service.getMaterialTagById('tag-1', 'user-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual(tag);
    });

    it('标签不存在时应返回失败', async () => {
      materialTagRepository.findOne.mockResolvedValue(null);

      const result = await service.getMaterialTagById('tag-1', 'user-1');

      expect(result.success).toBe(false);
    });
  });

  describe('getMaterialTagList', () => {
    it('应该返回分页标签列表', async () => {
      const query: GetMaterialTagListDto = { page: 1, pageSize: 10 };
      const tags = [
        { tagId: 't1', userid: 'user-1', name: '标签1', color: '#1890ff' },
      ];
      materialTagRepository.findAndCount.mockResolvedValue([tags, 1]);

      const result = await service.getMaterialTagList(query, 'user-1');

      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
      expect(result.totalItems).toBe(1);
      expect(result.contents).toHaveLength(1);
    });
  });

  describe('addTagToMaterial', () => {
    it('应该成功给素材打标签', async () => {
      const dto: AddTagToMaterialDto = {
        materialId: 'mat-1',
        tagIds: ['tag-1', 'tag-2'],
      };
      const userId = 'user-1';
      mockMaterialService.getMaterialWithCreate.mockResolvedValue({
        materialId: dto.materialId,
        userid: userId,
        status: 'success',
      });
      materialTagRepository.find.mockResolvedValue([
        { tagId: 'tag-1', userid: userId },
        { tagId: 'tag-2', userid: userId },
      ]);
      materialToTagRepository.find.mockResolvedValue([]);
      materialToTagRepository.create.mockImplementation((o) => o);
      materialToTagRepository.save.mockResolvedValue([]);

      const result = await service.addTagToMaterial(dto, userId);

      expect(result.success).toBe(true);
      expect(result.data?.addedCount).toBe(2);
    });

    it('素材不存在时应返回失败', async () => {
      materialRepository.findOne.mockResolvedValue(null);

      const result = await service.addTagToMaterial(
        { materialId: 'mat-1', tagIds: ['tag-1'] },
        'user-1',
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('素材');
    });
  });

  describe('removeTagFromMaterial', () => {
    it('应该成功移除素材的标签', async () => {
      const dto: RemoveTagFromMaterialDto = {
        materialId: 'mat-1',
        tagIds: ['tag-1'],
      };
      mockMaterialService.getMaterialWithCreate.mockResolvedValue({
        materialId: dto.materialId,
        userid: 'user-1',
        status: 'success',
      });
      materialToTagRepository.delete.mockResolvedValue({ affected: 1 });

      const result = await service.removeTagFromMaterial(dto, 'user-1');

      expect(result.success).toBe(true);
      expect(result.data?.removedCount).toBe(1);
    });

    it('素材没有指定标签时应返回失败', async () => {
      mockMaterialService.getMaterialWithCreate.mockResolvedValue({
        materialId: 'mat-1',
        userid: 'user-1',
        status: 'success',
      });
      materialToTagRepository.delete.mockResolvedValue({ affected: 0 });

      const result = await service.removeTagFromMaterial(
        { materialId: 'mat-1', tagIds: ['tag-1'] },
        'user-1',
      );

      expect(result.success).toBe(false);
    });
  });

  describe('getMaterialTags', () => {
    it('应该返回素材的标签列表', async () => {
      const materialId = 'mat-1';
      const userId = 'user-1';
      mockMaterialService.getMaterialWithCreate.mockResolvedValue({
        materialId,
        userid: userId,
        status: 'success',
      });
      const tags = [{ tagId: 't1', name: '标签1' }];
      materialToTagRepository.find.mockResolvedValue(
        tags.map((t) => ({ tag: t })),
      );

      const result = await service.getMaterialTags(materialId, userId);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(tags);
    });

    it('视频列表用 video_pool_id 时应解析到素材并返回标签', async () => {
      mockMaterialService.getMaterialWithCreate.mockResolvedValue({
        materialId: 'uuid-mat-1',
        videoPoolId: 'v123',
        userid: 'user-1',
        status: 'success',
      });
      materialToTagRepository.find.mockResolvedValue([]);

      const result = await service.getMaterialTags('v123', 'user-1');

      expect(mockMaterialService.getMaterialWithCreate).toHaveBeenCalledWith({
        userId: 'user-1',
        materialId: 'v123',
      });
      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
    });
  });

  describe('getMaterialsByTag', () => {
    it('标签不存在时应返回失败', async () => {
      materialTagRepository.findOne.mockResolvedValue(null);

      const result = await service.getMaterialsByTag(
        { tagId: 'tag-1', page: 1, pageSize: 20 },
        'user-1',
      );

      expect('success' in result && result.success === false).toBe(true);
    });
  });

  describe('batchRemoveTagsFromMaterials', () => {
    it('应该批量移除素材的标签', async () => {
      materialToTagRepository.delete.mockResolvedValue({ affected: 2 });

      const result = await service.batchRemoveTagsFromMaterials(
        ['mat-1', 'mat-2'],
        'tag-1',
      );

      expect(result.success).toBe(true);
      expect(result.data?.successCount).toBe(2);
    });
  });
});
