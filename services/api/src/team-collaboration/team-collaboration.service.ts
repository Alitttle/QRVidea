import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { In, IsNull, Repository } from 'typeorm';
import { User } from '../user/entity/user.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { Material } from '../material/entity/material.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { VideoSetting } from '../video/entity/video_setting.entity';
import { ChildUserLevel } from '../common/type';
import { portResult, PortResultType } from '../common/common';
import { RequestWithUser } from '../types/request';
import {
  CreateTeamShareDto,
  CreateTeamTaskDto,
  InviteTeamMemberDto,
  MarkTeamNotificationReadDto,
  UpdateTeamMemberRoleDto,
  UpdateTeamTaskDto,
} from './dto/team-collaboration.dto';
import {
  TeamActivity,
  TeamMember,
  TeamMemberRole,
  TeamMemberStatus,
  TeamNotification,
  TeamShare,
  TeamShareAccessLevel,
  TeamShareResourceType,
  TeamTask,
  TeamTaskPriority,
  TeamTaskStatus,
  TeamWorkspace,
} from './entities/team-collaboration.entity';
import {
  canEditTask,
  getTeamCapabilities,
  normalizeTaskStatus,
} from './team-collaboration.acl';

interface TeamContext {
  workspace: TeamWorkspace;
  member: TeamMember;
  ownerUserId: string;
}

export interface ResourceOption {
  type: TeamShareResourceType;
  id: string;
  name: string;
}

@Injectable()
export class TeamCollaborationService {
  constructor(
    @InjectRepository(TeamWorkspace, 'default')
    private readonly workspaceRepo: Repository<TeamWorkspace>,
    @InjectRepository(TeamMember, 'default')
    private readonly memberRepo: Repository<TeamMember>,
    @InjectRepository(TeamTask, 'default')
    private readonly taskRepo: Repository<TeamTask>,
    @InjectRepository(TeamShare, 'default')
    private readonly shareRepo: Repository<TeamShare>,
    @InjectRepository(TeamActivity, 'default')
    private readonly activityRepo: Repository<TeamActivity>,
    @InjectRepository(TeamNotification, 'default')
    private readonly notificationRepo: Repository<TeamNotification>,
    @InjectRepository(User, 'default')
    private readonly userRepo: Repository<User>,
    @InjectRepository(Material, 'polyv')
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(CustomPage, 'default')
    private readonly customPageRepo: Repository<CustomPage>,
    @InjectRepository(VideoSetting, 'default')
    private readonly videoSettingRepo: Repository<VideoSetting>,
    @InjectRepository(CcUserChildren, 'polyv')
    private readonly childRepo: Repository<CcUserChildren>,
  ) {}

  private ownerId(user: RequestWithUser['user']): string {
    return user.ccUserId || user.userid;
  }

  private displayName(user: RequestWithUser['user']): string {
    return (
      user.childusername ||
      user.name ||
      user.childEmail?.split('@')[0] ||
      user.email?.split('@')[0] ||
      user.username ||
      '用户'
    );
  }

  private email(user: RequestWithUser['user']): string | null {
    return (user.childEmail || user.email || '').trim().toLowerCase() || null;
  }

  private defaultRoleForChild(level: number | null): TeamMemberRole {
    if (level === ChildUserLevel.ADMINISTRATOR) {
      return TeamMemberRole.ADMIN;
    }
    if (level === ChildUserLevel.OPERATOR) {
      return TeamMemberRole.EDITOR;
    }
    return TeamMemberRole.VIEWER;
  }

