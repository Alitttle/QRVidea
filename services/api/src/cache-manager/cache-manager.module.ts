import { Module } from '@nestjs/common';
import { RedisScriptsModule } from '../common/redis-scripts/redis-scripts.module';
import { CacheManagerService } from './cache-manager.service';

/** 依赖全局 ConfigModule.forRoot；Worker 根模块需单独注册 ConfigModule */
@Module({
  imports: [RedisScriptsModule],
  providers: [CacheManagerService],
  exports: [CacheManagerService],
})
export class CacheManagerModule {}
