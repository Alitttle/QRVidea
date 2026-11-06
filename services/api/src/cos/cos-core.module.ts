import { Module } from '@nestjs/common';
import { CosService } from './cos.service';
import { StorageModule } from '../storage/storage.module';

/** 导出 CosService + Storage，避免 EncoderModule 间接依赖 VideoColumnModule 引发循环引用 */
@Module({
  imports: [StorageModule],
  providers: [CosService],
  exports: [CosService, StorageModule],
})
export class CosCoreModule {}