  private async ensureContext(
    user: RequestWithUser['user'],
  ): Promise<TeamContext | null> {
    const ownerUserId = this.ownerId(user);
    let workspace = await this.workspaceRepo.findOne({
      where: { ownerUserId },
    });
    if (!workspace) {
      const owner = await this.userRepo.findOne({
        where: { userId: ownerUserId },
      });
      workspace = await this.workspaceRepo.save(
        this.workspaceRepo.create({
          id: randomUUID(),
          ownerUserId,
          name:
            owner?.company?.trim() ||
            owner?.name?.trim() ||
            user.name?.trim() ||
            'QRVeo 团队协作',
        }),
      );
    }

    let ownerMember = await this.memberRepo.findOne({
      where: {
        workspaceId: workspace.id,
        memberRef: `owner:${ownerUserId}`,
        status: TeamMemberStatus.ACTIVE,
      },
    });
    if (!ownerMember) {
      const owner = await this.userRepo.findOne({
        where: { userId: ownerUserId },
      });
      ownerMember = await this.memberRepo.save(
        this.memberRepo.create({
          id: randomUUID(),
          workspaceId: workspace.id,
          memberRef: `owner:${ownerUserId}`,
          userId: ownerUserId,
          childUserId: null,
          email: (owner?.email || user.email || '').toLowerCase() || null,
          displayName:
            owner?.name?.trim() ||
            owner?.company?.trim() ||
            this.displayName(user),
          role: TeamMemberRole.OWNER,
          status: TeamMemberStatus.ACTIVE,
          invitedByMemberId: null,
          joinedAt: new Date(),
        }),
      );
    }

    if (!user.childuserid) {
      return { workspace, member: ownerMember, ownerUserId };
    }

    const childEmail = this.email(user);
    const where = [
      {
        workspaceId: workspace.id,
        childUserId: user.childuserid,
        status: In([TeamMemberStatus.ACTIVE, TeamMemberStatus.PENDING]),
      },
      ...(childEmail
        ? [
            {
              workspaceId: workspace.id,
              email: childEmail,
              status: In([TeamMemberStatus.ACTIVE, TeamMemberStatus.PENDING]),
            },
          ]
        : []),
    ];
    let member = await this.memberRepo.findOne({ where });
    if (!member) {
      return null;
    }
    if (
      member.status === TeamMemberStatus.PENDING ||
      !member.childUserId
    ) {
      member = await this.memberRepo.save({
        ...member,
        memberRef: `child:${user.childuserid}`,
        childUserId: user.childuserid,
        email: childEmail || member.email,
        displayName:
          user.childusername?.trim() || member.displayName || this.displayName(user),
        status: TeamMemberStatus.ACTIVE,
        joinedAt: member.joinedAt || new Date(),
      });
    }
    return { workspace, member, ownerUserId };
  }

  private async requireManager(
    context: TeamContext,
  ): Promise<PortResultType<never> | null> {
    if (!getTeamCapabilities(context.member.role).manageMembers) {
      return portResult.fail('当前协作角色无权管理成员') as PortResultType<never>;
    }
    return null;
  }

  private async findActiveMember(
    workspaceId: string,
    memberId: string | null | undefined,
  ): Promise<TeamMember | null> {
    if (!memberId) return null;
    return this.memberRepo.findOne({
      where: {
        id: memberId,
        workspaceId,
        status: TeamMemberStatus.ACTIVE,
      },
    });
  }

  private async addActivity(
    context: TeamContext,
    action: string,
    targetType: string,
    targetId: string | null,
    targetName: string,
    detail?: string | null,
  ): Promise<void> {
    await this.activityRepo.save(
      this.activityRepo.create({
        id: randomUUID(),
        workspaceId: context.workspace.id,
        actorMemberId: context.member.id,
        action,
        targetType,
        targetId,
        targetName,
        detail: detail ?? null,
      }),
    );
  }

  private async sendNotification(
    context: TeamContext,
    recipientMemberId: string,
    type: string,
    title: string,
    body: string | null,
    relatedType: string | null,
    relatedId: string | null,
  ): Promise<void> {
    if (recipientMemberId === context.member.id) return;
    await this.notificationRepo.save(
      this.notificationRepo.create({
        id: randomUUID(),
        workspaceId: context.workspace.id,
        recipientMemberId,
        type,
        title,
        body,
        relatedType,
        relatedId,
        readAt: null,
      }),
    );
  }

