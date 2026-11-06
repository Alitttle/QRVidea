import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import { PlatformOverviewService } from '../services/platform-overview.service';
import { withPlatformAggregateTimeout } from '../platform-aggregate-timeout';

@Controller('super-manager/platform/dashboard')
export class PlatformDashboardController {
  constructor(
    private readonly platformOverviewService: PlatformOverviewService,
  ) {}

  @Get()
  @ApiOperation({
    summary: '能力总览',
    description: '平台超管能力总览，1 天缓存',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async getDashboard() {
    return withPlatformAggregateTimeout(
      () => this.platformOverviewService.getDashboard(),
      '能力总览计算中，请稍后刷新',
    );
  }
}
