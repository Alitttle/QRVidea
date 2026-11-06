import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { ApiPortResult } from '../common/apiPortResult';
import { RequestWithUser } from '../types/request';
import {
  CreateTeamShareDto,
  CreateTeamTaskDto,
  InviteTeamMemberDto,
  MarkTeamNotificationReadDto,
  UpdateTeamMemberRoleDto,
  UpdateTeamTaskDto,
} from './dto/team-collaboration.dto';
import { TeamCollaborationService } from './team-collaboration.service';

@ApiTags('团队协作')
@ApiExtraModels(
  InviteTeamMemberDto,
  UpdateTeamMemberRoleDto,
  CreateTeamTaskDto,
  UpdateTeamTaskDto,
  CreateTeamShareDto,
  MarkTeamNotificationReadDto,
)
@Controller('team-collaboration')
@UseGuards(ManageAuthGuard)
@ApiSecurity('manage-token')
export class TeamCollaborationController {
  constructor(
    private readonly teamCollaborationService: TeamCollaborationService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: '团队协作总览' })
  @ApiPortResult()
  overview(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.getOverview(req.user);
  }

  @Get('members')
  @ApiOperation({ summary: '团队成员列表' })
  @ApiPortResult()
  members(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.getMembers(req.user);
  }

  @Post('members/invite')
  @ApiOperation({ summary: '邀请已有子账号或邮箱成员' })
  @ApiPortResult()
  invite(
    @Req() req: RequestWithUser,
    @Body() dto: InviteTeamMemberDto,
  ) {
    return this.teamCollaborationService.inviteMember(req.user, dto);
  }

  @Post('members/:memberId/role')
  @ApiOperation({ summary: '更新团队角色' })
  @ApiPortResult()
  updateRole(
    @Req() req: RequestWithUser,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateTeamMemberRoleDto,
  ) {
    return this.teamCollaborationService.updateMemberRole(
      req.user,
      memberId,
      dto,
    );
  }

  @Post('members/:memberId/remove')
  @ApiOperation({ summary: '移除团队成员' })
  @ApiPortResult()
  removeMember(
    @Req() req: RequestWithUser,
    @Param('memberId') memberId: string,
  ) {
    return this.teamCollaborationService.removeMember(req.user, memberId);
  }

  @Get('tasks')
  @ApiOperation({ summary: '团队任务列表' })
  @ApiPortResult()
  tasks(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.listTasks(req.user);
  }

  @Post('tasks')
  @ApiOperation({ summary: '创建团队任务' })
  @ApiPortResult()
  createTask(
    @Req() req: RequestWithUser,
    @Body() dto: CreateTeamTaskDto,
  ) {
    return this.teamCollaborationService.createTask(req.user, dto);
  }

  @Post('tasks/:taskId/update')
  @ApiOperation({ summary: '更新团队任务' })
  @ApiPortResult()
  updateTask(
    @Req() req: RequestWithUser,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTeamTaskDto,
  ) {
    return this.teamCollaborationService.updateTask(req.user, taskId, dto);
  }

  @Post('tasks/:taskId/delete')
  @ApiOperation({ summary: '删除团队任务' })
  @ApiPortResult()
  deleteTask(
    @Req() req: RequestWithUser,
    @Param('taskId') taskId: string,
  ) {
    return this.teamCollaborationService.deleteTask(req.user, taskId);
  }

  @Get('resources')
  @ApiOperation({ summary: '当前工作区可共享的现有内容' })
  @ApiPortResult()
  resources(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.getResources(req.user);
  }

  @Get('shares')
  @ApiOperation({ summary: '团队内容共享列表' })
  @ApiPortResult()
  shares(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.listShares(req.user);
  }

  @Post('shares')
  @ApiOperation({ summary: '共享现有视频、素材或超级二维码' })
  @ApiPortResult()
  createShare(
    @Req() req: RequestWithUser,
    @Body() dto: CreateTeamShareDto,
  ) {
    return this.teamCollaborationService.createShare(req.user, dto);
  }

  @Post('shares/:shareId/revoke')
  @ApiOperation({ summary: '取消内容共享' })
  @ApiPortResult()
  revokeShare(
    @Req() req: RequestWithUser,
    @Param('shareId') shareId: string,
  ) {
    return this.teamCollaborationService.revokeShare(req.user, shareId);
  }

  @Get('activities')
  @ApiOperation({ summary: '团队协作动态' })
  @ApiPortResult()
  activities(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.getActivities(req.user);
  }

  @Get('notifications')
  @ApiOperation({ summary: '当前成员通知列表' })
  @ApiPortResult()
  notifications(@Req() req: RequestWithUser) {
    return this.teamCollaborationService.getNotifications(req.user);
  }

  @Post('notifications/read')
  @ApiOperation({ summary: '标记单条或全部通知已读' })
  @ApiPortResult()
  markNotificationsRead(
    @Req() req: RequestWithUser,
    @Body() dto: MarkTeamNotificationReadDto,
  ) {
    return this.teamCollaborationService.markNotificationRead(req.user, dto);
  }
}
