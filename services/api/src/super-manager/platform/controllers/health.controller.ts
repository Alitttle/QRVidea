import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import { PlatformOverviewService } from '../services/platform-overview.service';
import { withPlatformAggregateTimeout } from '../platform-aggregate-timeout';

@Controller('super-manager/platform/health')
export class PlatformHealthController {
  constructor(
    private readonly platformOverviewService: PlatformOverviewService,
  ) {}

  @Get()
  @ApiOperation({
    summary: '资源健康',
    description: '平台健康分布与重点账号，1 天缓存',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async getHealth() {
    return withPlatformAggregateTimeout(
      () => this.platformOverviewService.getHealth(),
      '资源健康计算中，请稍后刷新',
    );
  }
}
