import { Global, Module, OnModuleInit } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TrialModule } from './trial/trial.module';
import { MediaModule } from './media/media.module';
import { ContentModule } from './content/content.module';
import { OverviewVideoShareModule } from './media/overview-video-share.module';
import { MediaResponseInterceptor } from './media/media-response.interceptor';
import { TrialWriteInterceptor } from './trial/trial-write.interceptor';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserController } from './user/user.controller';
import { RedisScriptsModule } from './common/redis-scripts/redis-scripts.module';
import { AliyunSmsService } from './aliyun-sms/aliyun-sms.service';
import { UserService } from './user/user.service';
import { PackagetypeService } from './user/packagetype.service';
import { InjectDataSource, TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user/entity/user.entity';
import { AuthModule } from './auth/auth.module';
import { VideoModule } from './video/video.module';
import { EncoderModule } from './encoder/encoder.module';
import { DataSource } from 'typeorm';
import {
  UploadVideoQueue,
  VideoPoolEntityFactory,
} from './video/entity/video_pool.entity';
import {
  Classify,
  ClassifyVideo,
  VideoSetting,
} from './video/entity/video_setting.entity';
import { VideoEntityFactory } from './video/entity/video.entity';
import { CosModule } from './cos/cos.module';
import { AvailableTraffic } from './user/entity/available-traffic.entity';
import { Packagetype } from './user/entity/packagetype.entity';
import { CataController } from './cata/cata.controller';
import { CataModule } from './cata/cata.module';
import { CataEntityFactory } from './cata/entity/cata.entity';
import { JwtService } from '@nestjs/jwt';
import { CataProfile } from './cata/entity/cata_profile.entity';
import { VideoMonthlyEntityFactory } from './video/entity/video_monthly.entity';
import { AliOssService } from './ali-oss/ali-oss.service';
import { CacheManagerModule } from './cache-manager/cache-manager.module';
import { ConfigModule } from '@nestjs/config';
import { VideoLog } from './video/entity/video_log.entity';
import { AlbumModule } from './album/album.module';
import { Album } from './album/entity/album.entity';
import { SpaceCheckController } from './resource-check/space-check.controller';
import { ResourceCheckModule } from './resource-check/resource-check.module';
import { Flow } from './resource-check/entity/flow.entity';
import { SpaceStat } from './resource-check/entity/space-stat.entity';
import { CcUserChildren } from './user/entity/cc-user-children.entity';
import { UserResourceAvailableService } from './resource-check/user-resource-available-service';
import { WangsuModule } from './wangsu/wangsu.module';
import { UserPackageService } from './user/user-package.service';
import { PackageEntitlementService } from './user/package-entitlement.service';
import { UserConfigManager } from './resource-check/user-config-manager.service';
import { UserConfigEntity } from './user/entity/user-config.entity';
import { UserGlobalService } from './user/user.global.service';
import { UserConfigItemEntity } from './user/entity/user-config-item.entity';
import { HostSetting } from './video/entity/host-setting.entity';
import { PlayProfile } from './video/entity/play-profile.entity';
import { Ccuserjoinitem } from './video/entity/ccuserjoinitem.entity';
import { env } from './config';
import { HealthController } from './health/health.controller';
import { HealthService } from './health/health.service';
import apollo from './config/runtime-settings';
import {
  analyticsConnectionEntities,
  cuplayerConnectionEntities,
  polyvConnectionEntities,
} from './config/typeorm-connection-entities';
import { WebController } from './auth/web/web.controller';
import { WebService } from './auth/web/web.service';
import { ViewerService } from './viewer/viewer.service';
import { VTagService } from './viewer/vtag.service';
import { Viewer } from './viewer/entity/viewer.entity';
import { ViewerOAuth } from './viewer/entity/viewer-oauth.entity';
import { VTag } from './viewer/entity/vtag.entity';
import { ViewerToTag } from './viewer/entity/viewer-to-tag.entity';
import { ViewerToUser } from './viewer/entity/viewer-to-user.entity';
import { ViewerVideoLike } from './viewer/entity/viewer-video-like.entity';
import { VideoColumnModule } from './video-column/video-column.module';
import {
  VideoColumn,
  VideoColumnToViewer,
} from './video-column/entities/video-column.entity';
import { VideoColumnAccessPermission } from './video-column/entities/video-column-access-permission.entity';
import { VideoColumnLearningMaterial } from './video-column/entities/video-column-learning-material.entity';
import {
  ColumnFormTemplate,
  ViewerFormRecord,
} from './video-column/entities/column-form-template.entity';
import { SmsController } from './sms/sms.controller';
import { SmsService } from './sms/sms.service';
import { ViewerController } from './viewer/viewer.controller';
import { ViewerVideoLikeService } from './viewer/viewer-video-like.service';
import { VTagController } from './viewer/vtag.controller';
import { CdnService } from './cdn/cdn.service';
import { CdnModule } from './cdn/cdn.module';
import { WhitelistController } from './whitelist/whitelist.controller';
import { WhitelistService } from './whitelist/whitelist.service';
import { SuperManagerModule } from './super-manager/super-manager.module';
import { SuperAdmin } from './super-manager/entities/super-admin.entity';
import { MaterialModule } from './material/material.module';
import { Material } from './material/entity/material.entity';
import { MaterialGroup } from './material/entity/material-group.entity';
import { MaterialTag } from './material/entity/material-tag.entity';
import { MaterialToTag } from './material/entity/material-to-tag.entity';
import { MaterialReplaceLog } from './material/entity/material-replace-log.entity';
import { CustomPage } from './custom-page/entity/custom-page.entity';
import { CustomPageModule } from './custom-page/custom-page.module';
import { CustomDomain } from './custom-domain/entity/custom-domain.entity';
import { CustomDomainModule } from './custom-domain/custom-domain.module';
import { UserVideoCategoryModule } from './user-video-category/user-video-category.module';
import { UserChildrenModule } from './user-children/user-children.module';
import { ChildApplication } from './user-children/entities/application.entity';
import { ChildrenAreaAccess } from './user-children/entities/children-area-access.entity';
import {
  UserCategoryItem,
  UserVideoCategory,
} from './user-video-category/entities/user-video-category.entity';
import { VideoOutline } from './video/entity/video_outline.entity';
import { SubtitleTask } from './video/entity/subtitle_task.entity';
import { DeleteVideoQueue } from './video/entity/delete-video-queue.entity';
import { CataContentItem } from './cata-content-item/entities/cata-content-item.entity';
import { CataContentItemModule } from './cata-content-item/cata-content-item.module';
import { BillingModule } from './billing/billing.module';
import { PaymentOrder } from './billing/entities/payment-order.entity';
import { BillingCustomer } from './billing/entities/billing-customer.entity';
import { DeployInfoModule } from './deploy-info/deploy-info.module';
import { OverviewWatchModule } from './overview/overview-watch.module';
import { WatchStatsDaily } from './overview/watch-stats-daily.entity';
import { OverviewModule } from './overview/overview.module';
import { UserDailyStats } from './overview/entities/user-daily-stats.entity';
import { UserHourlyStats } from './overview/entities/user-hourly-stats.entity';
import { VideoWeeklyStatsEntityFactory } from './overview/entities/video-weekly-stats.entity';
import { SuperAuditAlert } from './super-manager/platform/entities/super-audit-alert.entity';
import { SuperAuditSyncMeta } from './super-manager/platform/entities/super-audit-sync-meta.entity';
import { NotificationModule } from './notification/notification.module';
import { NotificationLog } from './notification/entity/notification-log.entity';
import { VideoService } from './video/video.service';
import { TeamCollaborationModule } from './team-collaboration/team-collaboration.module';
import {
  TeamActivity,
  TeamMember,
  TeamNotification,
  TeamShare,
  TeamTask,
  TeamWorkspace,
} from './team-collaboration/entities/team-collaboration.entity';

@Global()
@Module({
  imports: [
    MediaModule,
    OverviewVideoShareModule,
    ContentModule,
    ConfigModule.forRoot({
      isGlobal: true, // 全局配置
    }),
    RedisScriptsModule,
    CacheManagerModule,
    TypeOrmModule.forRootAsync({
      name: 'default',
      useFactory: () => {
        const cuplayerConfig = apollo.getCuplayerMysqlSetting();
        return {
          ...cuplayerConfig,
          entities: cuplayerConnectionEntities,
        };
      },
    }),
    TypeOrmModule.forRootAsync({
      name: 'polyv',
      useFactory: () => {
        const polyvConfig = apollo.getPrimaryMysqlSetting();
        return {
          ...polyvConfig,
          entities: polyvConnectionEntities,
        };
      },
    }),
    TypeOrmModule.forRootAsync({
      name: 'analytics',
      useFactory: () => {
        const analyticsConfig = apollo.getAnalyticsMysqlSetting();
        return {
          ...analyticsConfig,
          entities: analyticsConnectionEntities,
        };
      },
    }),
    TypeOrmModule.forFeature(
      [
        CcUserChildren,
        AvailableTraffic,
        Packagetype,
        UploadVideoQueue,
        SubtitleTask,
        CataProfile,
        VideoLog,
        Flow,
        SpaceStat,
        UserConfigEntity,
        UserConfigItemEntity,
        HostSetting,
        PlayProfile,
        Ccuserjoinitem,
        Material,
        MaterialGroup,
        MaterialTag,
        MaterialToTag,
        MaterialReplaceLog,
        CustomPage,
        CustomDomain,
        ChildApplication,
        ChildrenAreaAccess,
      ],
      'polyv',
    ),
    TypeOrmModule.forFeature(
      [
        User,
        Album,
        VideoSetting,
        Viewer,
        ViewerOAuth,
        VTag,
        ViewerToTag,
        ViewerToUser,
        ViewerVideoLike,
        Classify,
        ClassifyVideo,
        VideoColumn,
        VideoColumnToViewer,
        VideoColumnAccessPermission,
        VideoColumnLearningMaterial,
        ColumnFormTemplate,
        ViewerFormRecord,
        SuperAdmin,
        UserVideoCategory,
        UserCategoryItem,
        VideoOutline,
        CataContentItem,
        PaymentOrder,
        BillingCustomer,
        TeamWorkspace,
        TeamMember,
        TeamTask,
        TeamShare,
        TeamActivity,
        TeamNotification,
      ],
      'default',
    ),
    AuthModule,
    TrialModule,
    VideoModule,
    EncoderModule,
    CosModule,
    AlbumModule,
    ResourceCheckModule,
    WangsuModule,
    VideoColumnModule,
    SuperManagerModule,
    MaterialModule,
    CustomPageModule,
    CustomDomainModule,
    CdnModule,
    UserVideoCategoryModule,
    UserChildrenModule,
    CataContentItemModule,
    CataModule,
    BillingModule,
    DeployInfoModule,
    OverviewWatchModule,
    OverviewModule,
    NotificationModule,
    TeamCollaborationModule,
  ],
  controllers: [
    AppController,
    UserController,
    CataController,
    SpaceCheckController,
    HealthController,
    SmsController,
    WebController,
    ViewerController,
    VTagController,
    WhitelistController,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: TrialWriteInterceptor },
    { provide: APP_INTERCEPTOR, useClass: MediaResponseInterceptor },
    AppService,
    AliyunSmsService,
    UserService,
    PackagetypeService,
    VideoService,
    JwtService,
    AliOssService,
    UserResourceAvailableService,
    UserPackageService,
    PackageEntitlementService,
    UserConfigManager,
    UserGlobalService,
    HealthService,
    SmsService,
    WebService,
    ViewerService,
    ViewerVideoLikeService,
    VTagService,
    CdnService,
    WhitelistService,
  ],
  exports: [
    UserResourceAvailableService,
    UserGlobalService,
    PackageEntitlementService,
  ],
})
export class AppModule implements OnModuleInit {
  constructor(
    @InjectDataSource('polyv') private polyvDataSource: DataSource,
    @InjectDataSource('analytics') private analyticsDataSource: DataSource,
  ) {}

  onModuleInit() {
    // 初始化视频实体工厂
    VideoPoolEntityFactory.setDataSource(this.polyvDataSource);
    // 初始化分类实体工厂
    CataEntityFactory.setDataSource(this.polyvDataSource);
    // 初始化视频实体工厂
    VideoEntityFactory.setDataSource(this.polyvDataSource);
    // 初始化视频月度统计实体工厂
    VideoMonthlyEntityFactory.setDataSource(this.analyticsDataSource);
    // 初始化视频周度统计实体工厂
    VideoWeeklyStatsEntityFactory.setDataSource(this.analyticsDataSource);

    if (env === 'local') {
      // 确保所有实体的元数据都被加载
      this.polyvDataSource.synchronize(false);
    }
  }
}
