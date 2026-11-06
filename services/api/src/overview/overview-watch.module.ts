import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { VideoColumnModule } from '../video-column/video-column.module';
import { WatchStatsDaily } from './watch-stats-daily.entity';
import { OverviewWatchController } from './overview-watch.controller';
import { WatchVisitService } from './watch-visit.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([WatchStatsDaily], 'analytics'),
    TypeOrmModule.forFeature([CustomPage], 'polyv'),
    TypeOrmModule.forFeature([VideoColumn], 'default'),
    VideoColumnModule,
  ],
  controllers: [OverviewWatchController],
  providers: [WatchVisitService],
  exports: [WatchVisitService],
})
export class OverviewWatchModule {}
