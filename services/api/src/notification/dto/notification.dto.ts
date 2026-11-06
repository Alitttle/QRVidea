import { ApiProperty } from '@nestjs/swagger';

/**
 * 小程序订阅消息配置（`GET /notification/applet-config`）。
 *
 * templateId 由 Apollo `notification.applet.templateId` 下发，**小程序端不得硬编码**（D12）：
 * 模板换了不用发版；未配置时 `enabled=false`，小程序不调 `wx.requestSubscribeMessage`。
 */
export class AppletNotificationConfigDto {
  @ApiProperty({
    description:
      '渠道是否可用（Apollo 未配置 templateId 时为 false，小程序不应调起订阅）',
  })
  enabled: boolean;

  @ApiProperty({
    description: '需要订阅的模板 id 列表（本期只有「账户余额提醒」1 个，D12）',
    type: [String],
  })
  templateIds: string[];

  @ApiProperty({
    description:
      '静态引导文案（微信没有查询剩余配额的接口，不展示剩余条数，D12）',
    example: '每次查询套餐可补充一次提醒额度',
  })
  tip: string;

  @ApiProperty({
    description: '用户点订阅消息后打开的小程序页面',
    example: 'pages/index/index',
  })
  page: string;
}
