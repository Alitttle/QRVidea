import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import { PlatformAssetsQueryDto } from '../dto/platform-query.dto';
import { PlatformOverviewService } from '../services/platform-overview.service';
import { withPlatformAggregateTimeout } from '../platform-aggregate-timeout';

@Controller('super-manager/platform/assets')
export class PlatformAssetsController {
  constructor(
    private readonly platformOverviewService: PlatformOverviewService,
  ) {}

  @Get()
  @ApiOperation({
    summary: '内容资产治理',
    description: '统计资产总量及重点账号，1 天缓存',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async getAssets(@Query() query: PlatformAssetsQueryDto) {
    return withPlatformAggregateTimeout(
      () => this.platformOverviewService.getAssets(query),
      '内容资产治理计算中，请稍后刷新',
    );
  }
}
