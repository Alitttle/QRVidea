import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiPortResult } from 'src/common/apiPortResult';
import { portResult } from 'src/common/common';
import { SuperAdminGuard } from '../../guards/super-admin.guard';
import {
  PlatformAccountSnapshotPageDto,
  PlatformAccountSnapshotQueryDto,
} from '../dto/platform-account.dto';
import { PlatformAccountService } from '../services/platform-account.service';

@Controller('super-manager/platform/accounts')
export class PlatformAccountsController {
  constructor(
    private readonly platformAccountService: PlatformAccountService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'B端账号列表',
    description: '支持关键词/套餐筛选',
  })
  @ApiPortResult(PlatformAccountSnapshotPageDto)
  @UseGuards(SuperAdminGuard)
  @ApiSecurity('super-admin-token')
  async getAccounts(@Query() query: PlatformAccountSnapshotQueryDto) {
    const data = await this.platformAccountService.listAccounts(query);
    return portResult.success('', data);
  }
}
