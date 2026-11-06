import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomPage } from './entity/custom-page.entity';
import { User } from '../user/entity/user.entity';
import { CustomPageService } from './custom-page.service';
import { CustomPageController } from './custom-page.controller';
import { CosModule } from '../cos/cos.module';
import { CdnModule } from '../cdn/cdn.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([CustomPage], 'polyv'),
    TypeOrmModule.forFeature([User], 'default'),
    CosModule,
    CdnModule,
  ],
  controllers: [CustomPageController],
  providers: [CustomPageService],
  exports: [CustomPageService],
})
export class CustomPageModule {}
