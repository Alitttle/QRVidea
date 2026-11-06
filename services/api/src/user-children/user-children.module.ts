import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { User } from '../user/entity/user.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { Packagetype } from '../user/entity/packagetype.entity';
import { UserPackageService } from '../user/user-package.service';
import { PackagetypeService } from '../user/packagetype.service';
import { ChildApplication } from './entities/application.entity';
import { ChildrenAreaAccess } from './entities/children-area-access.entity';
import { UserChildrenController } from './user-children.controller';
import { UserChildrenService } from './user-children.service';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [
        CcUserChildren,
        ChildApplication,
        ChildrenAreaAccess,
        AvailableTraffic,
        Packagetype,
      ],
      'polyv',
    ),
    TypeOrmModule.forFeature([User], 'default'),
  ],
  controllers: [UserChildrenController],
  providers: [UserChildrenService, UserPackageService, PackagetypeService],
  exports: [UserChildrenService],
})
export class UserChildrenModule {}
