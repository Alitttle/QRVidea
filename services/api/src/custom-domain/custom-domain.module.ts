import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { Album } from '../album/entity/album.entity';
import { Material } from '../material/entity/material.entity';
import { VideoColumnModule } from '../video-column/video-column.module';
import { CustomDomain } from './entity/custom-domain.entity';
import { CustomDomainService } from './custom-domain.service';
import {
  CustomDomainController,
  CustomDomainPublicController,
} from './custom-domain.controller';
import { WatchResolverController } from './watch-resolver.controller';
import { WatchResolverService } from './watch-resolver.service';
import { EoClientService } from './eo/eo-client.service';
import { EoConfigService } from './eo/eo-config.service';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [CustomDomain, CustomPage, Album, Material],
      'polyv',
    ),
    VideoColumnModule,
  ],
  controllers: [
    CustomDomainController,
    CustomDomainPublicController,
    WatchResolverController,
  ],
  providers: [
    CustomDomainService,
    WatchResolverService,
    EoClientService,
    EoConfigService,
  ],
  exports: [CustomDomainService, EoConfigService, WatchResolverService],
})
export class CustomDomainModule {}
