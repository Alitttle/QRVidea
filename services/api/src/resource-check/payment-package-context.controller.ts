import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { OvpSessionGuard } from '../auth/guards/ovp-session.guard';
import { RequestWithUser } from '../types/request';
import { portResult, PortResultType } from '../common/common';
import { PackageServiceContextService } from './package-service-context.service';
import { PackageServiceContextDto } from './package-service-context.dto';

@ApiTags('payment')
@Controller('payment')
export class PaymentPackageContextController {
  constructor(
    private readonly packageServiceContextService: PackageServiceContextService,
  ) {}

  @Get('package-service-context')
  @UseGuards(OvpSessionGuard)
  @ApiOperation({
    summary: '支付页套餐服务上下文（ovp-sessionid cookie 鉴权）',
  })
  async getPackageServiceContext(
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<PackageServiceContextDto>> {
    const data =
      await this.packageServiceContextService.getPackageServiceContext(
        req.user.ccUserId,
        req.user.email,
      );
    return portResult.success('', data);
  }
}
