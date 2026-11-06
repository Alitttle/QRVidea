import { Module, forwardRef } from '@nestjs/common';
import { VideoService } from './video.service';
import { VideoController } from './video.controller';
import { VodCompatController } from './vod-compat.controller';
import { VodCompatService } from './vod-compat.service';
import { MarqueeService } from './marquee.service';
import { MarqueeController } from './marquee.controller';
import { ColumnAntiRecordContextService } from './column-anti-record-context.service';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entity/user.entity';
import { UploadVideoQueue } from './entity/video_pool.entity';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { VideoLog } from './entity/video_log.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { Ccuserjoinitem } from './entity/ccuserjoinitem.entity';
import { HostSetting } from './entity/host-setting.entity';
import { PlayProfile } from './entity/play-profile.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { CataProfile } from '../cata/entity/cata_profile.entity';
import { ClassifyService } from './classify.service';
import { SharePageFooterService } from './share-page-footer.service';
import {
  Classify,
  ClassifyVideo,
  VideoSetting,
} from './entity/video_setting.entity';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { UserGlobalService } from '../user/user.global.service';
import { UserService } from '../user/user.service';
import { MaterialModule } from '../material/material.module';
import { EncoderModule } from '../encoder/encoder.module';
import { CacheManagerModule } from '../cache-manager/cache-manager.module';
import { CosCoreModule } from '../cos/cos-core.module';
import { VideoOutline } from './entity/video_outline.entity';
import { SubtitleTask } from './entity/subtitle_task.entity';
import { DeleteVideoQueue } from './entity/delete-video-queue.entity';
import { TrashVideoQueueService } from './trash-video-queue.service';
import { CdnModule } from '../cdn/cdn.module';
import { ViewUrlService } from './view-url.service';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';

@Module({
  imports: [
    CacheManagerModule,
    EncoderModule,
    CosCoreModule,
    TypeOrmModule.forFeature(
      [User, Classify, ClassifyVideo, VideoSetting, VideoOutline, VideoColumn],
      'default',
    ),
    TypeOrmModule.forFeature(
      [
        UploadVideoQueue,
        VideoLog,
        Ccuserjoinitem,
        HostSetting,
        PlayProfile,
        UserConfigItemEntity,
        UserConfigEntity,
        CcUserChildren,
        CataProfile,
        SubtitleTask,
        DeleteVideoQueue,
        CcUserChildren,
        CustomDomain,
      ],
      'polyv',
    ),
    ResourceCheckModule,
    forwardRef(() => MaterialModule),
    CdnModule,
  ],
  controllers: [VideoController, MarqueeController, VodCompatController],
  providers: [
    VideoService,
    VodCompatService,
    MarqueeService,
    ColumnAntiRecordContextService,
    AliOssService,
    ClassifyService,
    UserGlobalService,
    TrashVideoQueueService,
    SharePageFooterService,
    ViewUrlService,
  ],
  exports: [
    ClassifyService,
    VideoService,
    SharePageFooterService,
    ViewUrlService,
    ColumnAntiRecordContextService,
    TrashVideoQueueService,
  ],
})
export class VideoModule {}
