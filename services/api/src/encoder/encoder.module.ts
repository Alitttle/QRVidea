import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import config from '../config';
import { EncoderController } from './encoder.controller';
import { EncoderService } from './encoder.service';
import { EncodeQueueService } from './encode-queue.service';
import { K8sJobRunner } from './k8s-job-runner';
import { K8sJobService } from '../k8s-job/k8s-job.service';
import { UploadVideoQueue } from '../video/entity/video_pool.entity';
import { VideoLog } from '../video/entity/video_log.entity';
import { InternalAuthGuard } from '../auth/guards/internal-auth.guard';
import { CosCoreModule } from '../cos/cos-core.module';
import { ScfController } from './scf.controller';
import { ScfTranscodeService } from './scf-transcode.service';
import { VideoModerationModule } from '../moderation/video-moderation.module';
import { CacheManagerModule } from '../cache-manager/cache-manager.module';

@Module({
  imports: [
    VideoModerationModule,
    CacheManagerModule,
    JwtModule.register({
      secret: config.jwtConfig.secret,
      signOptions: { expiresIn: config.jwtConfig.expireTime },
    }),
    TypeOrmModule.forFeature([UploadVideoQueue, VideoLog], 'polyv'),
    CosCoreModule,
  ],
  controllers: [EncoderController, ScfController],
  providers: [
    EncoderService,
    EncodeQueueService,
    K8sJobRunner,
    K8sJobService,
    InternalAuthGuard,
    ScfTranscodeService,
  ],
  exports: [EncoderService, EncodeQueueService, K8sJobRunner, K8sJobService],
})
export class EncoderModule {}
