import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OverviewVideoShareModule } from '../media/overview-video-share.module';
import { StorageModule } from '../storage/storage.module';
import { UserContent } from './content.entity';
import { ContentService } from './content.service';
import { ContentController } from './content.controller';
import { ContentPublicController } from './content-public.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserContent]),
    OverviewVideoShareModule,
    StorageModule,
  ],
  controllers: [ContentController, ContentPublicController],
  providers: [ContentService],
})
export class ContentModule {}
