import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CataService } from './cata.service';
import { CataProfile } from './entity/cata_profile.entity';
import { VideoModule } from '../video/video.module';
import { CataContentItemModule } from '../cata-content-item/cata-content-item.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([CataProfile], 'polyv'),
    forwardRef(() => VideoModule),
    CataContentItemModule,
  ],
  providers: [CataService],
  exports: [CataService],
})
export class CataModule {}
