import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { portResult } from 'src/common/common';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import {
  PlatformAuditListQueryDto,
  UpdateAuditAlertStatusDto,
} from '../dto/platform-query.dto';
import { PlatformAuditService } from '../services/platform-audit.service';

@Controller('super-manager/platform/audit-alerts')
export class PlatformAuditController {
  constructor(private readonly platformAuditService: PlatformAuditService) {}

  @Get()
  @ApiOperation({
    summary: '审计告警列表',
    description: '仅读取每天 0 点批处理产出的持久化数据',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async list(@Query() query: PlatformAuditListQueryDto) {
    const data = await this.platformAuditService.listAlerts(query);
    return portResult.success('', data);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: '更新告警状态',
  })
  @ApiPortResult(Object)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateAuditAlertStatusDto,
  ) {
    const data = await this.platformAuditService.updateAlertStatus(
      Number(id),
      body.status,
    );
    return portResult.success('', data);
  }
}
