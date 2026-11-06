import { Controller, Post, UseGuards, Body, Req } from '@nestjs/common';
import { SmsService } from './sms.service';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { portResult } from '../common/common';
import { ApiPortResult } from '../common/apiPortResult';
import { SendGenericSmsDto } from './dto/send-generic-sms.dto';
import { RequestWithUser } from '../types/request';

@Controller('sms')
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Post('send-generic')
  @ApiOperation({ summary: '发送通用短信验证码' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async sendGeneric(
    @Body() dto: SendGenericSmsDto,
    @Req() req: RequestWithUser,
  ) {
    const result = await this.smsService.sendGeneric(dto, req.user.userid);
    return result.success
      ? portResult.success('success')
      : portResult.error(result.message || 'error', result);
  }
}
