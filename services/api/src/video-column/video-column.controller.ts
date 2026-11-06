import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  Req,
  HttpException,
  Optional,
} from '@nestjs/common';
import { RequestWithUser } from '../types/request';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiExtraModels,
  ApiSecurity,
} from '@nestjs/swagger';
import { UseGuards } from '@nestjs/common';
import { VideoColumnService } from './video-column.service';
import { CreateVideoColumnDto } from './dto/create-video-column.dto';
import { UpdateVideoColumnDto } from './dto/update-video-column.dto';
import {
  QueryVideoColumnDto,
  VideoColumnListResponseDto,
  VideoColumnWithIsSubscribedResponseDto,
  IsSubscribedResponseDto,
  VideoColumnVideoListResponseDto,
  VideoColumnStatResponseDto,
  VideoColumnVideoListWithViewerCountResponseDto,
  SubscribedViewerListResponseDto,
  ViewerStatResponseDto,
  SubscribedColumnInfoDto,
  SubscribedColumnListResponseDto,
  ColumnAntiRecordIdentityResponseDto,
  AntiRecordIdentityQueryDto,
} from './dto/query-video-column.dto';
import {
  VideoColumnParamDto,
  VideoColumnSubscribeParamDto,
  RecordVideoViewParamDto,
  RecordVideoViewQueryDto,
  VideoColumnDelParamDto,
} from './dto/video-column-param.dto';
import { AddVideoToColumnDto } from './dto/add-video-to-column.dto';
import { BatchShelfVideoColumnDto } from './dto/batch-shelf-video-column.dto';
import { BatchDeleteVideoColumnDto } from './dto/batch-delete-video-column.dto';
import { ApiPortResult } from '../common/apiPortResult';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { OptionalManageAuthGuard } from '../auth/guards/optional-manage.guard';
import {
  toPublicColumnAntiRecord,
  type ColumnAntiRecordConfig,
} from './anti-record-config';
import { ViewerForToken } from '../types/request';
import { portResult } from '../common/common';
import { ChangeVideoOrderDto } from './dto/change-video-order.dto';
import { ColumnFormTemplateService } from './column-form-template.service';
import {
  SubmitViewerFormDto,
  ViewerFormStatusResponseDto,
} from './dto/column-form-template.dto';
import {
  QueryColumnLearningMaterialsDto,
  SaveColumnLearningMaterialsDto,
  SetColumnLearningMaterialEnabledDto,
} from './dto/learning-material.dto';
import { VideoColumnLearningMaterialService } from './video-column-learning-material.service';
import { canManageCustomPageOrColumn } from '../user-children/sub-account-feature-acl';

@ApiTags('专栏管理')
@ApiExtraModels(
  CreateVideoColumnDto,
  UpdateVideoColumnDto,
  QueryVideoColumnDto,
  VideoColumnListResponseDto,
  VideoColumnWithIsSubscribedResponseDto,
  VideoColumnParamDto,
  VideoColumnSubscribeParamDto,
  RecordVideoViewParamDto,
  RecordVideoViewQueryDto,
  IsSubscribedResponseDto,
  AddVideoToColumnDto,
  VideoColumnVideoListResponseDto,
  BatchShelfVideoColumnDto,
  BatchDeleteVideoColumnDto,
  VideoColumnStatResponseDto,
  VideoColumnVideoListWithViewerCountResponseDto,
  SubscribedViewerListResponseDto,
  ViewerStatResponseDto,
  SubscribedColumnInfoDto,
  SubscribedColumnListResponseDto,
  VideoColumnDelParamDto,
  SubmitViewerFormDto,
  ViewerFormStatusResponseDto,
  ColumnAntiRecordIdentityResponseDto,
  AntiRecordIdentityQueryDto,
)
@Controller('video-column')
export class VideoColumnController {
  constructor(
    private readonly videoColumnService: VideoColumnService,
    private readonly columnFormTemplateService: ColumnFormTemplateService,
    // 学习资料（PQYO-23574）：生产由 VideoColumnModule 注入；
    // @Optional 让仅注册前两个依赖的旧 HTTP/控制器测试模块仍可实例化（不触达新路由）。
    @Optional()
    private readonly learningMaterialService?: VideoColumnLearningMaterialService,
  ) {}

