import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import { PlatformRiskSignalsQueryDto } from '../dto/platform-query.dto';
import { PlatformOverviewService } from '../services/platform-overview.service';
import { withPlatformAggregateTimeout } from '../platform-aggregate-timeout';

@Controller('super-manager/platform/risk-signals')
export class PlatformRiskSignalsController {
  constructor(
    private readonly platformOverviewService: PlatformOverviewService,
  ) {}

  @Get()
  @ApiOperation({
    summary: '资源风险信号列表',
    description: '平台超管资源风险信号明细，支持分页，1 天缓存',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async list(@Query() query: PlatformRiskSignalsQueryDto) {
    return withPlatformAggregateTimeout(
      () => this.platformOverviewService.getRiskSignals(query),
      '资源风险信号计算中，请稍后刷新',
    );
  }
}
