import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisScriptsModule } from '../common/redis-scripts/redis-scripts.module';
import apollo from '../config/runtime-settings';
import {
  analyticsConnectionEntities,
  cuplayerConnectionEntities,
  polyvConnectionEntities,
} from '../config/typeorm-connection-entities';
import { HealthController } from '../health/health.controller';
import { HealthService } from '../health/health.service';

@Module({
  imports: [
    RedisScriptsModule,
    TypeOrmModule.forRootAsync({
      name: 'default',
      useFactory: () => {
        const cuplayerConfig = apollo.getCuplayerMysqlSetting();
        return {
          ...cuplayerConfig,
          entities: cuplayerConnectionEntities,
        };
      },
    }),
    TypeOrmModule.forRootAsync({
      name: 'polyv',
      useFactory: () => {
        const polyvConfig = apollo.getPrimaryMysqlSetting();
        return {
          ...polyvConfig,
          entities: polyvConnectionEntities,
        };
      },
    }),
    TypeOrmModule.forRootAsync({
      name: 'analytics',
      useFactory: () => {
        const analyticsConfig = apollo.getAnalyticsMysqlSetting();
        return {
          ...analyticsConfig,
          entities: analyticsConnectionEntities,
        };
      },
    }),
  ],
  controllers: [HealthController],
  providers: [HealthService],
})
export class WorkerAPIModule {}
