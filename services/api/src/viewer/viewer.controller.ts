import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
  NotFoundException,
  Res,
} from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { GetViewerListDto } from './dto/get-viewer-list.dto';
import { ViewerListResponseDto } from './dto/viewer-list-response.dto';
import { GetViewerByIdDto } from './dto/get-viewer-by-id.dto';
import { ViewerResponseDto } from './dto/viewer-response.dto';
import { ViewerOAuthResponseDto } from './dto/viewer-oauth-response.dto';
import { BlockViewerDto } from './dto/block-viewer.dto';
import { LikeVideoDto } from './dto/like-video.dto';
import { GetLikedVideosDto } from './dto/get-liked-videos.dto';
import { CreateViewerDto } from './dto/create-viewer.dto';
import { UpdateViewerDto } from './dto/update-viewer.dto';
import { RemoveViewerDto } from './dto/remove-viewer.dto';
import { ViewerService } from './viewer.service';
import { ViewerVideoLikeService } from './viewer-video-like.service';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';
import { isChildAccount } from '../user-children/sub-account-feature-acl';
import {
  REAL_NAME_ONLY_MAIN_ACCOUNT_MSG,
  REAL_NAME_ONLY_MAIN_EXPORT_MSG,
} from './viewer-real-name.helper';
import { Response } from 'express';
import { RequestWithUser, ViewerForToken } from '../types/request';

@ApiTags('观众管理')
@Controller('viewer')
@ApiExtraModels(
  ViewerListResponseDto,
  GetViewerListDto,
  ViewerResponseDto,
  ViewerOAuthResponseDto,
  GetViewerByIdDto,
  BlockViewerDto,
  LikeVideoDto,
  GetLikedVideosDto,
  CreateViewerDto,
  UpdateViewerDto,
  RemoveViewerDto,
)
export class ViewerController {
  constructor(
    private readonly viewerService: ViewerService,
    private readonly viewerVideoLikeService: ViewerVideoLikeService,
  ) {}

