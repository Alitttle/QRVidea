import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  UserCategoryItem,
  UserVideoCategory,
} from './entities/user-video-category.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { UserVideoCategoryService } from './user-video-category.service';
import { UserVideoCategoryController } from './user-video-category.controller';
import { VideoModule } from '../video/video.module';
import { VideoColumnModule } from '../video-column/video-column.module';
import { CataContentItemModule } from '../cata-content-item/cata-content-item.module';
import { CataModule } from '../cata/cata.module';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [UserVideoCategory, UserCategoryItem, VideoSetting, VideoColumn],
      'default',
    ),
    VideoModule,
    VideoColumnModule,
    CataContentItemModule,
    CataModule,
  ],
  controllers: [UserVideoCategoryController],
  providers: [UserVideoCategoryService],
  exports: [UserVideoCategoryService],
})
export class UserVideoCategoryModule {}
