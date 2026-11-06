import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VideoColumnService } from './video-column.service';
import { VideoColumnController } from './video-column.controller';
import {
  VideoColumn,
  VideoColumnToViewer,
  VideoColumnViewerStat,
} from './entities/video-column.entity';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import {
  ColumnFormTemplate,
  ViewerFormRecord,
} from './entities/column-form-template.entity';
import { VideoColumnLearningMaterial } from './entities/video-column-learning-material.entity';
import { VideoColumnLearningMaterialService } from './video-column-learning-material.service';
import { Classify, VideoSetting } from '../video/entity/video_setting.entity';
import { Material } from '../material/entity/material.entity';
import { VideoModule } from '../video/video.module';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { ViewerService } from '../viewer/viewer.service';
import { VTagService } from '../viewer/vtag.service';
import { VTag } from '../viewer/entity/vtag.entity';
import { ViewerToTag } from '../viewer/entity/viewer-to-tag.entity';
import { JwtService } from '@nestjs/jwt';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { CdnModule } from '../cdn/cdn.module';
import { WhitelistService } from './whitelist.service';
import { ColumnFormTemplateService } from './column-form-template.service';
import { ColumnFormTemplateController } from './column-form-template.controller';
import { ViewerFormController } from './viewer-form.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [
        VideoColumn,
        VideoColumnToViewer,
        VideoColumnViewerStat,
        VideoColumnAccessPermission,
        ColumnFormTemplate,
        ViewerFormRecord,
        VideoColumnLearningMaterial,
        Classify,
        VideoSetting,
        Viewer,
        ViewerOAuth,
        VTag,
        ViewerToTag,
      ],
      'default',
    ),
    TypeOrmModule.forFeature([Material], 'polyv'),
    VideoModule,
    ResourceCheckModule,
    CdnModule,
  ],
  controllers: [
    VideoColumnController,
    ColumnFormTemplateController,
    ViewerFormController,
  ],
  providers: [
    VideoColumnService,
    ColumnFormTemplateService,
    VideoColumnLearningMaterialService,
    ViewerService,
    VTagService,
    JwtService,
    WhitelistService,
  ],
  exports: [
    VideoColumnService,
    WhitelistService,
    ColumnFormTemplateService,
    VideoColumnLearningMaterialService,
    ViewerService,
    VTagService,
  ],
})
export class VideoColumnModule {}
