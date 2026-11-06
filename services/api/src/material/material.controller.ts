import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Query,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { MaterialService } from './material.service';
import { MaterialTagService } from './material-tag.service';
import { VideoService } from '../video/video.service';
import { MaterialType } from './entity/material.entity';
import {
  UploadMaterialDto,
  GetMaterialListDto,
  GetGroupListDto,
  CreateMaterialGroupDto,
  UpdateMaterialGroupDto,
  MoveMaterialDto,
  DeleteMaterialDto,
  UpdateMaterialDto,
  UploadMaterialSuccessDto,
  UploadMaterialFailDto,
  CancelMaterialUploadDto,
  UploadMaterialHeartBeatDto,
  MaterialListResponseDto,
  MaterialResponseDto,
  ReplaceMaterialSuccessDto,
  ReplaceMaterialCancelDto,
} from './dto/material.dto';
import {
  CreateMaterialTagDto,
  UpdateMaterialTagDto,
  GetMaterialTagListDto,
  AddTagToMaterialDto,
  RemoveTagFromMaterialDto,
  GetMaterialsByTagDto,
  BatchAddTagsToMaterialsDto,
  BatchRemoveTagsFromMaterialsDto,
} from './dto/material-tag.dto';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import {
  ApiTags,
  ApiOperation,
  ApiSecurity,
  ApiParam,
  ApiExtraModels,
} from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult, PortResultType } from 'src/common/common';
import { VideoPoolStatus } from 'src/common/type';

