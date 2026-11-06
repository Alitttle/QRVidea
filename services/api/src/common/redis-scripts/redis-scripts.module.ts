import { Module, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Redis } from 'ioredis';
import { RedisScriptManager } from './script-manager';
import { RedisModule } from '@nestjs-modules/ioredis';
import apollo from '../../config/runtime-settings';
import { buildRedisModuleOptions } from '../../config/data-source';
import stringify from 'json-stable-stringify';

@Module({
  imports: [
    RedisModule.forRootAsync({
      useFactory: async () => {
        const config = await apollo.getRedisSettingWaitUpdated();
        return buildRedisModuleOptions(config);
      },
    }),
  ],
  providers: [RedisScriptManager],
  exports: [RedisScriptManager, RedisModule],
})
export class RedisScriptsModule implements OnModuleInit, OnModuleDestroy {
  private redisConfig: { host: string; port: number; password: string } = {
    host: '',
    port: 0,
    password: '',
  };

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly scriptManager: RedisScriptManager,
  ) {}

  onModuleInit() {
    this.scriptManager.loadScripts(this.redis);
  }

  onModuleDestroy() {
    // 在模块销毁时关闭 Redis 连接
    if (this.redis) {
      this.redis.quit();
    }
  }

  private updateRedisConfig() {
    const newRedisConfig = apollo.getRedisSetting();

    if (stringify(newRedisConfig) === stringify(this.redisConfig)) {
      return;
    }
    this.redisConfig = newRedisConfig;
    // 重新加载脚本
    this.scriptManager.loadScripts(this.redis);
  }
}