  async getOverview(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<Record<string, unknown>>> {
    const context = await this.ensureContext(user);
    if (!context) {
      return portResult.fail('当前账号尚未加入团队协作，请联系主账号邀请');
    }
    const [members, tasks, shares, activities, notifications] =
      await Promise.all([
        this.memberRepo.find({
          where: {
            workspaceId: context.workspace.id,
            status: In([TeamMemberStatus.ACTIVE, TeamMemberStatus.PENDING]),
          },
          order: { createdAt: 'ASC' },
        }),
        this.taskRepo.find({
          where: { workspaceId: context.workspace.id },
          order: { updatedAt: 'DESC' },
          take: 100,
        }),
        this.shareRepo.find({
          where: {
            workspaceId: context.workspace.id,
            revokedAt: IsNull(),
          },
          order: { createdAt: 'DESC' },
          take: 100,
        }),
        this.activityRepo.find({
          where: { workspaceId: context.workspace.id },
          order: { createdAt: 'DESC' },
          take: 30,
        }),
        this.notificationRepo.find({
          where: {
            workspaceId: context.workspace.id,
            recipientMemberId: context.member.id,
          },
          order: { createdAt: 'DESC' },
          take: 30,
        }),
      ]);

    const taskCounts = Object.values(TeamTaskStatus).reduce(
      (result, status) => {
        result[status] = tasks.filter((task) => task.status === status).length;
        return result;
      },
      {} as Record<TeamTaskStatus, number>,
    );
    const activeMembers = members.filter(
      (member) => member.status === TeamMemberStatus.ACTIVE,
    );

    return portResult.success('', {
      workspace: {
        id: context.workspace.id,
        name: context.workspace.name,
        ownerUserId: context.workspace.ownerUserId,
      },
      me: context.member,
      capabilities: getTeamCapabilities(context.member.role),
      members,
      tasks,
      shares,
      activities,
      notifications,
      stats: {
        memberCount: activeMembers.length,
        pendingInviteCount: members.length - activeMembers.length,
        taskCount: tasks.length,
        doneTaskCount: taskCounts[TeamTaskStatus.DONE] || 0,
        shareCount: shares.length,
        unreadNotificationCount: notifications.filter(
          (notification) => !notification.readAt,
        ).length,
        taskCounts,
      },
      candidates: getTeamCapabilities(context.member.role).manageMembers
        ? await this.getCandidatesInternal(context)
        : [],
    });
  }

  private async getCandidatesInternal(
    context: TeamContext,
  ): Promise<Array<Record<string, unknown>>> {
    const children = await this.childRepo.find({
      where: { userid: context.ownerUserId },
      order: { createdTime: 'ASC' },
    });
    const members = await this.memberRepo.find({
      where: {
        workspaceId: context.workspace.id,
        status: In([TeamMemberStatus.ACTIVE, TeamMemberStatus.PENDING]),
      },
    });
    return children.map((child) => {
      const existing = members.find(
        (member) =>
          member.childUserId === child.childuserid ||
          (!!child.childemail &&
            member.email === child.childemail.toLowerCase()),
      );
      return {
        childUserId: child.childuserid,
        displayName: child.childusername || child.childemail || child.childuserid,
        email: child.childemail,
        userlevel: child.userlevel,
        teamMemberId: existing?.id || null,
        teamRole: existing?.role || null,
        status: existing?.status || null,
      };
    });
  }

  async getMembers(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<TeamMember[]>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    return portResult.success(
      '',
      await this.memberRepo.find({
        where: {
          workspaceId: context.workspace.id,
          status: In([TeamMemberStatus.ACTIVE, TeamMemberStatus.PENDING]),
        },
        order: { createdAt: 'ASC' },
      }),
    );
  }

  async inviteMember(
    user: RequestWithUser['user'],
    dto: InviteTeamMemberDto,
  ): Promise<PortResultType<TeamMember>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const denied = await this.requireManager(context);
    if (denied) return denied as PortResultType<TeamMember>;

    let child: CcUserChildren | null = null;
    if (dto.childUserId) {
      child = await this.childRepo.findOne({
        where: {
          childuserid: dto.childUserId,
          userid: context.ownerUserId,
        },
      });
      if (!child) return portResult.fail('所选子账号不存在或不属于当前主账号');
    } else if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      child = await this.childRepo.findOne({
        where: { childemail: email, userid: context.ownerUserId },
      });
    }

