import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserDailyStats } from './entities/user-daily-stats.entity';
import { UserHourlyStats } from './entities/user-hourly-stats.entity';
import { OverviewPlaybackController } from './overview-playback.controller';
import { OverviewPlaybackService } from './overview-playback.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserDailyStats, UserHourlyStats], 'analytics'),
  ],
  controllers: [OverviewPlaybackController],
  providers: [OverviewPlaybackService],
  exports: [OverviewPlaybackService],
})
export class OverviewModule {}
