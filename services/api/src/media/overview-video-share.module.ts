import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { OverviewVideoShareController } from './overview-video-share.controller';
import { OverviewVideoShareService } from './overview-video-share.service';

@Module({
  imports: [StorageModule],
  controllers: [OverviewVideoShareController],
  providers: [OverviewVideoShareService],
  exports: [OverviewVideoShareService],
})
export class OverviewVideoShareModule {}
