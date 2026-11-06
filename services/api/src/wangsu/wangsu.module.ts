import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WangsuCdnController } from './wangsu-cdn.controller';
import { WangsuTrafficService } from './wangsu-traffic.service';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { ResourceCheckModule } from '../resource-check/resource-check.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AvailableTraffic], 'polyv'),
    ResourceCheckModule,
  ],
  controllers: [WangsuCdnController],
  providers: [WangsuTrafficService],
  exports: [WangsuTrafficService],
})
export class WangsuModule {}
