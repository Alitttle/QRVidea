import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiSecurity,
  ApiParam,
  ApiExtraModels,
} from '@nestjs/swagger';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { VTagService } from './vtag.service';
import { CreateVTagDto } from './dto/create-vtag.dto';
import { UpdateVTagDto } from './dto/update-vtag.dto';
import { GetVTagListDto } from './dto/get-vtag-list.dto';
import { VTagListResponseDto } from './dto/vtag-list-response.dto';
import { AddTagToViewerDto } from './dto/add-tag-to-viewer.dto';
import { RemoveTagFromViewerDto } from './dto/remove-tag-from-viewer.dto';
import { GetViewersByTagDto } from './dto/get-viewers-by-tag.dto';
import { BatchAddTagsToViewersDto } from './dto/batch-add-tags-to-viewers.dto';
import { BatchRemoveTagsFromViewersDto } from './dto/batch-remove-tags-from-viewers.dto';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';
import { VTag } from './entity/vtag.entity';
import { ViewerToTag } from './entity/viewer-to-tag.entity';
import { ViewerListResponseDto } from './dto/viewer-list-response.dto';
import { ViewerTagsResponseDto } from './dto/viewer-tags-response.dto';
import { RequestWithUser } from '../types/request';

@ApiTags('观众标签管理')
@Controller('vtag')
@ApiExtraModels(
  VTag,
  ViewerToTag,
  VTagListResponseDto,
  GetVTagListDto,
  CreateVTagDto,
  UpdateVTagDto,
  AddTagToViewerDto,
  RemoveTagFromViewerDto,
  GetViewersByTagDto,
  BatchAddTagsToViewersDto,
  BatchRemoveTagsFromViewersDto,
  ViewerListResponseDto,
  ViewerTagsResponseDto,
)
export class VTagController {
  constructor(private readonly vtagService: VTagService) {}