  @Get('list')
  @ApiOperation({
    summary: '获取观众列表',
    description: '管理员获取观众列表，支持分页和昵称搜索',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(ViewerListResponseDto)
  async getViewerList(
    @Query() query: GetViewerListDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.viewerService.getViewerList(
        query,
        req.user.userid,
      );
      return portResult.success('获取观众列表成功', result);
    } catch (error) {
      console.error(
        'getViewerList failed:',
        error instanceof Error ? error.stack || error.message : error,
      );
      return portResult.error('获取观众列表失败');
    }
  }

  @Get('info')
  @ApiOperation({
    summary: '获取观众信息',
    description: '管理员根据观众ID获取观众详细信息',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult(ViewerResponseDto)
  async getViewerInfo(
    @Query() query: GetViewerByIdDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.viewerService.getViewerById(
        query.viewerId,
        req.user.userid,
      );
      return portResult.success('获取观众信息成功', result);
    } catch (error) {
      console.log(error);
      if (error instanceof NotFoundException) {
        return portResult.fail('观众不存在');
      }
      return portResult.error('获取观众信息失败');
    }
  }

  @Post('create')
  @ApiOperation({
    summary: '新增单个观众',
    description: '管理员新增单个观众并关联到当前用户',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  async createViewer(
    @Body() body: CreateViewerDto,
    @Req() req: RequestWithUser,
  ) {
    // ValidationPipe transform 后 realName 已 trim；非空才拦子账号
    if (body.realName && isChildAccount(req.user)) {
      return portResult.fail(REAL_NAME_ONLY_MAIN_ACCOUNT_MSG);
    }
    return await this.viewerService.createViewer(body, req.user.userid);
  }

  @Post('update')
  @ApiOperation({
    summary: '更新观众用户姓名',
    description: '仅主账号可更新当前账号下观众的用户姓名',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  async updateViewer(
    @Body() body: UpdateViewerDto,
    @Req() req: RequestWithUser,
  ) {
    if (isChildAccount(req.user)) {
      return portResult.fail(REAL_NAME_ONLY_MAIN_ACCOUNT_MSG);
    }
    return await this.viewerService.updateViewerRealName(body, req.user.userid);
  }

  @Get('export')
  @ApiOperation({
    summary: '导出观众列表 CSV',
    description:
      '按当前列表筛选条件流式导出全部结果（手机号/昵称/用户姓名/标签），仅主账号可用',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  async exportViewers(
    @Query() query: GetViewerListDto,
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ) {
    if (isChildAccount(req.user)) {
      return res.json(portResult.fail(REAL_NAME_ONLY_MAIN_EXPORT_MSG));
    }
    const filename = this.viewerService.getViewerListExportFilename();
    const encoded = encodeURIComponent(filename);
    try {
      await this.viewerService.exportViewerListCsv(
        query,
        req.user.userid,
        res,
        () => {
          // DB stream 已打开成功后再写头，失败仍可返回 500 JSON
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader(
            'Content-Disposition',
            `attachment; filename*=UTF-8''${encoded}`,
          );
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const code = (error as NodeJS.ErrnoException).code;
      // 客户端断开：pipeline 抛 ERR_STREAM_PREMATURE_CLOSE，不当失败日志
      if (code === 'ERR_STREAM_PREMATURE_CLOSE') {
        return;
      }
      if (!res.headersSent) {
        res.status(500).json(portResult.error(error.message || '导出失败'));
      } else {
        res.destroy(error);
      }
    }
  }

  @Post('remove')
  @ApiOperation({
    summary: '移除单个观众',
    description: '管理员从当前用户列表中移除单个观众',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  async removeViewer(
    @Body() body: RemoveViewerDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.viewerService.removeViewer(
      body.viewerId,
      req.user.userid,
    );
  }

  @Post('block')
  @ApiOperation({
    summary: '批量拉黑观众',
    description: '管理员批量拉黑观众，拉黑后观众无法访问该用户的专栏',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  async blockViewer(@Body() body: BlockViewerDto, @Req() req: RequestWithUser) {
    try {
      const result = await this.viewerService.blockViewers(
        body.viewerIds,
        req.user.userid,
      );
      if (result.failed > 0) {
        return portResult.success(
          `成功拉黑 ${result.success} 个观众，${result.failed} 个失败`,
          {
            success: result.success,
            failed: result.failed,
            failedIds: result.failedIds,
          },
        );
      }
      return portResult.success(`成功拉黑 ${result.success} 个观众`);
    } catch (error) {
      console.log(error);
      return portResult.error('拉黑失败');
    }
  }

  @Post('unblock')
  @ApiOperation({
    summary: '批量取消拉黑观众',
    description: '管理员批量取消拉黑观众',
  })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  async unblockViewer(
    @Body() body: BlockViewerDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const result = await this.viewerService.unblockViewers(
        body.viewerIds,
        req.user.userid,
      );
      if (result.failed > 0) {
        return portResult.success(
          `成功取消拉黑 ${result.success} 个观众，${result.failed} 个失败`,
          {
            success: result.success,
            failed: result.failed,
            failedIds: result.failedIds,
          },
        );
      }
      return portResult.success(`成功取消拉黑 ${result.success} 个观众`);
    } catch (error) {
      console.log(error);
      return portResult.error('取消拉黑失败');
    }
  }

  @Post('like')
  @ApiOperation({
    summary: '观众点赞视频',
    description: '观众对某个视频点赞，可多次点赞，点赞数累加',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async likeVideo(@Body() body: LikeVideoDto, @Req() req: ViewerForToken) {
    try {
      const result = await this.viewerVideoLikeService.like(
        req.user.id,
        body.video_pool_id,
        body.count ?? 1,
      );
      return portResult.success('点赞成功', result);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return portResult.fail('视频不存在');
      }
      throw error;
    }
  }

  @Get('liked-videos')
  @ApiOperation({
    summary: '观众点赞过的视频列表',
    description: '分页查询当前观众点赞过的视频列表',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  @ApiPortResult()
  async getLikedVideos(
    @Query() query: GetLikedVideosDto,
    @Req() req: ViewerForToken,
  ) {
    try {
      const result = await this.viewerVideoLikeService.getLikedVideos(
        req.user.id,
        query.page ?? 1,
        query.pageSize ?? 10,
      );
      return portResult.success('获取点赞视频列表成功', result);
    } catch (error) {
      console.log(error);
      return portResult.error('获取点赞视频列表失败');
    }
  }
}
