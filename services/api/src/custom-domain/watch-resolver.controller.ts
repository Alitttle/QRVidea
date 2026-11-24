import { Body, Controller, Get, Post, Query, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { portResult } from '../common/common';
import { AssertAccessDto } from './dto/custom-domain.dto';
import { WatchResolverService } from './watch-resolver.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { TrialService } from '../trial/trial.service';
import { RequestWithUser } from '../types/request';
import { getVPoolIdFromVid } from '../common/tools';

@Controller('watch-resolver')
@ApiTags('观看页域名校验')
export class WatchResolverController {
  constructor(private readonly watchResolverService: WatchResolverService, private readonly trialService: TrialService) {}

  @Post('register-qr')
  @UseGuards(ManageAuthGuard)
  async registerQr(@Body() dto: AssertAccessDto, @Req() req: RequestWithUser) {
    const owner = await this.watchResolverService.resolveOwnerUserId(dto.pageType, dto.resourceId);
    if (!owner || ![req.user.userid, req.user.ccUserId].includes(owner)) throw new ForbiddenException();
    const resourceId = dto.pageType === 'video' ? getVPoolIdFromVid(dto.resourceId) : dto.resourceId;
    await this.trialService.registerQr(owner, `${dto.pageType}:${resourceId}`);
    return portResult.success('', await this.trialService.status(owner));
  }

  @Get('trial-status')
  @UseGuards(ManageAuthGuard)
  async trialStatus(@Req() req: RequestWithUser) {
    return portResult.success('', await this.trialService.status(req.user.ccUserId || req.user.userid));
  }

  @Post('scan')
  async scan(@Body() dto: AssertAccessDto) {
    await this.watchResolverService.assertAccessWithCcUserIdFallback(dto);
    const owner = await this.watchResolverService.resolveOwnerUserId(dto.pageType, dto.resourceId);
    if (!owner) throw new ForbiddenException();
    await this.trialService.assertPublic(owner, true);
    return portResult.success('');
  }

  @Post('assert-access')
  @ApiOperation({ summary: '观看页三类入口统一域名校验' })
  async assertAccess(@Body() dto: AssertAccessDto) {
    return this.watchResolverService.assertAccessWithCcUserIdFallback(dto);
  }

  @Get('column-watch-origin')
  @ApiOperation({
    summary: '按专栏 rid 解析已启用的自定义观看域（微信登录回跳补全）',
  })
  async columnWatchOrigin(@Query('rid') rid: string) {
    const watchOrigin =
      await this.watchResolverService.resolveColumnWatchOrigin(rid || '');
    return portResult.success('', { watchOrigin });
  }
}
