import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { SuperAdminAuthController } from './auth/auth.controller';
import { SuperAdminAuthService } from './auth/auth.service';
import { SuperAdmin } from './entities/super-admin.entity';
import { SuperAdminGuard } from './guards/super-admin.guard';
import { VideoColumnController } from './video-column/video-column.controller';
import { VideoColumnModule } from '../video-column/video-column.module';
import { SuperManagerViewerController } from './viewer/super-manager-viewer.controller';
import { SuperManagerCustomPageController } from './custom-page/custom-page.controller';
import { CustomPageModule } from '../custom-page/custom-page.module';
import { PlatformModule } from './platform/platform.module';
import { VideoModule } from '../video/video.module';
import { SuperVideoReviewController } from './video-review/super-video-review.controller';
import { SuperVideoReviewService } from './video-review/super-video-review.service';
import config from '../config';
import { VideoModerationModule } from '../moderation/video-moderation.module';
import { UserContent } from '../content/content.entity';
import { User } from '../user/entity/user.entity';
import { SuperContentReviewController } from './content-review/super-content-review.controller';
import { SuperContentReviewService } from './content-review/super-content-review.service';

@Module({
  imports: [
    VideoModerationModule,
    TypeOrmModule.forFeature([SuperAdmin, UserContent, User], 'default'),
    JwtModule.register({
      secret: config.jwtConfig.secret,
      signOptions: { expiresIn: config.jwtConfig.expireTime },
    }),
    VideoColumnModule,
    CustomPageModule,
    PlatformModule,
    VideoModule,
  ],
  controllers: [
    SuperAdminAuthController,
    VideoColumnController,
    SuperManagerViewerController,
    SuperManagerCustomPageController,
    SuperVideoReviewController,
    SuperContentReviewController,
  ],
  providers: [
    SuperAdminAuthService,
    SuperAdminGuard,
    SuperVideoReviewService,
    SuperContentReviewService,
  ],
  exports: [SuperAdminAuthService, SuperAdminGuard],
})
export class SuperManagerModule {}
