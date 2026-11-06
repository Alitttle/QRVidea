import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisModule } from '@nestjs-modules/ioredis';
import { SpaceCheckController } from './space-check.controller';
import { PaymentPackageContextController } from './payment-package-context.controller';
import { PackageServiceContextService } from './package-service-context.service';
import { OvpSessionAuthService } from '../auth/services/ovp-session-auth.service';
import { OvpSessionGuard } from '../auth/guards/ovp-session.guard';
import { UserResourceAvailableService } from './user-resource-available-service';
import { SpaceStatManager } from './space-stat-manager.service';
import { FlowManager } from './flow-manager.service';
import { UserConfigManager } from './user-config-manager.service';
import { UserService } from '../user/user.service';
import { SpaceStat } from './entity/space-stat.entity';
import { Flow } from './entity/flow.entity';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import { User } from '../user/entity/user.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { PackagetypeService } from '../user/packagetype.service';
import { Packagetype } from '../user/entity/packagetype.entity';
import { UserPackageService } from '../user/user-package.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import apollo from '../config/runtime-settings';
import { buildRedisModuleOptions } from '../config/data-source';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule,
    RedisModule.forRootAsync({
      useFactory: async () => {
        const config = await apollo.getRedisSettingWaitUpdated();
        return buildRedisModuleOptions(config);
      },
    }),
    TypeOrmModule.forFeature(
      [
        UserConfigEntity,
        SpaceStat,
        Flow,
        AvailableTraffic,
        CcUserChildren,
        Packagetype,
      ],
      'polyv',
    ),
    TypeOrmModule.forFeature([User], 'default'),
  ],
  controllers: [SpaceCheckController, PaymentPackageContextController],
  providers: [
    PackageServiceContextService,
    OvpSessionAuthService,
    OvpSessionGuard,
    UserResourceAvailableService,
    SpaceStatManager,
    FlowManager,
    UserConfigManager,
    UserService,
    PackagetypeService,
    UserPackageService,
    PackageEntitlementService,
    CacheManagerService,
  ],
  exports: [
    UserResourceAvailableService,
    SpaceStatManager,
    FlowManager,
    UserPackageService,
    UserService,
    PackagetypeService,
    PackageEntitlementService,
    CacheManagerService,
  ],
})
export class ResourceCheckModule {}