  /**
   * 专栏详情同路由双口径（§2.2 / §2.3）：
   * 管理端（带 manage token）回显完整 antiRecord；公开观看端只留 { enabled, contentType }。
   */
  private shapeDetailAntiRecord<T>(result: T, isManage: boolean): T {
    if (isManage || !result || typeof result !== 'object') {
      return result;
    }
    const envelope = result as { data?: Record<string, unknown> };
    if (!envelope.data || typeof envelope.data !== 'object') {
      return result;
    }
    const full = (envelope.data.antiRecord ??
      null) as ColumnAntiRecordConfig | null;
    return {
      ...envelope,
      data: { ...envelope.data, antiRecord: toPublicColumnAntiRecord(full) },
    } as T;
  }

  private denyIfNoWrite(req: RequestWithUser) {
    const acl = canManageCustomPageOrColumn(req.user);
    if (!acl.allowWrite) {
      return portResult.fail(acl.reason || '无权限');
    }
    return null;
  }

  private denyIfNoDelete(req: RequestWithUser) {
    const acl = canManageCustomPageOrColumn(req.user);
    if (!acl.allowDelete) {
      return portResult.fail(
        acl.allowWrite ? '子账号不可删除专栏' : acl.reason || '无权限',
      );
    }
    return null;
  }

  @Get(':id/learning-materials')
  @ApiOperation({
    summary: '获取专栏学习资料（管理端 / 观看端同路由）',
    description:
      '带合法 manage token 时返回管理端结构（含 invalid，不过滤失效行）；' +
      '否则返回观看端合并列表（视频级 PDF 在前，专栏资料按 sort_order 在后）。' +
      '可选 query.vid：观看端按当前视频合并视频级 PDF；缺省只返回专栏资料（专栏页用）。',
  })
  @ApiPortResult()
  @UseGuards(OptionalManageAuthGuard)
  async getLearningMaterials(
    @Param('id') id: string,
    @Query() query: QueryColumnLearningMaterialsDto,
    @Req() req: RequestWithUser,
  ) {
    const service = this.learningMaterialService;
    if (!service) {
      return portResult.fail('学习资料服务未就绪');
    }
    if (req?.user) {
      return await service.getLearningMaterials(id, req.user.userid);
    }
    return await service.getWatchLearningMaterials(id, query?.vid);
  }

