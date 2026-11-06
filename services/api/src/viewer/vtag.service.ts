import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Like, In, FindOptionsWhere } from 'typeorm';
import { VTag } from './entity/vtag.entity';
import { Viewer } from './entity/viewer.entity';
import { ViewerToTag } from './entity/viewer-to-tag.entity';
import { ViewerToUser } from './entity/viewer-to-user.entity';
import { CreateVTagDto } from './dto/create-vtag.dto';
import { UpdateVTagDto } from './dto/update-vtag.dto';
import { GetVTagListDto } from './dto/get-vtag-list.dto';
import { VTagListResponseDto } from './dto/vtag-list-response.dto';
import { AddTagToViewerDto } from './dto/add-tag-to-viewer.dto';
import { RemoveTagFromViewerDto } from './dto/remove-tag-from-viewer.dto';
import { GetViewersByTagDto } from './dto/get-viewers-by-tag.dto';
import { ViewerListResponseDto } from './dto/viewer-list-response.dto';

@Injectable()
export class VTagService {
  constructor(
    @InjectDataSource('default')
    private defaultDataSource: DataSource,
  ) {}

  /**
   * 创建标签
   */
  async createVTag(
    createVTagDto: CreateVTagDto,
    userId: string,
  ): Promise<VTag> {
    const vtag = this.defaultDataSource.manager.create(VTag, {
      name: createVTagDto.name,
      type: createVTagDto.type || 'custom',
      color: createVTagDto.color || '#1890ff',
      description: createVTagDto.description || '',
      sortOrder: createVTagDto.sortOrder || 0,
      isActive: 1,
      userId,
    });

    return await this.defaultDataSource.manager.save(VTag, vtag);
  }

  /**
   * 更新标签
   */
  async updateVTag(
    id: string,
    updateVTagDto: UpdateVTagDto,
    userId: string,
  ): Promise<VTag> {
    const vtag = await this.defaultDataSource.manager.findOne(VTag, {
      where: { id, userId },
    });

    if (!vtag) {
      throw new NotFoundException(`标签ID ${id} 不存在`);
    }

    // 更新字段
    if (updateVTagDto.name !== undefined) {
      vtag.name = updateVTagDto.name;
    }
    if (updateVTagDto.color !== undefined) {
      vtag.color = updateVTagDto.color;
    }
    if (updateVTagDto.description !== undefined) {
      vtag.description = updateVTagDto.description;
    }
    if (updateVTagDto.sortOrder !== undefined) {
      vtag.sortOrder = updateVTagDto.sortOrder;
    }
    if (updateVTagDto.isActive !== undefined) {
      vtag.isActive = updateVTagDto.isActive ? 1 : 0;
    }
    return await this.defaultDataSource.manager.save(VTag, vtag);
  }

  /**
   * 删除标签
   */
  async deleteVTag(id: string, userId: string): Promise<void> {
    await this.defaultDataSource.transaction(async (manager) => {
      const vtag = await manager.findOne(VTag, {
        where: { id, userId },
      });

      if (!vtag) {
        throw new NotFoundException(`标签ID ${id} 不存在`);
      }

      // 与产品确认行为一致：删除标签时级联移除所有观众关联。
      await manager.delete(ViewerToTag, { tagId: id });
      await manager.remove(VTag, vtag);
    });
  }

  /**
   * 获取标签详情
   */
  async getVTagById(id: string, userId: string): Promise<VTag> {
    const vtag = await this.defaultDataSource.manager.findOne(VTag, {
      where: { id, userId },
    });

    if (!vtag) {
      throw new NotFoundException(`标签ID ${id} 不存在`);
    }

    return vtag;
  }