  @Post('create')
  @ApiOperation({
    summary: '创建标签',
    description: '创建新的观众标签',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(VTag)
  async createVTag(
    @Body() createVTagDto: CreateVTagDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.vtagService.createVTag(
        createVTagDto,
        req.user.userid,
      );
      return portResult.success('创建标签成功', result);
    } catch (error) {
      const message = error instanceof Error ? error.message : '创建标签失败';
      return portResult.error(message);
    }
  }

  @Post('update/:id')
  @ApiOperation({
    summary: '更新标签',
    description: '更新标签信息',
  })
  @ApiParam({ name: 'id', description: '标签ID' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(VTag)
  async updateVTag(
    @Param('id') id: string,
    @Body() updateVTagDto: UpdateVTagDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.vtagService.updateVTag(
        id,
        updateVTagDto,
        req.user.userid,
      );
      return portResult.success('更新标签成功', result);
    } catch (error) {
      const message = error instanceof Error ? error.message : '更新标签失败';
      return portResult.error(message);
    }
  }

  @Post('delete/:id')
  @ApiOperation({
    summary: '删除标签',
    description: '删除当前账号的标签，并同时移除该标签与观众的关联',
  })
  @ApiParam({ name: 'id', description: '标签ID' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async deleteVTag(
    @Param('id') id: string,
    @Req() req: RequestWithUser,
  ) {
    try {
      await this.vtagService.deleteVTag(id, req.user.userid);
      return portResult.success('删除标签成功');
    } catch (error) {
      const message = error instanceof Error ? error.message : '删除标签失败';
      return portResult.error(message);
    }
  }

  @Get('list')
  @ApiOperation({
    summary: '获取标签列表',
    description: '获取标签列表，支持分页和搜索',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(VTagListResponseDto)
  async getVTagList(
    @Query() query: GetVTagListDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.vtagService.getVTagList(query, req.user.userid);
      return portResult.success('获取标签列表成功', result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '获取标签列表失败';
      return portResult.error(message);
    }
  }

  @Get(':id/get')
  @ApiOperation({
    summary: '获取标签详情',
    description: '根据ID获取标签详情',
  })
  @ApiParam({ name: 'id', description: '标签ID' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult(VTag)
  async getVTagById(
    @Param('id') id: string,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.vtagService.getVTagById(
        id,
        req.user.userid,
      );
      return portResult.success('获取标签详情成功', result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '获取标签详情失败';
      return portResult.error(message);
    }
  }

  @Post('add-to-viewer')
  @ApiOperation({
    summary: '给观众打标签',
    description: '给指定观众添加一个或多个标签',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async addTagToViewer(
    @Body() addTagToViewerDto: AddTagToViewerDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.vtagService.addTagToViewer(
        addTagToViewerDto,
        req.user.userid,
      );
      return portResult.success('给观众打标签成功', {
        addedCount: result.length,
        addedTags: result,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '给观众打标签失败';
      return portResult.error(message);
    }
  }

  @Post('remove-from-viewer')
  @ApiOperation({
    summary: '移除观众的标签',
    description: '移除指定观众的一个或多个标签',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async removeTagFromViewer(
    @Body() removeTagFromViewerDto: RemoveTagFromViewerDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const removedCount = await this.vtagService.removeTagFromViewer(
        removeTagFromViewerDto,
        req.user.userid,
      );
      return portResult.success('移除观众标签成功', {
        removedCount,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '移除观众标签失败';
      return portResult.error(message);
    }
  }

  @Get('viewer/:viewerId/tags')
  @ApiOperation({
    summary: '获取观众的标签列表',
    description: '获取指定观众的所有标签',
  })
  @ApiParam({ name: 'viewerId', description: '观众ID' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult(ViewerTagsResponseDto)
  async getViewerTags(
    @Param('viewerId') viewerId: string,
    @Req() req: RequestWithUser,
  ) {
    try {
      const tags = await this.vtagService.getViewerTags(
        viewerId,
        req.user.userid,
      );
      const result = new ViewerTagsResponseDto(tags);
      return portResult.success('获取观众标签列表成功', result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '获取观众标签列表失败';
      return portResult.error(message);
    }
  }

  @Get('viewers-by-tag')
  @ApiOperation({
    summary: '根据标签获取观众列表',
    description: '根据标签ID获取拥有该标签的观众列表',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(ViewerListResponseDto)
  async getViewersByTag(
    @Query() query: GetViewersByTagDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.vtagService.getViewersByTag(
        query,
        req.user.userid,
      );
      return portResult.success('根据标签获取观众列表成功', result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '根据标签获取观众列表失败';
      return portResult.error(message);
    }
  }

  @Post('batch-add-to-viewers')
  @ApiOperation({
    summary: '批量给观众打标签',
    description: '批量给多个观众添加同一个标签',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async batchAddTagsToViewers(
    @Body() batchAddTagsToViewersDto: BatchAddTagsToViewersDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const { viewerIds, tagId } = batchAddTagsToViewersDto;
      const userId = req.user.userid;

      const successCount = await this.vtagService.batchAddTagsToViewers(
        viewerIds,
        tagId,
        userId,
      );
      return portResult.success('批量打标签成功', { successCount });
    } catch (error) {
      const message = error instanceof Error ? error.message : '批量打标签失败';
      return portResult.error(message);
    }
  }

  @Post('batch-remove-from-viewers')
  @ApiOperation({
    summary: '批量移除观众的标签',
    description: '批量移除多个观众的同一个标签',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async batchRemoveTagsFromViewers(
    @Body() batchRemoveTagsFromViewersDto: BatchRemoveTagsFromViewersDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const { viewerIds, tagId } = batchRemoveTagsFromViewersDto;

      const successCount = await this.vtagService.batchRemoveTagsFromViewers(
        viewerIds,
        tagId,
        req.user.userid,
      );
      return portResult.success('批量移除标签成功', { successCount });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '批量移除标签失败';
      return portResult.error(message);
    }
  }
}
