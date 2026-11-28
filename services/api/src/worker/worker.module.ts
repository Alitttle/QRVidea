import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TrialModule } from '../trial/trial.module';
import { RedisScriptsModule } from '../common/redis-scripts/redis-scripts.module';
import {
  InjectDataSource,
  TypeOrmModule,
  TypeOrmModuleOptions,
} from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TasksService } from './corn';
import { ScheduleModule } from '@nestjs/schedule';
import { User } from '../user/entity/user.entity';
import { UploadVideoQueue } from '../video/entity/video_pool.entity';
import {
  VideoSetting,
  Classify,
  ClassifyVideo,
} from '../video/entity/video_setting.entity';
import {
  VideoColumn,
  VideoColumnToViewer,
  VideoColumnViewerStat,
} from '../video-column/entities/video-column.entity';
import { VideoColumnAccessPermission } from '../video-column/entities/video-column-access-permission.entity';
import { VideoColumnModule } from '../video-column/video-column.module';
import { MaterialModule } from '../material/material.module';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { ViewerToTag } from '../viewer/entity/viewer-to-tag.entity';
import { VTag } from '../viewer/entity/vtag.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { ViewerVideoLike } from '../viewer/entity/viewer-video-like.entity';
import { ViewerVideoLikeQueueProcessor } from '../viewer/viewer-video-like-queue.processor';
import apollo from '../config/runtime-settings';
import {
  analyticsConnectionEntities,
  cuplayerConnectionEntities,
  polyvConnectionEntities,
} from '../config/typeorm-connection-entities';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { CosModule } from '../cos/cos.module';
import { CdnModule } from '../cdn/cdn.module';
import { ColumnFormTemplate } from '../video-column/entities/column-form-template.entity';
import { VideoOutline } from '../video/entity/video_outline.entity';
import { VideoModule } from '../video/video.module';
import { PlatformModule } from '../super-manager/platform/platform.module';
import { OverviewWatchModule } from '../overview/overview-watch.module';
import { CustomDomainModule } from '../custom-domain/custom-domain.module';
import { SuperAuditAlert } from '../super-manager/platform/entities/super-audit-alert.entity';
import { SuperAuditSyncMeta } from '../super-manager/platform/entities/super-audit-sync-meta.entity';
import { VideoEntityFactory } from '../video/entity/video.entity';
import { NotificationModule } from '../notification/notification.module';
import { NotificationLog } from '../notification/entity/notification-log.entity';
import { WangsuModule } from '../wangsu/wangsu.module';
import { EncoderModule } from '../encoder/encoder.module';
import { EncodeDispatcherService } from '../encoder/encode-dispatcher.service';
import { OverviewVideoShareModule } from '../media/overview-video-share.module';

/** 为 worker polyv 连接补充视频分表实体（与 AppModule 保持一致） */
export function withWorkerPolyvVideoEntities(
  polyvConfig: TypeOrmModuleOptions,
): TypeOrmModuleOptions {
  const baseEntities = Array.isArray(polyvConfig.entities)
    ? polyvConfig.entities
    : [];
  return {
    ...polyvConfig,
    entities: [
      ...baseEntities,
      ...Array.from(VideoEntityFactory.entities.values()),
    ],
  };
}

/** Worker default 连接实体列表（需与 PlatformModule 等 forFeature 实体保持一致） */
export const WORKER_DEFAULT_ENTITIES = [
  User,
  VideoSetting,
  Classify,
  ClassifyVideo,
  VideoColumn,
  VideoColumnToViewer,
  VideoColumnViewerStat,
  VideoColumnAccessPermission,
  Viewer,
  ViewerOAuth,
  ViewerToTag,
  VTag,
  ViewerToUser,
  CustomPage,
  ViewerVideoLike,
  ColumnFormTemplate,
  VideoOutline,
  SuperAuditAlert,
  SuperAuditSyncMeta,
  NotificationLog,
];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TrialModule,
    ScheduleModule.forRoot(),
    OverviewVideoShareModule,
    RedisScriptsModule,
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
    TypeOrmModule.forFeature([UploadVideoQueue], 'polyv'),
    TypeOrmModule.forFeature(
      [VideoSetting, VideoOutline, CustomPage],
      'default',
    ),
    VideoColumnModule,
    MaterialModule,
    CosModule,
    CdnModule,
    ResourceCheckModule,
    VideoModule,
    WangsuModule,
    EncoderModule,
    PlatformModule,
    OverviewWatchModule,
    CustomDomainModule,
    NotificationModule,
  ],
  controllers: [],
  providers: [
    TasksService,
    ViewerVideoLikeQueueProcessor,
    // 仅 worker 进程调度编码队列（API 进程不注册，避免双出队）
    EncodeDispatcherService,
  ],
})
export class WorkerModule implements OnModuleInit {
  constructor(
    @InjectDataSource('polyv') private readonly polyvDataSource: DataSource,
  ) {}

  onModuleInit() {
    VideoEntityFactory.setDataSource(this.polyvDataSource);
    console.log('The module has been initialized.');
  }
}