  /**
   * 获取标签列表
   */
  async getVTagList(
    query: GetVTagListDto,
    userId: string,
  ): Promise<VTagListResponseDto> {
    const {
      page = 1,
      pageSize = 20,
      name,
      type,
      isActive,
      includeViewerCount = 'N',
    } = query;
    const shouldIncludeViewerCount = includeViewerCount === 'Y';
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // 构建查询条件
    const where: FindOptionsWhere<VTag> = { userId };
    if (name && name.trim() !== '') {
      where.name = Like(`%${name}%`);
    }
    if (type) {
      where.type = type;
    }
    if (isActive !== undefined) {
      where.isActive = isActive ? 1 : 0;
    }

    // 查询总数
    const totalItems = await this.defaultDataSource.manager.count(VTag, {
      where,
    });

    // 查询数据
    const vtags = await this.defaultDataSource.manager.find(VTag, {
      where,
      order: { sortOrder: 'ASC', createdAt: 'DESC' },
      skip,
      take,
    });

    // 如果需要返回观众数量，查询每个标签的观众数量
    if (shouldIncludeViewerCount && vtags.length > 0) {
      const tagIds = vtags.map((tag) => tag.id);

      // 查询每个标签的观众数量
      const viewerCounts = await this.defaultDataSource.manager
        .createQueryBuilder(ViewerToTag, 'viewerToTag')
        .select('viewerToTag.tagId', 'tagId')
        .addSelect('COUNT(viewerToTag.viewerId)', 'viewerCount')
        .where('viewerToTag.tagId IN (:...tagIds)', { tagIds })
        .groupBy('viewerToTag.tagId')
        .getRawMany<{ tagId: string; viewerCount: string }>();

      // 将观众数量映射到标签对象
      const viewerCountMap = new Map<string, number>();
      viewerCounts.forEach((item) => {
        viewerCountMap.set(item.tagId, parseInt(item.viewerCount, 10));
      });

      // 为每个标签添加观众数量属性
      vtags.forEach((tag) => {
        (tag as VTag & { viewerCount?: number }).viewerCount =
          viewerCountMap.get(tag.id) || 0;
      });
    }

    return new VTagListResponseDto({
      pageSize,
      page,
      totalItems,
      contents: vtags,
    });
  }

  /**
   * 给观众打标签（支持批量标签）
   */
  async addTagToViewer(
    addTagToViewerDto: AddTagToViewerDto,
    userId: string,
  ): Promise<ViewerToTag[]> {
    return await this.defaultDataSource.transaction(async (manager) => {
      const { viewerId, tagIds, remark } = addTagToViewerDto;

      // 检查观众是否存在
      const viewer = await manager.findOne(Viewer, {
        where: { id: viewerId },
      });

      if (!viewer) {
        throw new NotFoundException(`观众ID ${viewerId} 不存在`);
      }

      const results: ViewerToTag[] = [];

      // 处理每个标签
      for (let tagId of tagIds) {
        // 检查标签是否存在
        let vtag = await manager.findOne(VTag, {
          where: { id: tagId, userId },
        });

        if (!vtag) {
          vtag = await manager.findOne(VTag, {
            where: { name: tagId, userId },
          });
        }

        if (!vtag) {
          // 标签不存在，创建新标签
          vtag = manager.create(VTag, {
            name: tagId,
            type: 'custom',
            color: '#1890ff',
            description: '自动创建的标签',
            sortOrder: 0,
            isActive: 1,
            userId, // 使用操作人ID作为用户ID
          });
          vtag = await manager.save(VTag, vtag);
        } else if (vtag.isActive === 0) {
          // 标签存在但禁用，启用它
          vtag.isActive = 1;
          vtag = await manager.save(VTag, vtag);
        }

        tagId = vtag.id;

        // 检查是否已经打过此标签
        const existingRelation = await manager.findOne(ViewerToTag, {
          where: {
            viewerId,
            tagId,
          },
        });

        if (existingRelation) {
          // 跳过已经存在的标签，继续处理下一个
          continue;
        }

        // 创建关联
        const viewerToTag = manager.create(ViewerToTag, {
          viewerId,
          tagId,
          operatorId: userId,
          remark: remark || '',
        });

        const savedRelation = await manager.save(ViewerToTag, viewerToTag);
        results.push(savedRelation);
      }

      if (results.length === 0) {
        throw new Error('所有标签都已存在，无需重复添加');
      }

      return results;
    });
  }

  /**
   * 移除观众的标签（支持批量标签）
   */
  async removeTagFromViewer(
    removeTagFromViewerDto: RemoveTagFromViewerDto,
    userId: string,
  ): Promise<number> {
    return await this.defaultDataSource.transaction(async (manager) => {
      const { viewerId, tagIds } = removeTagFromViewerDto;

      // 检查观众是否存在
      const viewer = await manager.findOne(Viewer, {
        where: { id: viewerId },
      });

      if (!viewer) {
        throw new NotFoundException(`观众ID ${viewerId} 不存在`);
      }

      // 批量删除关联
      const deleteResult = await manager.delete(ViewerToTag, {
        viewerId: viewerId,
        tagId: In(tagIds),
        operatorId: userId,
      });

      if (deleteResult.affected === 0) {
        throw new NotFoundException('观众没有指定的标签');
      }

      return deleteResult.affected || 0;
    });
  }

  /**
   * 获取观众的标签列表
   */
  async getViewerTags(viewerId: string, userId: string): Promise<VTag[]> {
    const viewer = await this.defaultDataSource.manager.findOne(Viewer, {
      where: { id: viewerId },
    });

    if (!viewer) {
      throw new NotFoundException(`观众ID ${viewerId} 不存在`);
    }

    const viewerToTags = await this.defaultDataSource.manager.find(
      ViewerToTag,
      {
        where: { viewerId, operatorId: userId },
        relations: ['tag'],
      },
    );

    return viewerToTags.map((viewerToTag) => viewerToTag.tag);
  }

