import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AlbumController } from './album.controller';
import { AlbumService } from './album.service';
import { Album } from './entity/album.entity';
import { AlbumGroup } from './entity/album-group.entity';
import { RedisLockService } from '../common/redis-lock/redis-lock.service';
import { RedisLockInterceptor } from '../common/redis-lock/redis-lock.interceptor';
import { RedisScriptsModule } from '../common/redis-scripts/redis-scripts.module';
import { User } from '../user/entity/user.entity';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { VideoModule } from '../video/video.module';
import { CataModule } from '../cata/cata.module';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { Packagetype } from '../user/entity/packagetype.entity';
import { UploadVideoQueue } from '../video/entity/video_pool.entity';
import { VideoLog } from '../video/entity/video_log.entity';
import { CataProfile } from '../cata/entity/cata_profile.entity';
import { Ccuserjoinitem } from '../video/entity/ccuserjoinitem.entity';
import { HostSetting } from '../video/entity/host-setting.entity';
import { PlayProfile } from '../video/entity/play-profile.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import { ConfigModule } from '@nestjs/config';
import { MaterialModule } from '../material/material.module';
import { VideoOutline } from '../video/entity/video_outline.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { SubtitleTask } from '../video/entity/subtitle_task.entity';

@Module({
  imports: [
    ConfigModule,
    CataModule,
    VideoModule,
    ResourceCheckModule,
    TypeOrmModule.forFeature([Album], 'polyv'),
    TypeOrmModule.forFeature(
      [
        AlbumGroup,
        CcUserChildren,
        AvailableTraffic,
        Packagetype,
        UploadVideoQueue,
        VideoLog,
        CataProfile,
        Ccuserjoinitem,
        HostSetting,
        PlayProfile,
        UserConfigItemEntity,
        UserConfigEntity,
        SubtitleTask,
      ],
      'polyv',
    ),
    TypeOrmModule.forFeature([User, VideoOutline, VideoSetting], 'default'),
    RedisScriptsModule,
    MaterialModule,
  ],
  controllers: [AlbumController],
  providers: [
    AlbumService,
    RedisLockService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RedisLockInterceptor,
    },
  ],
  exports: [AlbumService],
})
export class AlbumModule {}
