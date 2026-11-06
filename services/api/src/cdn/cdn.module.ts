import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CdnService } from './cdn.service';
import { MaterialCdnController } from './material-cdn.controller';
import { MaterialCdnService } from './material-cdn.service';
import { MaterialCdnOriginController } from './material-cdn-origin.controller';
import { MaterialCdnOriginService } from './material-cdn-origin.service';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { EoClientService } from '../custom-domain/eo/eo-client.service';
import { EoConfigService } from '../custom-domain/eo/eo-config.service';
import { WatchCdnPurgeService } from './watch-cdn-purge.service';
import { ColumnWatchCdnService } from './column-watch-cdn.service';
import { CustomPageWatchCdnService } from './custom-page-watch-cdn.service';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';

@Module({
  imports: [
    ResourceCheckModule,
    TypeOrmModule.forFeature([CustomDomain], 'polyv'),
    TypeOrmModule.forFeature([VideoColumn], 'default'),
    TypeOrmModule.forFeature([CustomPage], 'polyv'),
  ],
  controllers: [MaterialCdnOriginController, MaterialCdnController],
  providers: [
    CdnService,
    MaterialCdnService,
    MaterialCdnOriginService,
    WatchCdnPurgeService,
    ColumnWatchCdnService,
    CustomPageWatchCdnService,
    EoClientService,
    EoConfigService,
  ],
  exports: [
    CdnService,
    MaterialCdnService,
    WatchCdnPurgeService,
    ColumnWatchCdnService,
    CustomPageWatchCdnService,
  ],
})
export class CdnModule {}
