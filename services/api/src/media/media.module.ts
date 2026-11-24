import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Material } from '../material/entity/material.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { Album } from '../album/entity/album.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { StorageModule } from '../storage/storage.module';
import { MediaAccessService } from './media-access.service';
import { MediaController } from './media.controller';

@Global()
@Module({
  imports: [
    StorageModule,
    TypeOrmModule.forFeature([Material, CustomPage, Album], 'polyv'),
    TypeOrmModule.forFeature([VideoColumn], 'default'),
  ],
  controllers: [MediaController],
  providers: [MediaAccessService],
  exports: [MediaAccessService],
})
export class MediaModule {}
