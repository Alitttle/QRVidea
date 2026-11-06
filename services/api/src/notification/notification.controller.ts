import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult } from '../common/common';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { NotificationService } from './notification.service';
import { AppletNotificationConfigDto } from './dto/notification.dto';

/**
 * 手机版（小程序）提醒相关接口。
 *
 * 用管理端 token（T6）鉴权：手机版所有接口都走 x-auth-token + ManageAuthGuard。
 */
@ApiTags('客户提醒（到期/流量）')
@Controller('notification')
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get('applet-config')
  @ApiOperation({
    summary: '获取小程序订阅消息配置',
    description:
      '返回 Apollo 下发的 templateId（小程序不得硬编码）；模板未配置时 enabled=false，小程序不调 wx.requestSubscribeMessage',
  })
  @ApiPortResult(AppletNotificationConfigDto)
  getAppletConfig() {
    return portResult.success('', this.notificationService.getAppletConfig());
  }
}
