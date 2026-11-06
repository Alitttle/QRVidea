import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiSecurity,
  ApiExtraModels,
  ApiParam,
} from '@nestjs/swagger';
import { ColumnFormTemplateService } from './column-form-template.service';
import {
  CreateColumnFormTemplateDto,
  UpdateColumnFormTemplateDto,
  QueryColumnFormTemplateDto,
  QueryViewerFormRecordDto,
  ReviewFormRecordDto,
  ColumnFormTemplateResponseDto,
  ColumnFormTemplateListResponseDto,
  ViewerFormRecordListResponseDto,
  ViewerFormRecordResponseDto,
  TemplateBoundColumnListResponseDto,
  BatchDeleteColumnFormTemplatesDto,
  BatchDeleteColumnFormTemplatesResultDto,
  DownloadFormRecordsDto,
  PendingReviewColumnListResponseDto,
} from './dto/column-form-template.dto';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { ApiPortResult } from '../common/apiPortResult';

@ApiTags('专栏信息登记模板管理')
@ApiExtraModels(
  CreateColumnFormTemplateDto,
  UpdateColumnFormTemplateDto,
  QueryColumnFormTemplateDto,
  QueryViewerFormRecordDto,
  ReviewFormRecordDto,
  ColumnFormTemplateResponseDto,
  ColumnFormTemplateListResponseDto,
  ViewerFormRecordListResponseDto,
  ViewerFormRecordResponseDto,
  TemplateBoundColumnListResponseDto,
  BatchDeleteColumnFormTemplatesDto,
  BatchDeleteColumnFormTemplatesResultDto,
  DownloadFormRecordsDto,
  PendingReviewColumnListResponseDto,
)
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
@Controller('column-form-template')
export class ColumnFormTemplateController {
  constructor(
    private readonly columnFormTemplateService: ColumnFormTemplateService,
  ) {}

  @Post('create')
  @ApiOperation({
    summary: '创建信息登记模板',
    description: '创建专栏信息收集表单模板，可被多个专栏复用',
  })
  @ApiPortResult(ColumnFormTemplateResponseDto)
  async createTemplate(
    @Body() dto: CreateColumnFormTemplateDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.createTemplate(dto, req.user.userid);
  }

