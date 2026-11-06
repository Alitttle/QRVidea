import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { portResult } from '../../common/common';
import {
  RequestWithSuperAdmin,
  SuperAdminGuard,
} from '../guards/super-admin.guard';
import {
  SuperVideoReviewActionDto,
  SuperVideoAuditLogQueryDto,
  SuperVideoReviewQueryDto,
} from './dto/super-video-review.dto';
import { SuperVideoReviewService } from './super-video-review.service';

@ApiTags('超级管理员-视频审核')
@Controller('super-manager/video-review')
@UseGuards(SuperAdminGuard)
@ApiSecurity('super-admin-token')
export class SuperVideoReviewController {
  constructor(private readonly reviewService: SuperVideoReviewService) {}

  @Get('list')
  @ApiOperation({ summary: '跨账号视频审核队列' })
  @UsePipes(new ValidationPipe({ transform: true }))
  async list(@Query() query: SuperVideoReviewQueryDto) {
    return portResult.success('', await this.reviewService.list(query));
  }

  @Get('audit-log')
  @ApiOperation({ summary: '平台视频审核操作日志' })
  @UsePipes(new ValidationPipe({ transform: true }))
  async auditLog(@Query() query: SuperVideoAuditLogQueryDto) {
    return portResult.success('', await this.reviewService.listAuditLogs(query));
  }

  @Get(':videoPoolId')
  @ApiOperation({ summary: '视频审核详情' })
  async detail(@Param('videoPoolId') videoPoolId: string) {
    return portResult.success(
      '',
      await this.reviewService.detail(videoPoolId),
    );
  }

  @Post(':videoPoolId/review')
  @ApiOperation({ summary: '通过或驳回视频' })
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async review(
    @Param('videoPoolId') videoPoolId: string,
    @Body() body: SuperVideoReviewActionDto,
    @Req() req: RequestWithSuperAdmin,
  ) {
    return portResult.success(
      body.action === 'approve' ? '审核通过' : '已驳回',
      await this.reviewService.review(videoPoolId, body, req.superAdmin),
    );
  }
}
