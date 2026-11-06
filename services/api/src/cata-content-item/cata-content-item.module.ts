import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CataContentItem } from './entities/cata-content-item.entity';
import { CataContentItemService } from './cata-content-item.service';
import { VideoSetting } from '../video/entity/video_setting.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CataContentItem, VideoSetting], 'default'),
  ],
  providers: [CataContentItemService],
  exports: [CataContentItemService, TypeOrmModule],
})
export class CataContentItemModule {}