  /**
   * 根据标签获取观众列表
   */
  async getViewersByTag(
    query: GetViewersByTagDto,
    userId: string,
  ): Promise<ViewerListResponseDto> {
    const { tagId, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // 检查标签是否存在
    const vtag = await this.defaultDataSource.manager.findOne(VTag, {
      where: { id: tagId, userId },
    });

    if (!vtag) {
      throw new NotFoundException(`标签ID ${tagId} 不存在`);
    }

    // 查询关联的观众ID
    const viewerToTags = await this.defaultDataSource.manager.find(
      ViewerToTag,
      {
        where: { tagId },
        select: ['viewerId'],
        skip,
        take,
      },
    );

    const viewerIds = viewerToTags.map((item) => item.viewerId);

    if (viewerIds.length === 0) {
      return new ViewerListResponseDto({
        pageSize,
        page,
        totalItems: 0,
        contents: [],
      });
    }

    // 查询总数
    const totalItems = await this.defaultDataSource.manager.count(ViewerToTag, {
      where: { tagId },
    });

    // 查询观众详情
    const viewers = await this.defaultDataSource.manager.find(Viewer, {
      where: { id: In(viewerIds) },
      relations: ['oauthAccounts'],
    });

    // 查询观众的拉黑状态
    const viewerToUsers = await this.defaultDataSource.manager.find(
      ViewerToUser,
      {
        where: {
          viewerId: In(viewerIds),
          userId: vtag.userId,
        },
      },
    );

    // 创建 viewerId 到 isBlocked 的映射
    const blockedMap = new Map<string, boolean>();
    viewerToUsers.forEach((viewerToUser) => {
      blockedMap.set(viewerToUser.viewerId, viewerToUser.isBlocked || false);
    });

    // 转换为符合 ViewerListResponseDto 要求的格式
    const contents = viewers.map((viewer) => ({
      viewer,
      isBlocked: blockedMap.get(viewer.id) || false,
      isActivated: Boolean(
        viewer.oauthAccounts && viewer.oauthAccounts.length > 0,
      ),
    }));

    return new ViewerListResponseDto({
      pageSize,
      page,
      totalItems,
      contents,
    });
  }

  /**
   * 批量给观众打标签
   */
  async batchAddTagsToViewers(
    viewerIds: string[],
    tagId: string,
    userId: string,
  ): Promise<number> {
    return await this.defaultDataSource.transaction(async (manager) => {
      // 检查标签是否存在
      let vtag = await manager.findOne(VTag, {
        where: { id: tagId, userId },
      });

      if (!vtag) {
        throw new NotFoundException(`标签ID ${tagId} 不存在`);
      } else if (vtag.isActive === 0) {
        // 标签存在但禁用，启用它
        vtag.isActive = 1;
        vtag = await manager.save(VTag, vtag);
      }

      let successCount = 0;
      for (const viewerId of viewerIds) {
        try {
          // 检查观众是否存在
          const viewer = await manager.findOne(Viewer, {
            where: { id: viewerId },
          });

          if (!viewer) {
            continue;
          }

          // 检查是否已经打过此标签
          const existingRelation = await manager.findOne(ViewerToTag, {
            where: {
              viewerId,
              tagId,
            },
          });

          if (existingRelation) {
            continue;
          }

          // 创建关联
          const viewerToTag = manager.create(ViewerToTag, {
            viewerId,
            tagId,
            operatorId: userId,
            remark: '批量添加',
          });

          await manager.save(ViewerToTag, viewerToTag);
          successCount++;
        } catch (error) {
          // 跳过错误，继续处理下一个
          continue;
        }
      }

      return successCount;
    });
  }

  /**
   * 批量移除观众的标签
   */
  async batchRemoveTagsFromViewers(
    viewerIds: string[],
    tagId: string,
    userId: string,
  ): Promise<number> {
    return await this.defaultDataSource.transaction(async (manager) => {
      const vtag = await manager.findOne(VTag, {
        where: { id: tagId, userId },
      });
      if (!vtag) {
        throw new NotFoundException(`标签ID ${tagId} 不存在`);
      }

      let successCount = 0;
      for (const viewerId of viewerIds) {
        try {
          const viewerToTag = await manager.findOne(ViewerToTag, {
            where: {
              viewerId,
              tagId,
              operatorId: userId,
            },
          });

          if (viewerToTag) {
            await manager.remove(ViewerToTag, viewerToTag);
            successCount++;
          }
        } catch (error) {
          // 跳过错误，继续处理下一个
          continue;
        }
      }

      return successCount;
    });
  }
}