    const email = (child?.childemail || dto.email || '').trim().toLowerCase();
    if (!child && !email) {
      return portResult.fail('请选择已有子账号或填写邀请邮箱');
    }
    const memberRef = child
      ? `child:${child.childuserid}`
      : `invite:${email}`;
    const existing = await this.memberRepo.findOne({
      where: [
        { workspaceId: context.workspace.id, memberRef },
        ...(email
          ? [{ workspaceId: context.workspace.id, email }]
          : []),
      ],
    });
    if (
      existing &&
      existing.status !== TeamMemberStatus.REMOVED
    ) {
      return portResult.fail(
        existing.status === TeamMemberStatus.PENDING
          ? '该邮箱已在邀请列表中'
          : '该成员已在团队中',
      );
    }

    const member = existing || this.memberRepo.create({ id: randomUUID() });
    Object.assign(member, {
      workspaceId: context.workspace.id,
      memberRef,
      userId: null,
      childUserId: child?.childuserid || null,
      email: email || null,
      displayName:
        dto.displayName?.trim() ||
        child?.childusername?.trim() ||
        email.split('@')[0] ||
        '新成员',
      role: this.normalizeInviteRole(dto.role),
      status: child ? TeamMemberStatus.ACTIVE : TeamMemberStatus.PENDING,
      invitedByMemberId: context.member.id,
      joinedAt: child ? new Date() : null,
    });
    const saved = await this.memberRepo.save(member);
    await this.addActivity(
      context,
      child ? 'member_joined' : 'member_invited',
      'member',
      saved.id,
      saved.displayName,
      saved.role,
    );
    if (saved.status === TeamMemberStatus.ACTIVE) {
      await this.sendNotification(
        context,
        saved.id,
        'member_joined',
        saved.displayName,
        null,
        'member',
        saved.id,
      );
    }
    return portResult.success(
      child ? '成员已加入团队' : '邀请已创建',
      saved,
    );
  }

  private normalizeInviteRole(role: TeamMemberRole): TeamMemberRole {
    if (
      role === TeamMemberRole.ADMIN ||
      role === TeamMemberRole.EDITOR ||
      role === TeamMemberRole.VIEWER
    ) {
      return role;
    }
    return TeamMemberRole.VIEWER;
  }

  async updateMemberRole(
    user: RequestWithUser['user'],
    memberId: string,
    dto: UpdateTeamMemberRoleDto,
  ): Promise<PortResultType<TeamMember>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const denied = await this.requireManager(context);
    if (denied) return denied as PortResultType<TeamMember>;
    const member = await this.memberRepo.findOne({
      where: { id: memberId, workspaceId: context.workspace.id },
    });
    if (!member) return portResult.fail('成员不存在');
    if (member.role === TeamMemberRole.OWNER) {
      return portResult.fail('工作区所有者角色不可修改');
    }
    const role = this.normalizeInviteRole(dto.role);
    if (role === TeamMemberRole.ADMIN && context.member.role !== TeamMemberRole.OWNER) {
      return portResult.fail('仅工作区所有者可授予管理员角色');
    }
    if (
      context.member.role === TeamMemberRole.ADMIN &&
      member.role === TeamMemberRole.ADMIN
    ) {
      return portResult.fail('管理员不能修改其他管理员');
    }
    const previousRole = member.role;
    member.role = role;
    const saved = await this.memberRepo.save(member);
    await this.addActivity(
      context,
      'member_role_changed',
      'member',
      saved.id,
      saved.displayName,
      `${previousRole}->${role}`,
    );
    await this.sendNotification(
      context,
      saved.id,
      'role_changed',
      saved.displayName,
      role,
      'member',
      saved.id,
    );
    return portResult.success('角色已更新', saved);
  }

  async removeMember(
    user: RequestWithUser['user'],
    memberId: string,
  ): Promise<PortResultType<{ id: string }>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const denied = await this.requireManager(context);
    if (denied) return denied as PortResultType<{ id: string }>;
    const member = await this.memberRepo.findOne({
      where: { id: memberId, workspaceId: context.workspace.id },
    });
    if (!member) return portResult.fail('成员不存在');
    if (
      member.role === TeamMemberRole.OWNER ||
      member.id === context.member.id
    ) {
      return portResult.fail('工作区所有者不可移除，也不能移除自己');
    }
    if (
      context.member.role === TeamMemberRole.ADMIN &&
      member.role === TeamMemberRole.ADMIN
    ) {
      return portResult.fail('管理员不能移除其他管理员');
    }
    member.status = TeamMemberStatus.REMOVED;
    await this.memberRepo.save(member);
    await this.addActivity(
      context,
      'member_removed',
      'member',
      member.id,
      member.displayName,
    );
    return portResult.success('成员已移除', { id: member.id });
  }

  async listTasks(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<TeamTask[]>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    return portResult.success(
      '',
      await this.taskRepo.find({
        where: { workspaceId: context.workspace.id },
        order: { updatedAt: 'DESC' },
      }),
    );
  }

  async createTask(
    user: RequestWithUser['user'],
    dto: CreateTeamTaskDto,
  ): Promise<PortResultType<TeamTask>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    if (!getTeamCapabilities(context.member.role).createTasks) {
      return portResult.fail('当前协作角色无权创建任务');
    }
    const assignee = dto.assigneeMemberId
      ? await this.findActiveMember(
          context.workspace.id,
          dto.assigneeMemberId,
        )
      : context.member;
    if (!assignee) return portResult.fail('负责人不在当前团队中');
    const task = await this.taskRepo.save(
      this.taskRepo.create({
        id: randomUUID(),
        workspaceId: context.workspace.id,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        status: normalizeTaskStatus(dto.status),
        priority: dto.priority || TeamTaskPriority.NORMAL,
        assigneeMemberId: assignee.id,
        creatorMemberId: context.member.id,
        dueAt: dto.dueAt ? dto.dueAt.slice(0, 10) : null,
        relatedType: dto.relatedType || null,
        relatedId: dto.relatedId || null,
      }),
    );
    await this.addActivity(
      context,
      'task_created',
      'task',
      task.id,
      task.title,
    );
    await this.sendNotification(
      context,
      assignee.id,
      'task_assigned',
      task.title,
      task.description,
      'task',
      task.id,
    );
    return portResult.success('任务已创建', task);
  }

  async updateTask(
    user: RequestWithUser['user'],
    taskId: string,
    dto: UpdateTeamTaskDto,
  ): Promise<PortResultType<TeamTask>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const task = await this.taskRepo.findOne({
      where: { id: taskId, workspaceId: context.workspace.id },
    });
    if (!task) return portResult.fail('任务不存在');
    if (!canEditTask(context.member.role, context.member.id, task)) {
      return portResult.fail('当前协作角色无权修改该任务');
    }
    if (dto.assigneeMemberId !== undefined && dto.assigneeMemberId) {
      const assignee = await this.findActiveMember(
        context.workspace.id,
        dto.assigneeMemberId,
      );
      if (!assignee) return portResult.fail('负责人不在当前团队中');
    }
    const previousAssignee = task.assigneeMemberId;
    if (dto.title !== undefined) task.title = dto.title.trim();
    if (dto.description !== undefined) {
      task.description = dto.description?.trim() || null;
    }
    if (dto.status !== undefined) task.status = dto.status;
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.assigneeMemberId !== undefined) {
      task.assigneeMemberId = dto.assigneeMemberId || null;
    }
    if (dto.dueAt !== undefined) {
      task.dueAt = dto.dueAt ? dto.dueAt.slice(0, 10) : null;
    }
    if (dto.relatedType !== undefined) task.relatedType = dto.relatedType;
    if (dto.relatedId !== undefined) task.relatedId = dto.relatedId;
    const saved = await this.taskRepo.save(task);
    await this.addActivity(
      context,
      saved.status === TeamTaskStatus.DONE ? 'task_completed' : 'task_updated',
      'task',
      saved.id,
      saved.title,
    );
    if (
      saved.assigneeMemberId &&
      saved.assigneeMemberId !== previousAssignee
    ) {
      await this.sendNotification(
        context,
        saved.assigneeMemberId,
        'task_assigned',
        saved.title,
        saved.description,
        'task',
        saved.id,
      );
    }
    return portResult.success('任务已更新', saved);
  }

  async deleteTask(
    user: RequestWithUser['user'],
    taskId: string,
  ): Promise<PortResultType<{ id: string }>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const task = await this.taskRepo.findOne({
      where: { id: taskId, workspaceId: context.workspace.id },
    });
    if (!task) return portResult.fail('任务不存在');
    const manager =
      context.member.role === TeamMemberRole.OWNER ||
      context.member.role === TeamMemberRole.ADMIN;
    if (!manager && task.creatorMemberId !== context.member.id) {
      return portResult.fail('当前协作角色无权删除该任务');
    }
    await this.taskRepo.remove(task);
    await this.addActivity(
      context,
      'task_deleted',
      'task',
      task.id,
      task.title,
    );
    return portResult.success('任务已删除', { id: task.id });
  }

  async getResources(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<ResourceOption[]>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const [materials, pages, videos] = await Promise.all([
      this.materialRepo.find({
        where: { userid: context.ownerUserId, status: 'success' },
        order: { ptime: 'DESC' },
        take: 100,
      }),
      this.customPageRepo.find({
        where: { userid: context.ownerUserId },
        order: { lmodify: 'DESC' },
        take: 100,
      }),
      this.videoSettingRepo.find({
        where: { userId: context.ownerUserId },
        take: 100,
      }),
    ]);
    return portResult.success('', [
      ...materials.map((item) => ({
        type: TeamShareResourceType.MATERIAL,
        id: item.materialId,
        name: item.title || item.originalFilename,
      })),
      ...pages.map((item) => ({
        type: TeamShareResourceType.CUSTOM_PAGE,
        id: item.id,
        name: item.pageName,
      })),
      ...videos.map((item) => ({
        type: TeamShareResourceType.VIDEO,
        id: item.video_pool_id,
        name: item.title || item.video_pool_id,
      })),
    ]);
  }

  private async resolveResource(
    context: TeamContext,
    type: TeamShareResourceType,
    resourceId: string,
  ): Promise<string | null> {
    if (type === TeamShareResourceType.MATERIAL) {
      const material = await this.materialRepo.findOne({
        where: {
          materialId: resourceId,
          userid: context.ownerUserId,
          status: 'success',
        },
      });
      return material
        ? material.title || material.originalFilename || material.materialId
        : null;
    }
    if (type === TeamShareResourceType.CUSTOM_PAGE) {
      const page = await this.customPageRepo.findOne({
        where: { id: resourceId, userid: context.ownerUserId },
      });
      return page?.pageName || null;
    }
    const video = await this.videoSettingRepo.findOne({
      where: { video_pool_id: resourceId, userId: context.ownerUserId },
    });
    return video ? video.title || video.video_pool_id : null;
  }

  async listShares(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<TeamShare[]>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    return portResult.success(
      '',
      await this.shareRepo.find({
        where: {
          workspaceId: context.workspace.id,
          revokedAt: IsNull(),
        },
        order: { createdAt: 'DESC' },
      }),
    );
  }

  async createShare(
    user: RequestWithUser['user'],
    dto: CreateTeamShareDto,
  ): Promise<PortResultType<TeamShare>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    if (!getTeamCapabilities(context.member.role).createShares) {
      return portResult.fail('当前协作角色无权共享内容');
    }
    const resourceName = await this.resolveResource(
      context,
      dto.resourceType,
      dto.resourceId,
    );
    if (!resourceName) {
      return portResult.fail('共享内容不存在或不属于当前工作区');
    }
    const share = await this.shareRepo.save(
      this.shareRepo.create({
        id: randomUUID(),
        workspaceId: context.workspace.id,
        resourceType: dto.resourceType,
        resourceId: dto.resourceId,
        resourceName,
        accessLevel: dto.accessLevel || TeamShareAccessLevel.VIEW,
        sharedByMemberId: context.member.id,
        note: dto.note?.trim() || null,
        revokedAt: null,
      }),
    );
    await this.addActivity(
      context,
      'share_created',
      'share',
      share.id,
      share.resourceName,
      share.resourceType,
    );
    const members = await this.memberRepo.find({
      where: {
        workspaceId: context.workspace.id,
        status: TeamMemberStatus.ACTIVE,
      },
    });
    await Promise.all(
      members.map((member) =>
        this.sendNotification(
          context,
          member.id,
          'share_created',
          share.resourceName,
          dto.note?.trim() || null,
          'share',
          share.id,
        ),
      ),
    );
    return portResult.success('内容已共享', share);
  }

  async revokeShare(
    user: RequestWithUser['user'],
    shareId: string,
  ): Promise<PortResultType<{ id: string }>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const share = await this.shareRepo.findOne({
      where: {
        id: shareId,
        workspaceId: context.workspace.id,
        revokedAt: IsNull(),
      },
    });
    if (!share) return portResult.fail('共享记录不存在');
    const capabilities = getTeamCapabilities(context.member.role);
    if (
      !capabilities.revokeAnyShare &&
      share.sharedByMemberId !== context.member.id
    ) {
      return portResult.fail('当前协作角色无权取消该共享');
    }
    share.revokedAt = new Date();
    await this.shareRepo.save(share);
    await this.addActivity(
      context,
      'share_revoked',
      'share',
      share.id,
      share.resourceName,
    );
    return portResult.success('已取消共享', { id: share.id });
  }

  async getActivities(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<TeamActivity[]>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    return portResult.success(
      '',
      await this.activityRepo.find({
        where: { workspaceId: context.workspace.id },
        order: { createdAt: 'DESC' },
        take: 100,
      }),
    );
  }

  async getNotifications(
    user: RequestWithUser['user'],
  ): Promise<PortResultType<TeamNotification[]>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    return portResult.success(
      '',
      await this.notificationRepo.find({
        where: {
          workspaceId: context.workspace.id,
          recipientMemberId: context.member.id,
        },
        order: { createdAt: 'DESC' },
        take: 100,
      }),
    );
  }

  async markNotificationRead(
    user: RequestWithUser['user'],
    dto: MarkTeamNotificationReadDto,
  ): Promise<PortResultType<{ updated: number }>> {
    const context = await this.ensureContext(user);
    if (!context) return portResult.fail('当前账号尚未加入团队协作');
    const criteria = dto.notificationId
      ? {
          id: dto.notificationId,
          workspaceId: context.workspace.id,
          recipientMemberId: context.member.id,
          readAt: IsNull(),
        }
      : {
          workspaceId: context.workspace.id,
          recipientMemberId: context.member.id,
          readAt: IsNull(),
        };
    const result = await this.notificationRepo.update(criteria, {
      readAt: new Date(),
    });
    return portResult.success('通知已读', {
      updated: result.affected || 0,
    });
  }
}
