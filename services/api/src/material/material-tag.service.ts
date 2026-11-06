import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In, Not, FindOptionsWhere } from 'typeorm';
import { MaterialTag } from './entity/material-tag.entity';
import { MaterialToTag } from './entity/material-to-tag.entity';
import { Material } from './entity/material.entity';
import {
  CreateMaterialTagDto,
  UpdateMaterialTagDto,
  GetMaterialTagListDto,
  AddTagToMaterialDto,
  RemoveTagFromMaterialDto,
  GetMaterialsByTagDto,
  MaterialTagListResponseDto,
} from './dto/material-tag.dto';
import { MaterialListResponseDto } from './dto/material.dto';
import { portResult } from '../common/common';
import { MaterialService } from './material.service';

@Injectable()
export class MaterialTagService {
  constructor(
    @InjectRepository(MaterialTag, 'polyv')
    private materialTagRepository: Repository<MaterialTag>,
    @InjectRepository(MaterialToTag, 'polyv')
    private materialToTagRepository: Repository<MaterialToTag>,
    @InjectRepository(Material, 'polyv')
    private materialRepository: Repository<Material>,
    private materialService: MaterialService,
  ) {}

  /**
   * 创建素材标签
   */
  async createMaterialTag(
    dto: CreateMaterialTagDto,
    userId: string,
  ): Promise<{ success: boolean; data?: MaterialTag; message?: string }> {
    const baseName = (dto.name ?? '').trim();
    if (!baseName) {
      return portResult.fail('标签名称不能为空');
    }

    const finalName = await this.materialService.generateUniqueTitle({
      baseTitle: baseName,
      getExistingItems: async () => {
        const list = await this.materialTagRepository.find({
          where: {
            userid: userId,
            name: Like(`${baseName}%`),
          },
          select: ['name'],
        });
        return list.map((t) => t.name).filter((n): n is string => !!n);
      },
    });

    const now = new Date();
    const tag = this.materialTagRepository.create({
      userid: userId,
      name: finalName,
      color: dto.color ?? '#1890ff',
      ptime: now,
      lmodify: now,
    });
    const saved = await this.materialTagRepository.save(tag);
    return portResult.success('创建标签成功', saved);
  }

  /**
   * 更新素材标签
   */
  async updateMaterialTag(
    tagId: string,
    dto: UpdateMaterialTagDto,
    userId: string,
  ): Promise<{ success: boolean; data?: MaterialTag; message?: string }> {
    const tag = await this.materialTagRepository.findOne({
      where: { tagId, userid: userId },
    });
    if (!tag) {
      return portResult.fail('标签不存在');
    }
    if (dto.name !== undefined) tag.name = dto.name;
    if (dto.color !== undefined) tag.color = dto.color;
    tag.lmodify = new Date();
    const saved = await this.materialTagRepository.save(tag);
    return portResult.success('更新成功', saved);
  }

  /**
   * 删除素材标签（若有关联素材则不允许删除）
   */
  async deleteMaterialTag(
    tagId: string,
    userId: string,
  ): Promise<{ success: boolean; message?: string }> {
    const tag = await this.materialTagRepository.findOne({
      where: { tagId, userid: userId },
    });
    if (!tag) {
      return portResult.fail('标签不存在');
    }
    const count = await this.materialToTagRepository.count({
      where: { tagId },
    });
    if (count > 0) {
      return portResult.fail(`标签正在被 ${count} 个素材使用，无法删除`);
    }
    await this.materialTagRepository.remove(tag);
    return portResult.success('删除成功');
  }

  /**
   * 获取标签详情
   */
  async getMaterialTagById(
    tagId: string,
    userId: string,
  ): Promise<{ success: boolean; data?: MaterialTag; message?: string }> {
    const tag = await this.materialTagRepository.findOne({
      where: { tagId, userid: userId },
    });
    if (!tag) {
      return portResult.fail('标签不存在');
    }
    return portResult.success('', tag);
  }

  /**
   * 获取标签列表（分页，可选带素材数量）
   */
  async getMaterialTagList(
    query: GetMaterialTagListDto,
    userId: string,
  ): Promise<MaterialTagListResponseDto> {
    const { page = 1, pageSize = 20, name, includeMaterialCount = 'N' } = query;
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    const where: FindOptionsWhere<MaterialTag> = { userid: userId };
    if (name?.trim()) {
      where.name = Like(`%${name.trim()}%`);
    }

    const [contents, totalItems] =
      await this.materialTagRepository.findAndCount({
        where,
        order: { ptime: 'DESC' },
        skip,
        take,
      });

    const result: MaterialTagListResponseDto = {
      pageSize,
      page,
      totalItems,
      contents: contents as unknown as Array<Record<string, unknown>>,
    };

    if (includeMaterialCount === 'Y' && contents.length > 0) {
      const tagIds = contents.map((t) => t.tagId);
      const counts = await this.materialToTagRepository
        .createQueryBuilder('mt')
        .select('mt.tag_id', 'tagId')
        .addSelect('COUNT(mt.material_id)', 'materialCount')
        .where('mt.tag_id IN (:...tagIds)', { tagIds })
        .groupBy('mt.tag_id')
        .getRawMany<{ tagId: string; materialCount: string }>();

      const countMap = new Map<string, number>();
      counts.forEach((c) =>
        countMap.set(c.tagId, parseInt(c.materialCount, 10)),
      );
      result.contents = contents.map((t) => ({
        ...t,
        materialCount: countMap.get(t.tagId) ?? 0,
      }));
    }

    return result;
  }