@Controller('material')
@ApiTags('素材库')
@ApiExtraModels(
  UploadMaterialDto,
  GetMaterialListDto,
  GetGroupListDto,
  CreateMaterialGroupDto,
  UpdateMaterialGroupDto,
  MoveMaterialDto,
  DeleteMaterialDto,
  UpdateMaterialDto,
  UploadMaterialSuccessDto,
  UploadMaterialFailDto,
  CancelMaterialUploadDto,
  UploadMaterialHeartBeatDto,
  CreateMaterialTagDto,
  UpdateMaterialTagDto,
  GetMaterialTagListDto,
  AddTagToMaterialDto,
  RemoveTagFromMaterialDto,
  GetMaterialsByTagDto,
  BatchAddTagsToMaterialsDto,
  BatchRemoveTagsFromMaterialsDto,
)
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class MaterialController {
  constructor(
    private readonly materialService: MaterialService,
    private readonly videoService: VideoService,
    private readonly materialTagService: MaterialTagService,
  ) {}

  @Post('upload')
  @ApiOperation({
    summary: '上传素材',
    description: '上传音频、图片、PDF等素材（视频通过视频上传接口）',
  })
  @ApiPortResult()
  async uploadMaterial(
    @Req() req: RequestWithUser,
    @Body() body: UploadMaterialDto,
  ) {
    const ip =
      req.headers['cdn-src-ip'] ||
      req.headers['x-forwarded-for'] ||
      req.socket.remoteAddress ||
      '';
    return await this.materialService.uploadMaterial({
      user: req.user,
      body,
      ip: Array.isArray(ip) ? ip[0] : ip,
    });
  }

  @Post('upload-success')
  @ApiOperation({
    summary: '上传素材成功',
    description: '前端上传到OSS成功后调用此接口',
  })
  @ApiPortResult()
  async uploadMaterialSuccess(
    @Req() req: RequestWithUser,
    @Body() body: UploadMaterialSuccessDto,
  ) {
    return await this.materialService.uploadMaterialSuccess(
      req.user.userid,
      body,
    );
  }

  @Post('upload-fail')
  @ApiOperation({
    summary: '上传素材失败',
    description: '前端上传到OSS失败后调用此接口',
  })
  @ApiPortResult()
  async uploadMaterialFail(
    @Req() req: RequestWithUser,
    @Body() body: UploadMaterialFailDto,
  ) {
    return await this.materialService.uploadMaterialFail(req.user.userid, body);
  }

  @Post('cancel-upload')
  @ApiOperation({
    summary: '取消上传素材',
    description: '取消正在上传的素材',
  })
  @ApiPortResult()
  async cancelMaterialUpload(
    @Req() req: RequestWithUser,
    @Body() body: CancelMaterialUploadDto,
  ) {
    return await this.materialService.cancelMaterialUpload(
      req.user.userid,
      body,
    );
  }

  @Post('upload-heartbeat')
  @ApiOperation({
    summary: '上传素材心跳',
    description: '前端上传过程中定期发送心跳',
  })
  @ApiPortResult()
  async uploadMaterialHeartBeat(
    @Req() req: RequestWithUser,
    @Body() body: UploadMaterialHeartBeatDto,
  ) {
    return await this.materialService.uploadMaterialHeartBeat(
      req.user.userid,
      body,
    );
  }

  @Get('list')
  @ApiOperation({
    summary: '获取素材列表',
    description: '分页获取素材列表',
  })
  @ApiPortResult()
  async getMaterialList(
    @Req() req: RequestWithUser,
    @Query() query: GetMaterialListDto,
  ): Promise<PortResultType<MaterialListResponseDto>> {
    const { type, groupId, page = 1, pageSize = 20, keyword } = query;
    if (type === MaterialType.VIDEO && groupId === undefined) {
      const videoList = await this.videoService.getVideoList(
        req.user.ccUserId,
        {
          page,
          size: pageSize,
          keyword,
          searchType: 'title',
        },
        req.user.childuserid,
      );
      const tagsAndGroupIdMap =
        await this.materialService.getTagsAndGroupIdByVideoPoolId(
          videoList.data?.list?.map((item) => item.video_pool_id) ?? [],
          req.user.userid,
        );
      const result: MaterialListResponseDto = {
        list: (videoList.data?.list ?? []).map(
          (item): MaterialResponseDto => ({
            materialId: item.video_pool_id,
            userid: item.userid ?? '',
            type: MaterialType.VIDEO,
            title: item.title,
            originalFilename: item.title ?? '',
            fileSize: Number(item.size) || 0,
            fileUrl: '',
            videoPoolId: item.video_pool_id,
            firstImage: item.ext?.first_image,
            describ: item.describ || item.ext?.intro,
            ptime:
              item.ptime != null ? new Date(Number(item.ptime)) : undefined,
            lmodify:
              item.lmodify != null ? new Date(Number(item.lmodify)) : undefined,
            status:
              item.status === VideoPoolStatus.PUBLISHED ||
              item.status === VideoPoolStatus.AUTO_PUBLISHED
                ? 'success'
                : 'preuploading',
            tags: tagsAndGroupIdMap.get(item.video_pool_id)?.tags ?? [],
            group_id:
              tagsAndGroupIdMap.get(item.video_pool_id)?.groupId ?? null,
            resolution: item.ext?.resolution ?? '',
            // D1：视频分享走安全视频观看链接，素材库不再下发分享链接
            shareUrl: '',
          }),
        ),
        total: videoList.data?.total ?? 0,
        page,
        pageSize,
      };
      return portResult.success('', result);
    }
    const result = await this.materialService.getMaterialList(
      req.user.userid,
      query,
    );
    const userId = req.user.userid;
    const videoPoolIds = result.list
      .filter((m) => m.type === MaterialType.VIDEO && m.videoPoolId)
      .map((m) => m.videoPoolId!);
    if (videoPoolIds.length > 0) {
      const videoExtMap = await this.videoService.getVideoExtBatch(
        userId,
        videoPoolIds,
      );
      result.list = result.list.map((item) => {
        if (item.type === MaterialType.VIDEO && item.videoPoolId) {
          const ext = videoExtMap.get(item.videoPoolId);
          return {
            ...item,
            firstImage: ext?.first_image || '',
            resolution: ext?.resolution || '',
          };
        }
        return item;
      });
    }
    return portResult.success('', result);
  }

  // ----- 素材标签 -----
  @Post('tag')
  @ApiOperation({ summary: '创建素材标签', description: '创建新的素材标签' })
  @ApiPortResult()
  async createMaterialTag(
    @Req() req: RequestWithUser,
    @Body() body: CreateMaterialTagDto,
  ) {
    const result = await this.materialTagService.createMaterialTag(
      body,
      req.user.userid,
    );
    return result.success
      ? portResult.success(result.message ?? '', result.data)
      : portResult.error(result.message ?? '创建失败');
  }

  @Put('tag/:tagId')
  @ApiOperation({ summary: '更新素材标签', description: '更新标签名称、颜色' })
  @ApiParam({ name: 'tagId', description: '标签ID' })
  @ApiPortResult()
  async updateMaterialTag(
    @Req() req: RequestWithUser,
    @Param('tagId') tagId: string,
    @Body() body: UpdateMaterialTagDto,
  ) {
    const result = await this.materialTagService.updateMaterialTag(
      tagId,
      body,
      req.user.userid,
    );
    return result.success
      ? portResult.success(result.message ?? '', result.data)
      : portResult.error(result.message ?? '更新失败');
  }

  @Delete('tag/:tagId')
  @ApiOperation({
    summary: '删除素材标签',
    description: '删除标签（若有关联素材则无法删除）',
  })
  @ApiParam({ name: 'tagId', description: '标签ID' })
  @ApiPortResult()
  async deleteMaterialTag(
    @Req() req: RequestWithUser,
    @Param('tagId') tagId: string,
  ) {
    const result = await this.materialTagService.deleteMaterialTag(
      tagId,
      req.user.userid,
    );
    return result.success
      ? portResult.success(result.message ?? '')
      : portResult.error(result.message ?? '删除失败');
  }

  @Get('tag/list')
  @ApiOperation({
    summary: '获取素材标签列表',
    description: '分页获取素材标签，支持按名称搜索、可选返回关联素材数',
  })
  @ApiPortResult()
  async getMaterialTagList(
    @Req() req: RequestWithUser,
    @Query() query: GetMaterialTagListDto,
  ) {
    const result = await this.materialTagService.getMaterialTagList(
      query,
      req.user.userid,
    );
    return portResult.success('', result);
  }

  @Get('tag/materials-by-tag')
  @ApiOperation({
    summary: '根据标签获取素材列表',
    description: '根据标签ID分页获取拥有该标签的素材',
  })
  @ApiPortResult()
  async getMaterialsByTag(
    @Req() req: RequestWithUser,
    @Query() query: GetMaterialsByTagDto,
  ) {
    const result = await this.materialTagService.getMaterialsByTag(
      query,
      req.user.userid,
    );
    if ('success' in result && result.success === false) {
      return portResult.error(result.message ?? '标签不存在');
    }
    return portResult.success('', result);
  }

  @Get('tag/:tagId')
  @ApiOperation({
    summary: '获取素材标签详情',
    description: '根据标签ID获取标签详情',
  })
  @ApiParam({ name: 'tagId', description: '标签ID' })
  @ApiPortResult()
  async getMaterialTagById(
    @Req() req: RequestWithUser,
    @Param('tagId') tagId: string,
  ) {
    const result = await this.materialTagService.getMaterialTagById(
      tagId,
      req.user.userid,
    );
    return result.success
      ? portResult.success('', result.data)
      : portResult.error(result.message ?? '标签不存在');
  }

  @Post('tag/add-to-material')
  @ApiOperation({
    summary: '给素材打标签',
    description: '给指定素材添加一个或多个标签',
  })
  @ApiPortResult()
  async addTagToMaterial(
    @Req() req: RequestWithUser,
    @Body() body: AddTagToMaterialDto,
  ) {
    const result = await this.materialTagService.addTagToMaterial(
      body,
      req.user.userid,
    );
    return result.success
      ? portResult.success(result.message ?? '', result.data)
      : portResult.error(result.message ?? '打标签失败');
  }

  @Post('tag/remove-from-material')
  @ApiOperation({
    summary: '移除素材的标签',
    description: '移除指定素材的一个或多个标签',
  })
  @ApiPortResult()
  async removeTagFromMaterial(
    @Req() req: RequestWithUser,
    @Body() body: RemoveTagFromMaterialDto,
  ) {
    const result = await this.materialTagService.removeTagFromMaterial(
      body,
      req.user.userid,
    );
    return result.success
      ? portResult.success(result.message ?? '', result.data)
      : portResult.error(result.message ?? '移除失败');
  }

  @Get(':materialId/tags')
  @ApiOperation({
    summary: '获取素材的标签列表',
    description: '获取指定素材的所有标签',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async getMaterialTags(
    @Req() req: RequestWithUser,
    @Param('materialId') materialId: string,
  ) {
    const result = await this.materialTagService.getMaterialTags(
      materialId,
      req.user.userid,
    );
    return result.success
      ? portResult.success('', result.data)
      : portResult.error(result.message ?? '获取失败');
  }

  @Post('tag/batch-remove-from-materials')
  @ApiOperation({
    summary: '批量移除素材的标签',
    description: '批量移除多个素材的同一个标签',
  })
  @ApiPortResult()
  async batchRemoveTagsFromMaterials(
    @Req() req: RequestWithUser,
    @Body() body: BatchRemoveTagsFromMaterialsDto,
  ) {
    const result = await this.materialTagService.batchRemoveTagsFromMaterials(
      body.materialIds,
      body.tagId,
    );
    return result.success
      ? portResult.success(result.message ?? '', result.data)
      : portResult.error(result.message ?? '批量移除失败');
  }

  @Get(':materialId')
  @ApiOperation({
    summary: '获取素材详情',
    description: '根据素材ID获取素材详情',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async getMaterialById(
    @Req() req: RequestWithUser,
    @Param('materialId') materialId: string,
  ) {
    return await this.materialService.getMaterialById(
      materialId,
      req.user.userid,
    );
  }

  @Put(':materialId')
  @ApiOperation({
    summary: '更新素材信息',
    description: '更新素材的标题、标签、描述等信息',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async updateMaterial(
    @Req() req: RequestWithUser,
    @Param('materialId') materialId: string,
    @Body() body: UpdateMaterialDto,
  ) {
    return await this.materialService.updateMaterial(
      materialId,
      req.user.userid,
      body,
    );
  }

  @Post('batch-delete')
  @ApiOperation({
    summary: '批量删除素材',
    description: '批量删除素材（软删除）',
  })
  @ApiPortResult()
  async deleteMaterial(
    @Req() req: RequestWithUser,
    @Body() body: DeleteMaterialDto,
  ) {
    return await this.materialService.deleteMaterial(req.user.userid, body);
  }

  @Post(':materialId/replace')
  @ApiOperation({
    summary: '获取素材替换上传凭证',
    description:
      '仅支持 pdf/audio/image；返回指向该素材临时 key 的上传凭证，覆盖成功后链接与二维码不变',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async getMaterialReplaceCredential(
    @Req() req: RequestWithUser,
    @Param('materialId') materialId: string,
  ) {
    return await this.materialService.getMaterialReplaceCredential(
      materialId,
      req.user.ccUserId,
    );
  }

  @Post(':materialId/replace-success')
  @ApiOperation({
    summary: '素材替换成功上报',
    description:
      '校验临时对象后将新文件覆盖到素材原 OSS key（链接不变），更新素材信息并写审计',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async replaceMaterialSuccess(
    @Req() req: RequestWithUser,
    @Param('materialId') materialId: string,
    @Body() body: ReplaceMaterialSuccessDto,
  ) {
    const ip =
      req.headers['cdn-src-ip'] ||
      req.headers['x-forwarded-for'] ||
      req.socket.remoteAddress ||
      '';
    return await this.materialService.replaceMaterialSuccess(
      materialId,
      req.user.ccUserId,
      body,
      {
        operator: req.user.childuserid,
        ip: Array.isArray(ip) ? ip[0] : ip,
      },
    );
  }

  @Post(':materialId/replace-cancel')
  @ApiOperation({
    summary: '取消素材替换',
    description: '清理已直传的替换临时对象',
  })
  @ApiParam({ name: 'materialId', description: '素材ID' })
  @ApiPortResult()
  async replaceMaterialCancel(
    @Req() req: RequestWithUser,
    @Param('materialId') materialId: string,
    @Body() body: ReplaceMaterialCancelDto,
  ) {
    return await this.materialService.replaceMaterialCancel(
      materialId,
      req.user.ccUserId,
      body,
    );
  }

  @Post('group')
  @ApiOperation({
    summary: '创建分组',
    description: '创建素材分组',
  })
  @ApiPortResult()
  async createGroup(
    @Req() req: RequestWithUser,
    @Body() body: CreateMaterialGroupDto,
  ) {
    return await this.materialService.createGroup(req.user.userid, body);
  }

  @Get('group/list')
  @ApiOperation({
    summary: '获取分组列表',
    description: '获取用户的所有分组列表',
  })
  @ApiPortResult()
  async getGroupList(
    @Req() req: RequestWithUser,
    @Query() query: GetGroupListDto,
  ) {
    const result = await this.materialService.getGroupList(
      req.user.userid,
      query.type,
      query.parentId,
      query.status,
    );
    return portResult.success('', result);
  }

  @Put('group/:groupId')
  @ApiOperation({
    summary: '更新分组',
    description: '更新分组名称和排序',
  })
  @ApiParam({ name: 'groupId', description: '分组ID' })
  @ApiPortResult()
  async updateGroup(
    @Req() req: RequestWithUser,
    @Param('groupId') groupId: string,
    @Body() body: UpdateMaterialGroupDto,
  ) {
    return await this.materialService.updateGroup(
      parseInt(groupId, 10),
      req.user.userid,
      body,
    );
  }

  @Delete('group/:groupId')
  @ApiOperation({
    summary: '删除分组',
    description: '删除分组（分组下的素材将变为未分组）',
  })
  @ApiParam({ name: 'groupId', description: '分组ID' })
  @ApiPortResult()
  async deleteGroup(
    @Req() req: RequestWithUser,
    @Param('groupId') groupId: string,
  ) {
    return await this.materialService.deleteGroup(
      parseInt(groupId, 10),
      req.user.userid,
    );
  }

  @Post('move')
  @ApiOperation({
    summary: '移动素材到分组',
    description: '将素材移动到指定分组',
  })
  @ApiPortResult()
  async moveMaterialToGroup(
    @Req() req: RequestWithUser,
    @Body() body: MoveMaterialDto,
  ) {
    return await this.materialService.moveMaterialToGroup(
      req.user.userid,
      body,
    );
  }
}
