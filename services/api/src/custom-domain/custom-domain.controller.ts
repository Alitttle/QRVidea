import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';
import { RequestWithUser } from '../types/request';
import { CustomDomainService } from './custom-domain.service';
import {
  RetryCustomDomainDto,
  SubmitCustomDomainDto,
} from './dto/custom-domain.dto';
import { normalizeHost } from './utils/domain-name.util';

@Controller('custom-domain')
@ApiTags('自定义域名')
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class CustomDomainController {
  constructor(private readonly customDomainService: CustomDomainService) {}

  @Get('current')
  @ApiOperation({ summary: '获取当前账号自定义域名' })
  @ApiPortResult()
  async getCurrent(@Req() req: RequestWithUser) {
    const data = await this.customDomainService.getCurrent(req.user.userid);
    return portResult.success('', data);
  }

  @Post('submit')
  @ApiOperation({ summary: '提交自定义域名' })
  @ApiPortResult()
  async submit(
    @Req() req: RequestWithUser,
    @Body() dto: SubmitCustomDomainDto,
  ) {
    const data = await this.customDomainService.submit(
      req.user.userid,
      req.user.childuserid,
      dto,
    );
    return portResult.success('', data);
  }

  @Post('update')
  @ApiOperation({ summary: '更新自定义域名配置（域名信息步修改后）' })
  @ApiPortResult()
  async update(
    @Req() req: RequestWithUser,
    @Body() dto: SubmitCustomDomainDto,
  ) {
    const data = await this.customDomainService.updateConfig(
      req.user.userid,
      dto,
    );
    return portResult.success('', data);
  }

  @Post('sync')
  @ApiOperation({ summary: '立即校验/刷新状态' })
  @ApiPortResult()
  async sync(@Req() req: RequestWithUser) {
    const data = await this.customDomainService.manualSync(req.user.userid);
    return portResult.success('', data);
  }

  @Post('retry')
  @ApiOperation({ summary: 'failed 状态重新校验' })
  @ApiPortResult()
  async retry(@Req() req: RequestWithUser, @Body() dto: RetryCustomDomainDto) {
    const data = await this.customDomainService.retry(req.user.userid, dto);
    return portResult.success('', data);
  }

  @Post('delete')
  @ApiOperation({ summary: '删除自定义域名' })
  @ApiPortResult()
  async deleteDomain(@Req() req: RequestWithUser) {
    await this.customDomainService.delete(req.user.userid);
    return portResult.success('删除成功');
  }
}

@Controller('custom-domain')
@ApiTags('自定义域名解析')
export class CustomDomainPublicController {
  constructor(private readonly customDomainService: CustomDomainService) {}

  @Get('by-host')
  @ApiOperation({ summary: '按 Host 查询自定义域（内部/缓存）' })
  async getByHost(@Query('host') host: string) {
    if (!host?.trim()) {
      return portResult.fail('host 不能为空');
    }
    const data = await this.customDomainService.getByHost({
      normalizedHost: normalizeHost(host),
    });
    return portResult.success('', data);
  }
}
