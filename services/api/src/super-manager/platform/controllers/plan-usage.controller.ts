import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import { PlatformPlanUsageQueryDto } from '../dto/platform-query.dto';
import { PlatformOverviewService } from '../services/platform-overview.service';
import { withPlatformAggregateTimeout } from '../platform-aggregate-timeout';

@Controller('super-manager/platform/plan-usage')
export class PlatformPlanUsageController {
  constructor(
    private readonly platformOverviewService: PlatformOverviewService,
  ) {}

  @Get()
  @ApiOperation({
    summary: '套餐与用量',
    description: '统计套餐用量汇总，1 天缓存',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async getPlanUsage(@Query() query: PlatformPlanUsageQueryDto) {
    return withPlatformAggregateTimeout(
      () => this.platformOverviewService.getPlanUsage(query.userid),
      '套餐与用量计算中，请稍后刷新',
    );
  }
}
