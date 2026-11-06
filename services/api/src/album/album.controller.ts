import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Req,
  UseGuards,
  Param,
  HttpException,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult, PortResultType } from '../common/common';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import {
  ApiExtraModels,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { AlbumService } from './album.service';
import { CreateAlbumDto } from './dto/create-album.dto';
import { AlbumListResponseDto } from './dto/album-list-response.dto';
import { DeleteAlbumDto } from './dto/delete-album.dto';
import { RequestWithUser } from '../types/request';
import { CreateAlbumGroupDto } from './dto/create-album-group.dto';
import { AlbumGroupListResponseDto } from './dto/album-group-list-response.dto';
import { AlbumGroupVideosResponseDto } from './dto/album-group-videos-response.dto';
import { ListVideoParamDto } from './dto/live-video.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { ListVideoResponseDto } from './dto/list-video-response.dto';
import { AddVideosToGroupDto } from './dto/add-videos-to-group.dto';
import { RemoveVideoFromGroupDto } from './dto/remove-video-from-group.dto';
import { UpdateAlbumSettingsDto } from './dto/update-album-settings.dto';
import { MoveVideoDto } from './dto/move-video.dto';

@ApiTags('视频专辑')
@ApiExtraModels(
  CreateAlbumDto,
  AlbumListResponseDto,
  DeleteAlbumDto,
  CreateAlbumGroupDto,
  AlbumGroupListResponseDto,
  AlbumGroupVideosResponseDto,
  ListVideoParamDto,
  ListVideoResponseDto,
  AddVideosToGroupDto,
  RemoveVideoFromGroupDto,
  UpdateAlbumSettingsDto,
)
@Controller('album')
export class AlbumController {
  constructor(private readonly albumService: AlbumService) {}

  @Post('create')
  @ApiOperation({
    summary: '创建专辑',
    description: '创建专辑',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async create(
    @Body() createAlbumDto: CreateAlbumDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.albumService.createAlbum(
      req.user.userid,
      createAlbumDto.title,
    );
  }

  @Get('list')
  @ApiOperation({
    summary: '获取用户专辑列表',
    description: '获取用户专辑列表',
  })
  @ApiPortResult(AlbumListResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getUserAlbums(@Req() req: RequestWithUser) {
    const albums = await this.albumService.getUserAlbums(req.user.userid);
    return portResult.success('获取专辑列表成功', { albums });
  }

  @Get('share/:albumId')
  @ApiOperation({
    summary: '获取公开专辑分享内容',
    description: '无需管理端登录，按随机专辑 ID 返回专辑、分组和视频展示信息',
  })
  @ApiParam({ name: 'albumId', description: '专辑ID' })
  @ApiPortResult()
  async getPublicAlbumShare(@Param('albumId') albumId: string) {
    return await this.albumService.getPublicAlbumShare(albumId);
  }

  @Delete(':albumId')
  @ApiOperation({
    summary: '删除专辑',
    description: '根据专辑ID删除专辑',
  })
  @ApiParam({
    name: 'albumId',
    description: '专辑ID',
    example: 'abc123def456',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async deleteAlbum(
    @Param('albumId') albumId: string,
    @Req() req: RequestWithUser,
  ) {
    return await this.albumService.deleteAlbum(req.user.userid, albumId);
  }

  /**
   * 新建专辑分组
   * POST /v3/video/album/create-group
   */
  @Post('create-group')
  @ApiOperation({
    summary: '新建专辑分组',
    description: '根据专辑ID新建专辑分组',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async createGroup(
    @Body() createAlbumGroupDto: CreateAlbumGroupDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      // 模拟获取当前用户ID (实际项目中应该从认证信息中获取)
      const userId = req.user.userid;

      const albumGroup = await this.albumService.createGroup({
        userId,
        albumId: createAlbumGroupDto.albumId,
        title: createAlbumGroupDto.title,
      });

      return portResult.success('创建专辑分组成功', { albumGroup });
    } catch (error) {
      throw new HttpException(
        '创建专辑分组失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 获取专辑分组列表
   * GET /v3/video/album/:albumId/groups
   */
  @Get(':albumId/groups')
  @ApiOperation({
    summary: '获取专辑分组列表',
    description: '根据专辑ID获取分组列表',
  })
  @ApiParam({
    name: 'albumId',
    description: '专辑ID',
    example: 'abc123def456',
  })
  @ApiPortResult(AlbumGroupListResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getAlbumGroups(
    @Param('albumId') albumId: string,
    @Req() req: RequestWithUser,
  ) {
    try {
      return await this.albumService.getGroupsByAlbumId(
        albumId,
        req.user.userid,
      );
    } catch (error) {
      throw new HttpException(
        '获取专辑分组列表失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':groupId/videos')
  @ApiOperation({
    summary: '获取专辑分组视频列表',
    description: '根据分组ID获取分组视频列表',
  })
  @ApiParam({
    name: 'groupId',
    description: '分组ID',
    example: 1,
  })
  @ApiPortResult(AlbumGroupVideosResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getAlbumGroupVideos(
    @Param('groupId') groupId: number,
    @Req() req: RequestWithUser,
  ) {
    const videos = await this.albumService.getVideosByGroupId({
      groupId,
      userId: req.user.userid,
    });
    return portResult.success('获取专辑分组视频列表成功', { videos });
  }

  /**
   * 获取可添加到分组的视频列表
   * GET /v3/video/album/list-video
   */
  @Get('list-video')
  @ApiOperation({
    summary: '获取可添加到分组的视频列表',
    description: '获取可添加到分组的视频列表',
  })
  @ApiPortResult(ListVideoResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async listVideo(
    @Query() query: ListVideoParamDto,
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<PaginationDto<unknown>>> {
    return await this.albumService.listVideo({
      userId: req.user.userid,
      childUserid: req.user.childuserid,
      query,
    });
  }

  /**
   * 批量添加视频到分组
   * POST /v3/video/album/add-videos
   */
  @Post('add-videos')
  @ApiOperation({
    summary: '给专辑分组添加视频',
    description: '给专辑分组添加视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async addVideos(
    @Body() addVideosDto: AddVideosToGroupDto,
  ): Promise<PortResultType<void>> {
    return await this.albumService.addVideosToGroup(addVideosDto);
  }

  /**
   * 删除专辑分组
   * DELETE /v3/video/album/group/:groupId
   */
  @Delete('group/:groupId')
  @ApiOperation({
    summary: '删除专辑分组',
    description: '根据分组ID删除专辑分组',
  })
  @ApiParam({
    name: 'groupId',
    description: '分组ID',
    example: 1,
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async deleteGroup(
    @Param('groupId') groupId: number,
    @Req() req: RequestWithUser,
  ) {
    await this.albumService.deleteGroup({
      groupId,
      userId: req.user.userid,
    });
    return portResult.success('删除专辑分组成功');
  }

  /**
   * 从专辑分组中移除视频
   * POST /v3/video/album/remove-video
   */
  @Post('remove-video')
  @ApiOperation({
    summary: '从专辑分组中移除视频',
    description: '从指定的专辑分组中移除指定的视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async removeVideo(@Body() removeVideoDto: RemoveVideoFromGroupDto) {
    return await this.albumService.removeVideoFromGroup(removeVideoDto);
  }

  /**
   * 修改专辑设置
   * POST /v3/video/album/update
   */
  @Post('update')
  @ApiOperation({
    summary: '修改专辑设置',
    description: '修改专辑的基本信息和扩展设置',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async updateAlbumSettings(
    @Body() updateAlbumSettingsDto: UpdateAlbumSettingsDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.albumService.updateAlbumSettings(
      req.user.userid,
      updateAlbumSettingsDto,
    );
  }

  @Post('move-video')
  @ApiOperation({
    summary: '移动视频',
    description: '移动视频，修改视频的排序或分组',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async moveVideo(@Req() req: RequestWithUser, @Body() body: MoveVideoDto) {
    return this.albumService.moveVideo(req.user.userid, body);
  }
}
