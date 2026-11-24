import { Module } from '@nestjs/common';
import { CacheManagerModule } from '../cache-manager/cache-manager.module';
import { StorageModule } from '../storage/storage.module';
import { TencentVideoModerationClient } from './tencent-video-moderation.client';
import { VideoModerationService } from './video-moderation.service';

@Module({
  imports: [CacheManagerModule, StorageModule],
  providers: [TencentVideoModerationClient, VideoModerationService],
  exports: [VideoModerationService],
})
export class VideoModerationModule {}