  @Post(':id/learning-materials')
  @ApiOperation({
    summary: '保存专栏学习资料（全量替换）',
    description:
      '数组顺序即展示顺序（sort_order 1..n），重复 id 去重，空数组表示清空；事务内先删后插',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async saveLearningMaterials(
    @Param('id') id: string,
    @Body() body: SaveColumnLearningMaterialsDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    const service = this.learningMaterialService;
    if (!service) {
      return portResult.fail('学习资料服务未就绪');
    }
    return await service.saveLearningMaterials(
      id,
      req.user.userid,
      body.materialIds ?? [],
      [req.user.ccUserId],
    );
  }

  @Post(':id/learning-material-enabled')
  @ApiOperation({
    summary: '设置专栏学习资料展示开关',
    description: '只控专栏级学习资料；关闭后视频自带 PDF 仍展示（D1）',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async setLearningMaterialEnabled(
    @Param('id') id: string,
    @Body() body: SetColumnLearningMaterialEnabledDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    const service = this.learningMaterialService;
    if (!service) {
      return portResult.fail('学习资料服务未就绪');
    }
    return await service.setLearningMaterialEnabled(
      id,
      req.user.userid,
      body.enabled,
    );
  }

  @Post('create')
  @ApiOperation({
    summary: '创建专栏',
    description: '创建新的专栏',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async create(
    @Body() createDto: CreateVideoColumnDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return await this.videoColumnService.create(createDto, req.user.userid);
  }

  @Get('list')
  @ApiOperation({
    summary: '获取专栏列表',
    description: '分页获取专栏列表',
  })
  @ApiPortResult(VideoColumnListResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async findAll(
    @Query() queryDto: QueryVideoColumnDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return await this.videoColumnService.findAll(queryDto, req.user.userid);
  }

  @Post('batch-shelf')
  @ApiOperation({
    summary: '批量上下架专栏',
    description: '批量更新专栏的上架状态',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async batchUpdateShelfStatus(
    @Body() batchShelfDto: BatchShelfVideoColumnDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return await this.videoColumnService.batchUpdateShelfStatus(
      batchShelfDto.ids,
      batchShelfDto.shelfStatus,
    );
  }

  @Post('batch-remove')
  @ApiOperation({
    summary: '批量删除专栏',
    description: '根据ID数组批量删除专栏',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async batchRemove(
    @Body() batchDeleteDto: BatchDeleteVideoColumnDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoDelete(req);
    if (denied) return denied;
    return await this.videoColumnService.batchRemove(batchDeleteDto.ids);
  }

  @Get(':rid')
  @ApiOperation({
    summary: '获取专栏详情',
    description:
      '根据ID获取专栏详情；带 manage token 时回显完整专栏级防录屏配置，公开观看端只下发 { enabled, contentType }',
  })
  @ApiPortResult(VideoColumnWithIsSubscribedResponseDto)
  @UseGuards(OptionalManageAuthGuard)
  async findOne(
    @Param() paramDto: VideoColumnParamDto,
    @Req() req: RequestWithUser,
  ) {
    const result = await this.videoColumnService.findOne(paramDto.rid);
    return this.shapeDetailAntiRecord(result, Boolean(req?.user));
  }

  @Get(':rid/anti-record-identity')
  @ApiOperation({
    summary: '预取防录屏身份串',
    description:
      '按专栏 rid 解析主账号（viewer_to_user.real_name），展示名 real_name||nickname（D3/D4/D13/D14）。' +
      '可选 query.vid：按 MarqueeService 同口径解析生效配置后裁剪 phoneLast4；' +
      '无 vid 时仅按专栏配置（旧客户端兼容）。空昵称/专栏不存在则 404。',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @ApiPortResult(ColumnAntiRecordIdentityResponseDto)
  async getAntiRecordIdentity(
    @Param() paramDto: VideoColumnParamDto,
    @Query() query: AntiRecordIdentityQueryDto,
    @Req() req: ViewerForToken,
  ) {
    try {
      const parts =
        await this.videoColumnService.getAntiRecordIdentityForColumn(
          req.user.id,
          paramDto.rid,
          query.vid,
        );
      return portResult.success('获取防录屏身份串成功', parts);
    } catch (e) {
      if (e instanceof HttpException && e.getStatus() === 404) {
        return portResult.fail(e.message || '专栏不存在');
      }
      if (e instanceof HttpException && e.getStatus() === 400) {
        return portResult.fail(e.message || '参数错误');
      }
      throw e;
    }
  }

  @Get(':rid/is-subscribed')
  @ApiOperation({
    summary: '获取专栏是否订阅',
    description: '根据ID获取专栏是否订阅',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @ApiPortResult(IsSubscribedResponseDto)
  async isSubscribed(
    @Param() paramDto: VideoColumnParamDto,
    @Req() req: ViewerForToken,
  ) {
    const isSubscribed = await this.videoColumnService.isSubscribed(
      paramDto.rid,
      req.user.id,
    );
    return portResult.success('获取专栏是否订阅成功', { isSubscribed });
  }

  @Get(':rid/videos')
  @ApiOperation({
    summary: '获取专栏视频列表',
    description: '根据专栏ID获取视频列表（分页）',
  })
  @ApiPortResult(VideoColumnVideoListResponseDto)
  async getVideosByColumnId(
    @Param() paramDto: VideoColumnParamDto,
    @Query() queryDto: QueryVideoColumnDto,
  ) {
    const result = await this.videoColumnService.getVideosByRid({
      rid: paramDto.rid,
      queryDto,
      checkShelfStatus: true,
    });
    return portResult.success('获取专栏视频列表成功', result);
  }

  @Post(':id/update')
  @ApiOperation({
    summary: '更新专栏',
    description: '根据ID更新专栏信息',
  })
  @ApiParam({
    name: 'id',
    description: '专栏ID',
    type: Number,
    example: 1,
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDto: UpdateVideoColumnDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoWrite(req);
    if (denied) return denied;
    return await this.videoColumnService.update(id, updateDto, req.user.userid);
  }

  @Post(':id/delete')
  @ApiOperation({
    summary: '彻底删除专栏',
    description: '根据ID彻底删除专栏',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async remove(
    @Param() paramDto: VideoColumnDelParamDto,
    @Req() req: RequestWithUser,
  ) {
    const denied = this.denyIfNoDelete(req);
    if (denied) return denied;
    return await this.videoColumnService.remove(paramDto.id);
  }

  @Post(':rid/subscribe')
  @ApiOperation({
    summary: '订阅专栏',
    description: '用户订阅指定ID的专栏',
  })
  @ApiPortResult()
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  async subscribe(
    @Param() paramDto: VideoColumnParamDto,
    @Body() bodyDto: VideoColumnSubscribeParamDto,
    @Req() req: ViewerForToken,
  ) {
    return await this.videoColumnService.subscribe({
      rid: paramDto.rid,
      viewer: req.user,
      // viewer: {
      //   id: '3f385895-008c-4041-9bac-f3087ae4ea34',
      //   nickname: '羊锡贵-yang',
      //   avatar: 'https://thirdwx.qlogo.cn/mmopen/vi_32/nE4GrbxL2qiabdlwNfNLE8lQlftEgNRxaPeiab884JQdbGSodkbYkxRQicwK75GShJV19UsdJGprpXz7HkcSZ2q5A/132',
      //   email: '',
      //   // phone: '13560001847',
      //   phone: '',
      //   created_at: new Date(),
      //   updated_at: new Date(),
      //   password: ''
      // },
      bodyDto,
    });
  }

  @Post(':id/add-videos')
  @ApiOperation({
    summary: '添加视频到专栏',
    description: '将指定视频添加到专栏中',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async addVideoToColumn(
    @Param() paramDto: VideoColumnDelParamDto,
    @Body() addVideoDto: AddVideoToColumnDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.videoColumnService.addVideoToColumn(
      paramDto.id,
      addVideoDto.vids,
      req.user.userid,
    );
  }

  @Post(':id/change-video-order')
  @ApiOperation({
    summary: '调整专栏视频顺序',
    description: '根据索引调整专栏内视频的排序',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async changeVideoOrder(
    @Param() paramDto: VideoColumnDelParamDto,
    @Body() changeDto: ChangeVideoOrderDto,
  ) {
    await this.videoColumnService.changeVideoOrder(paramDto.id, changeDto);
    return portResult.success('调整视频顺序成功');
  }

  @Post(':id/remove-videos')
  @ApiOperation({
    summary: '移除专栏中的视频',
    description: '从指定专栏中移除若干个视频',
  })
  @ApiPortResult()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async removeVideoFromColumn(
    @Param() paramDto: VideoColumnDelParamDto,
    @Body() removeVideoDto: AddVideoToColumnDto,
    @Req() req: RequestWithUser,
  ) {
    return await this.videoColumnService.removeVideoFromColumn(
      paramDto.id,
      removeVideoDto.vids,
      req.user.userid,
    );
  }

  @Get(':rid/video/:videoId/record-view')
  @ApiOperation({
    summary: '记录视频浏览',
    description: '记录观众浏览专栏中的视频',
  })
  @ApiPortResult()
  async recordVideoView(
    @Param() paramDto: RecordVideoViewParamDto,
    @Query() queryDto: RecordVideoViewQueryDto,
  ) {
    await this.videoColumnService.recordVideoView({
      rid: paramDto.rid,
      videoId: paramDto.videoId,
      viewerToken: queryDto.token,
    });
    return portResult.success('记录视频浏览成功');
  }

  @Get(':id/statistics')
  @ApiOperation({
    summary: '获取专栏统计信息',
    description: '获取专栏的浏览总数、浏览总人数、订阅量等统计数据',
  })
  @ApiPortResult(VideoColumnStatResponseDto)
  @UseGuards(ManageAuthGuard)
  async getStatistics(@Param() paramDto: VideoColumnDelParamDto) {
    const stat = await this.videoColumnService.getVideoColumnStat(paramDto.id);
    return portResult.success('获取专栏统计信息成功', stat);
  }

  @Get(':id/videos-with-viewer-count')
  @ApiOperation({
    summary: '获取专栏视频列表（包含浏览数）',
    description:
      '根据专栏ID获取视频列表（分页），包含每个视频的浏览数，仅管理员可用',
  })
  @ApiPortResult(VideoColumnVideoListWithViewerCountResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getVideosByColumnIdWithViewerCount(
    @Param() paramDto: VideoColumnDelParamDto,
    @Query() queryDto: QueryVideoColumnDto,
  ) {
    const result =
      await this.videoColumnService.getVideosByColumnIdWithViewerCount({
        columnId: paramDto.id,
        queryDto,
        checkShelfStatus: false,
      });
    return portResult.success('获取专栏视频列表（包含浏览数）成功', result);
  }

  @Get(':id/subscribed-viewers')
  @ApiOperation({
    summary: '获取订阅观众信息',
    description:
      '根据专栏ID获取订阅观众信息，包括头像、名称、微信openId、订阅时间、观看视频个数，支持分页和关键词搜索，仅管理员可用',
  })
  @ApiPortResult(SubscribedViewerListResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  async getSubscribedViewers(
    @Param() paramDto: VideoColumnDelParamDto,
    @Query() queryDto: QueryVideoColumnDto,
  ) {
    const result = await this.videoColumnService.getSubscribedViewers(
      paramDto.id,
      queryDto,
    );
    return portResult.success('获取订阅观众信息成功', result);
  }

  @Get('viewer/:viewerId/stat')
  @ApiOperation({
    summary: '获取观众统计信息',
    description: '获取指定观众ID观看的视频数量、订阅的专栏数、信息登记记录数',
  })
  @ApiPortResult(ViewerStatResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('viewer-token')
  async getViewerStat(
    @Param('viewerId') viewerId: string,
    @Req() req: RequestWithUser,
  ) {
    // 验证观众只能查看自己的统计信息
    const stat = await this.videoColumnService.getViewerStat(
      viewerId,
      req.user.userid,
    );
    return portResult.success('获取观众统计信息成功', stat);
  }

  @Get('viewer/:viewerId/subscribed-columns')
  @ApiOperation({
    summary: '获取观众订阅的专栏列表',
    description:
      '获取指定观众ID订阅的专栏列表，包含专栏封面、名称、上架时间、订阅量、视频数量、是否上架',
  })
  @ApiPortResult(SubscribedColumnListResponseDto)
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('viewer-token')
  async getSubscribedColumns(
    @Param('viewerId') viewerId: string,
    @Query() queryDto: QueryVideoColumnDto,
    @Req() req: RequestWithUser,
  ) {
    const result = await this.videoColumnService.getSubscribedColumns({
      viewerId,
      queryDto,
      userId: req.user.userid,
    });
    return portResult.success('获取观众订阅的专栏列表成功', result);
  }

  // ─── 观众端：信息登记 ──────────────────────────────────────────────────────

  @Get(':rid/form-status')
  @ApiOperation({
    summary: '获取观众信息登记状态（观众端）',
    description:
      '观众进入专栏观看页后调用，返回是否需要填写信息登记、当前审核状态、表单模板字段、历史填写数据（用于缺省值回显）',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @ApiPortResult(ViewerFormStatusResponseDto)
  async getViewerFormStatus(
    @Param() paramDto: VideoColumnParamDto,
    @Req() req: ViewerForToken,
  ) {
    return this.columnFormTemplateService.getViewerFormStatus(
      paramDto.rid,
      req.user.id,
    );
  }

  @Get(':rid/can-watch')
  @ApiOperation({
    summary: '获取专栏是否可以观看',
    description: '根据ID获取专栏是否可以观看',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @ApiPortResult(IsSubscribedResponseDto)
  async canWatch(
    @Param() paramDto: VideoColumnParamDto,
    @Req() req: ViewerForToken,
  ) {
    const isSubscribed = await this.videoColumnService.isSubscribed(
      paramDto.rid,
      req.user.id,
    );
    if (isSubscribed) {
      const formStatus =
        await this.columnFormTemplateService.getViewerFormStatus(
          paramDto.rid,
          req.user.id,
        );
      return portResult.success('获取专栏是否订阅成功', {
        isSubscribed: !!formStatus.data?.canWatch,
      });
    }
    return portResult.success('获取专栏是否订阅成功', { isSubscribed });
  }

  @Post(':rid/submit-form')
  @ApiOperation({
    summary: '观众提交信息登记（观众端）',
    description:
      '观众提交信息登记表单数据。服务端校验字段合法性后保存记录；若专栏开启审核则状态为待审核，否则立即通过',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @ApiPortResult()
  async submitViewerForm(
    @Param() paramDto: VideoColumnParamDto,
    @Body() dto: SubmitViewerFormDto,
    @Req() req: ViewerForToken,
  ) {
    return this.columnFormTemplateService.submitViewerForm(
      paramDto.rid,
      req.user.id,
      dto,
    );
  }
}