  @Get('download')
  @ApiOperation({
    summary: '下载观众表单提交记录',
    description:
      '根据模版id（可选按专栏id过滤）流式下载观众信息登记记录，输出为 CSV 经 Gzip 压缩（.csv.gz）',
  })
  async downloadFormRecords(
    @Query() dto: DownloadFormRecordsDto,
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ) {
    const { stream, filename } =
      await this.columnFormTemplateService.createFormRecordsDownloadStream(
        dto.templateId,
        dto.columnId,
        req.user.userid,
      );
    const encodedName = encodeURIComponent(filename);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodedName}`,
    );
    res.setHeader('Content-Type', 'application/gzip');
    stream.pipe(res);
  }

  @Get('list')
  @ApiOperation({
    summary: '获取模板列表',
    description:
      '分页获取当前账号下的所有信息登记模板，支持关键词按模板名称或描述模糊搜索',
  })
  @ApiPortResult(ColumnFormTemplateListResponseDto)
  async findAll(
    @Query() dto: QueryColumnFormTemplateDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.findAllTemplates(
      dto,
      req.user.userid,
    );
  }

  /** 以下静态 path 必须排在 @Get(':id') 之前，否则可能被误匹配为模板 id（如 record → NaN） */
  @Get('pending-review-columns')
  @ApiOperation({
    summary: '待审核专栏收件箱',
    description:
      '当前账号下已开启信息审核、且仍有待审记录的专栏。只返回专栏名和待审人数，供小程序审核入口使用。',
  })
  @ApiPortResult(PendingReviewColumnListResponseDto)
  async listPendingReviewColumns(@Req() req: RequestWithUser) {
    return this.columnFormTemplateService.listPendingReviewColumns(
      req.user.userid,
    );
  }

  @Get('record/:recordId')
  @ApiOperation({
    summary: '获取单条信息登记记录内容',
    description: '根据信息登记记录 id 获取观众提交的表单内容（含 formData）',
  })
  @ApiPortResult(ViewerFormRecordResponseDto)
  async getFormRecordContent(
    @Param('recordId', ParseIntPipe) recordId: number,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.getFormRecordContent(
      recordId,
      req.user.userid,
    );
  }

  @Get('template/:templateId/records')
  @ApiOperation({
    summary: '按模版获取观众提交记录列表',
    description:
      '根据模版 id 分页获取使用该模版的所有观众信息登记记录，支持按状态筛选和关键词搜索观众昵称（与按专栏获取接口一致，仅筛选维度为模版）',
  })
  @ApiPortResult(ViewerFormRecordListResponseDto)
  async getFormRecordsByTemplateId(
    @Param('templateId', ParseIntPipe) templateId: number,
    @Query() dto: QueryViewerFormRecordDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.getFormRecordsByTemplateId(
      templateId,
      dto,
      req.user.userid,
    );
  }

  @Get('template/:templateId/columns')
  @ApiOperation({
    summary: '按模版获取关联专栏列表',
    description:
      '根据模版 id 获取使用该模版的所有专栏列表，并返回每个专栏已收集的信息登记记录数量',
  })
  @ApiPortResult(TemplateBoundColumnListResponseDto)
  async getColumnsByTemplateId(
    @Param('templateId', ParseIntPipe) templateId: number,
    @Query() dto: QueryColumnFormTemplateDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.getColumnsByTemplateId(
      templateId,
      dto,
      req.user.userid,
    );
  }

  @Get('viewer/:viewerId/records')
  @ApiOperation({
    summary: '按观众获取信息登记记录列表',
    description:
      '根据观众 id 分页获取该观众在当前账号下各专栏的信息登记记录（仅统计属于当前账号的表单模板所产生的记录），支持按状态筛选',
  })
  @ApiParam({ name: 'viewerId', description: '观众ID' })
  @ApiPortResult(ViewerFormRecordListResponseDto)
  async getFormRecordsByViewerId(
    @Param('viewerId') viewerId: string,
    @Query() dto: QueryViewerFormRecordDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.getFormRecordsByViewerId(
      viewerId,
      dto,
      req.user.userid,
    );
  }

  @Get(':columnId/records')
  @ApiOperation({
    summary: '获取专栏信息登记记录列表',
    description:
      '分页获取某专栏下所有观众的信息登记记录，支持按状态筛选和关键词搜索观众昵称',
  })
  @ApiPortResult(ViewerFormRecordListResponseDto)
  async getFormRecords(
    @Param('columnId', ParseIntPipe) columnId: number,
    @Query() dto: QueryViewerFormRecordDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.getFormRecords(
      columnId,
      dto,
      req.user.userid,
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: '获取模板详情',
    description: '根据模板ID获取详情',
  })
  @ApiPortResult(ColumnFormTemplateResponseDto)
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.findOneTemplate(id, req.user.userid);
  }

  @Post(':id/update')
  @ApiOperation({
    summary: '更新模板',
    description: '更新指定ID的信息登记模板',
  })
  @ApiPortResult()
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateColumnFormTemplateDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.updateTemplate(
      id,
      dto,
      req.user.userid,
    );
  }

  @Post('batch-delete')
  @ApiOperation({
    summary: '批量删除模板',
    description:
      '一次删除多个模板；不存在或仍被专栏使用的 ID 会跳过；返回实际删除成功的数量',
  })
  @ApiPortResult(BatchDeleteColumnFormTemplatesResultDto)
  async removeBatch(
    @Body() dto: BatchDeleteColumnFormTemplatesDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.removeTemplatesBatch(
      dto.ids,
      req.user.userid,
    );
  }

  @Post(':id/delete')
  @ApiOperation({
    summary: '删除模板',
    description: '删除指定ID的模板（被专栏使用中的模板不可删除）',
  })
  @ApiPortResult()
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.removeTemplate(id, req.user.userid);
  }

  @Post('record/:recordId/review')
  @ApiOperation({
    summary: '审核信息登记记录',
    description: '对待审核的信息登记记录进行通过或拒绝操作',
  })
  @ApiPortResult()
  async reviewRecord(
    @Param('recordId', ParseIntPipe) recordId: number,
    @Body() dto: ReviewFormRecordDto,
    @Req() req: RequestWithUser,
  ) {
    return this.columnFormTemplateService.reviewFormRecord(
      recordId,
      dto,
      req.user.userid,
    );
  }
}