  /**
   * 给素材打标签（支持批量标签）
   */
  async addTagToMaterial(
    dto: AddTagToMaterialDto,
    userId: string,
  ): Promise<{
    success: boolean;
    data?: { addedCount: number };
    message?: string;
  }> {
    const { materialId, tagIds } = dto;

    const material = await this.materialService.getMaterialWithCreate({
      userId,
      materialId,
    });
    if (!material) {
      return portResult.fail('素材不存在');
    }
    const resolvedMaterialId = material.materialId;

    const tags = await this.materialTagRepository.find({
      where: { tagId: In(tagIds), userid: userId },
    });
    if (tags.length === 0) {
      return portResult.fail('未找到有效标签');
    }

    const validTagIds = new Set(tags.map((t) => t.tagId));
    const existing = await this.materialToTagRepository.find({
      where: { materialId: resolvedMaterialId, tagId: In([...validTagIds]) },
    });
    const existingTagIds = new Set(existing.map((e) => e.tagId));
    const toAdd = [...validTagIds].filter((id) => !existingTagIds.has(id));
    if (toAdd.length === 0) {
      return portResult.fail('所有标签已存在，无需重复添加');
    }

    const relations = toAdd.map((tagId) =>
      this.materialToTagRepository.create({
        materialId: resolvedMaterialId,
        tagId,
      }),
    );
    await this.materialToTagRepository.save(relations);
    return portResult.success('打标签成功', { addedCount: toAdd.length });
  }

  /**
   * 移除素材的标签
   */
  async removeTagFromMaterial(
    dto: RemoveTagFromMaterialDto,
    userId: string,
  ): Promise<{
    success: boolean;
    data?: { removedCount: number };
    message?: string;
  }> {
    const { tagIds } = dto;

    const material = await this.materialService.getMaterialWithCreate({
      userId,
      materialId: dto.materialId,
    });
    if (!material) {
      return portResult.fail('素材不存在');
    }
    const materialId = material.materialId;
    const result = await this.materialToTagRepository.delete({
      materialId,
      tagId: In(tagIds),
    });
    const removedCount = result.affected ?? 0;
    if (removedCount === 0) {
      return portResult.fail('素材没有指定的标签');
    }
    return portResult.success('移除成功', { removedCount });
  }

  /**
   * 获取素材的标签列表
   */
  async getMaterialTags(
    materialId: string,
    userId: string,
  ): Promise<{ success: boolean; data?: MaterialTag[]; message?: string }> {
    const material = await this.materialService.getMaterialWithCreate({
      userId,
      materialId,
    });
    if (!material || material.status === 'deleted') {
      return portResult.fail('素材不存在或已删除');
    }

    const relations = await this.materialToTagRepository.find({
      where: { materialId: material.materialId },
      relations: ['tag'],
    });
    const tags = relations
      .map((r) => r.tag)
      .filter((t): t is MaterialTag => t != null);
    return portResult.success('', tags);
  }

  /**
   * 根据标签获取素材列表（分页）
   */
  async getMaterialsByTag(
    query: GetMaterialsByTagDto,
    userId: string,
  ): Promise<MaterialListResponseDto | { success: boolean; message?: string }> {
    const { tagId, page = 1, pageSize = 20 } = query;

    const tag = await this.materialTagRepository.findOne({
      where: { tagId, userid: userId },
    });
    if (!tag) {
      return portResult.fail('标签不存在');
    }

    const skip = (page - 1) * pageSize;
    const take = pageSize;

    const [relations, totalItems] =
      await this.materialToTagRepository.findAndCount({
        where: { tagId },
        skip,
        take,
      });
    const materialIds = relations.map((r) => r.materialId);
    if (materialIds.length === 0) {
      return {
        list: [],
        total: 0,
        page,
        pageSize,
      };
    }

    const materials = await this.materialRepository.find({
      where: {
        materialId: In(materialIds),
        userid: userId,
        status: Not('deleted'),
      },
      relations: ['group'],
    });
    const orderMap = new Map(materialIds.map((id, i) => [id, i]));
    materials.sort(
      (a, b) =>
        (orderMap.get(a.materialId) ?? 0) - (orderMap.get(b.materialId) ?? 0),
    );

    const list = materials.map((m) => ({
      materialId: m.materialId,
      userid: m.userid,
      type: m.type,
      title: m.title,
      originalFilename: m.originalFilename,
      fileSize: m.fileSize,
      fileUrl: m.fileUrl ?? '',
      group_id: m.group_id,
      groupName: m.group?.name,
      videoPoolId: m.videoPoolId,
      mimeType: m.mimeType,
      describ: m.describ,
      ptime: m.ptime,
      lmodify: m.lmodify,
      status: m.status,
    }));

    return {
      list,
      total: totalItems,
      page,
      pageSize,
    };
  }

  /**
   * 批量移除素材的同一标签
   */
  async batchRemoveTagsFromMaterials(
    materialIds: string[],
    tagId: string,
  ): Promise<{
    success: boolean;
    data?: { successCount: number };
    message?: string;
  }> {
    const result = await this.materialToTagRepository.delete({
      materialId: In(materialIds),
      tagId,
    });
    const successCount = result.affected ?? 0;
    return portResult.success('批量移除标签成功', { successCount });
  }
}
