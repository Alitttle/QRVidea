import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entity/user.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { Material } from '../material/entity/material.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';
import {
  TeamActivity,
  TeamMember,
  TeamNotification,
  TeamShare,
  TeamTask,
  TeamWorkspace,
} from './entities/team-collaboration.entity';
import { TeamCollaborationController } from './team-collaboration.controller';
import { TeamCollaborationService } from './team-collaboration.service';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [
        TeamWorkspace,
        TeamMember,
        TeamTask,
        TeamShare,
        TeamActivity,
        TeamNotification,
        User,
        CustomPage,
        VideoSetting,
      ],
      'default',
    ),
    TypeOrmModule.forFeature([CcUserChildren, Material], 'polyv'),
  ],
  controllers: [TeamCollaborationController],
  providers: [TeamCollaborationService],
  exports: [TeamCollaborationService],
})
export class TeamCollaborationModule {}
