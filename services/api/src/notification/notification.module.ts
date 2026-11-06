import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { UserService } from '../user/user.service';
import { PackagetypeService } from '../user/packagetype.service';
import { UserPackageService } from '../user/user-package.service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { Packagetype } from '../user/entity/packagetype.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { User } from '../user/entity/user.entity';
import { NotificationLog } from './entity/notification-log.entity';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { AppletSubscribeChannel } from './channel/applet-subscribe.channel';
import { NOTIFICATION_CHANNEL } from './notification.constants';

/**
 * 客户提醒模块（到期 30/15/7 天 + 流量 80%/95%，D9 / D12）。
 *
 * node 之前**没有**客户侧通知模块（只有 common/alarm.ts 的钉钉错误告警与超管风控 audit），
 * 模块与 `notification_log` 表都是本期新建。
 *
 * 渠道通过 `NOTIFICATION_CHANNEL` 注入。墨西哥不调用 Polyv Java 代发。
 *
 * 同时被 AppModule（暴露 GET /notification/applet-config）与 WorkerModule（每日扫描任务）导入，
 * 所以这里自带 UserService / PackagetypeService 等 provider，不依赖 @Global 的 AppModule。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationLog, User], 'default'),
    TypeOrmModule.forFeature(
      [CcUserChildren, Packagetype, AvailableTraffic],
      'polyv',
    ),
    ResourceCheckModule,
  ],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    AppletSubscribeChannel,
    {
      provide: NOTIFICATION_CHANNEL,
      useExisting: AppletSubscribeChannel,
    },
    UserService,
    PackagetypeService,
    UserPackageService,
    PackageEntitlementService,
  ],
  exports: [NotificationService, NOTIFICATION_CHANNEL],
})
export class NotificationModule {}
