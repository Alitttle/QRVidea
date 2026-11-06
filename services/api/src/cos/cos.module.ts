import { Module } from '@nestjs/common';
import { CosService } from './cos.service';
import { CosController } from './cos.controller';
import { VideoColumnModule } from '../video-column/video-column.module';
import { CosCoreModule } from './cos-core.module';

@Module({
  imports: [CosCoreModule, VideoColumnModule],
  controllers: [CosController],
  exports: [CosCoreModule],
})
export class CosModule {}
