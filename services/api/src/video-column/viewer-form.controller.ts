import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { ApiPortResult } from '../common/apiPortResult';
import { ViewerForToken } from '../types/request';
import { ColumnFormTemplateService } from './column-form-template.service';
import {
  SubmitStandaloneViewerFormDto,
  SubmitStandaloneViewerFormResponseDto,
} from './dto/column-form-template.dto';

@ApiTags('观众表单')
@ApiExtraModels(
  SubmitStandaloneViewerFormDto,
  SubmitStandaloneViewerFormResponseDto,
)
@Controller('viewer-form')
export class ViewerFormController {
  constructor(
    private readonly columnFormTemplateService: ColumnFormTemplateService,
  ) {}

  @Post('submit')
  @ApiOperation({
    summary: '观众提交表单（不关联专栏）',
    description:
      '根据表单模板 ID 校验并保存一条登记记录（columnId 为空）；每次提交都会新增记录',
  })
  @UseGuards(ViewerAuthGuard)
  @ApiSecurity('viewer-token')
  @ApiPortResult(SubmitStandaloneViewerFormResponseDto)
  async submitStandalone(
    @Body() dto: SubmitStandaloneViewerFormDto,
    @Req() req: ViewerForToken,
  ) {
    return this.columnFormTemplateService.submitStandaloneViewerForm(
      req.user.id,
      dto,
    );
  }
}
