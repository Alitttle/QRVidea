import { Module, forwardRef } from '@nestjs/common';
import { MaterialService } from './material.service';
import { MaterialTagService } from './material-tag.service';
import { MaterialController } from './material.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Material } from './entity/material.entity';
import { MaterialGroup } from './entity/material-group.entity';
import { MaterialTag } from './entity/material-tag.entity';
import { MaterialToTag } from './entity/material-to-tag.entity';
import { MaterialReplaceLog } from './entity/material-replace-log.entity';
import { MaterialPreviewController } from './material-preview.controller';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { VideoModule } from '../video/video.module';
import { CdnModule } from '../cdn/cdn.module';
import { CosCoreModule } from '../cos/cos-core.module';
import { VideoColumnLearningMaterial } from '../video-column/entities/video-column-learning-material.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [Material, MaterialGroup, MaterialTag, MaterialToTag, MaterialReplaceLog],
      'polyv',
    ),
    // 素材删除预检需直查「专栏学习资料」关联表（§4.3.3 / D11），
    // 关系表与 video_column 均在默认（cuplayer）库
    TypeOrmModule.forFeature(
      [VideoColumnLearningMaterial, VideoColumn],
      'default',
    ),
    ResourceCheckModule,
    forwardRef(() => VideoModule),
    // 不 import CosModule：CosModule → VideoColumnModule → VideoModule → MaterialModule 会形成
    // ESM 循环。CosCoreModule 只提供 CosService + StorageProviderFactory，不含专栏模块。
    CosCoreModule,
    CdnModule,
  ],
  controllers: [MaterialController, MaterialPreviewController],
  providers: [MaterialService, MaterialTagService, AliOssService],
  exports: [MaterialService, MaterialTagService],
})
export class MaterialModule {}
