import {
  Controller,
  Get,
  Header,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { portResult } from '../../common/common';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { SuperContentReviewQuery } from './super-content-review.query';
import { SuperContentReviewService } from './super-content-review.service';

@ApiTags('超级管理员-内容审核')
@ApiSecurity('super-admin-token')
@Controller('super-manager/content-review')
@UseGuards(SuperAdminGuard)
export class SuperContentReviewController {
  constructor(private readonly content: SuperContentReviewService) {}

  @Get('list')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: '跨账号查看已保存的快速创建内容' })
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async list(@Query() query: SuperContentReviewQuery) {
    return portResult.success('', await this.content.list(query));
  }
}
