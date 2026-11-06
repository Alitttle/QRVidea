import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';

export enum TeamMemberRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  EDITOR = 'editor',
  VIEWER = 'viewer',
}

export enum TeamMemberStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  REMOVED = 'removed',
}

export enum TeamTaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  REVIEW = 'review',
  DONE = 'done',
}

export enum TeamTaskPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum TeamShareResourceType {
  MATERIAL = 'material',
  CUSTOM_PAGE = 'custom_page',
  VIDEO = 'video',
}

export enum TeamShareAccessLevel {
  VIEW = 'view',
  COMMENT = 'comment',
  EDIT = 'edit',
}

@Entity('team_workspace', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '团队协作工作区',
})
@Index('uk_team_workspace_owner', ['ownerUserId'], { unique: true })
export class TeamWorkspace {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'owner_user_id', type: 'varchar', length: 50 })
  ownerUserId: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

@Entity('team_member', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '团队协作成员',
})
@Index('uk_team_member_ref', ['workspaceId', 'memberRef'], { unique: true })
@Index('idx_team_member_workspace_status', ['workspaceId', 'status'])
@Index('idx_team_member_email', ['workspaceId', 'email'])
export class TeamMember {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'workspace_id', type: 'varchar', length: 36 })
  workspaceId: string;

  @Column({ name: 'member_ref', type: 'varchar', length: 96 })
  memberRef: string;

  @Column({ name: 'user_id', type: 'varchar', length: 50, nullable: true })
  userId: string | null;

  @Column({ name: 'child_user_id', type: 'varchar', length: 50, nullable: true })
  childUserId: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ name: 'display_name', type: 'varchar', length: 120 })
  displayName: string;

  @Column({ name: 'member_role', type: 'varchar', length: 16 })
  role: TeamMemberRole;

  @Column({ type: 'varchar', length: 16 })
  status: TeamMemberStatus;

  @Column({
    name: 'invited_by_member_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  invitedByMemberId: string | null;

  @Column({ name: 'joined_at', type: 'datetime', precision: 6, nullable: true })
  joinedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

@Entity('team_task', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '团队协作任务',
})
@Index('idx_team_task_workspace_status', ['workspaceId', 'status'])
@Index('idx_team_task_assignee', ['assigneeMemberId'])
export class TeamTask {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'workspace_id', type: 'varchar', length: 36 })
  workspaceId: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'task_status', type: 'varchar', length: 20 })
  status: TeamTaskStatus;

  @Column({ type: 'varchar', length: 16 })
  priority: TeamTaskPriority;

  @Column({
    name: 'assignee_member_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  assigneeMemberId: string | null;

  @Column({
    name: 'creator_member_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  creatorMemberId: string | null;

  @Column({ name: 'due_at', type: 'date', nullable: true })
  dueAt: string | null;

  @Column({ name: 'related_type', type: 'varchar', length: 32, nullable: true })
  relatedType: string | null;

  @Column({ name: 'related_id', type: 'varchar', length: 128, nullable: true })
  relatedId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

@Entity('team_share', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '团队内容共享',
})
@Index('idx_team_share_workspace', ['workspaceId', 'createdAt'])
@Index('idx_team_share_resource', ['resourceType', 'resourceId'])
export class TeamShare {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'workspace_id', type: 'varchar', length: 36 })
  workspaceId: string;

  @Column({ name: 'resource_type', type: 'varchar', length: 32 })
  resourceType: TeamShareResourceType;

  @Column({ name: 'resource_id', type: 'varchar', length: 128 })
  resourceId: string;

  @Column({ name: 'resource_name', type: 'varchar', length: 255 })
  resourceName: string;

  @Column({ name: 'access_level', type: 'varchar', length: 16 })
  accessLevel: TeamShareAccessLevel;

  @Column({
    name: 'shared_by_member_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  sharedByMemberId: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @Column({ name: 'revoked_at', type: 'datetime', precision: 6, nullable: true })
  revokedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;
}

@Entity('team_activity', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '团队协作动态',
})
@Index('idx_team_activity_workspace_time', ['workspaceId', 'createdAt'])
export class TeamActivity {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'workspace_id', type: 'varchar', length: 36 })
  workspaceId: string;

  @Column({
    name: 'actor_member_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  actorMemberId: string | null;

  @Column({ type: 'varchar', length: 64 })
  action: string;

  @Column({ name: 'target_type', type: 'varchar', length: 32 })
  targetType: string;

  @Column({ name: 'target_id', type: 'varchar', length: 128, nullable: true })
  targetId: string | null;

  @Column({ name: 'target_name', type: 'varchar', length: 255 })
  targetName: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  detail: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;
}

@Entity('team_notification', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '团队协作通知',
})
@Index('idx_team_notification_recipient', [
  'recipientMemberId',
  'readAt',
  'createdAt',
])
export class TeamNotification {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'workspace_id', type: 'varchar', length: 36 })
  workspaceId: string;

  @Column({
    name: 'recipient_member_id',
    type: 'varchar',
    length: 36,
  })
  recipientMemberId: string;

  @Column({ name: 'notification_type', type: 'varchar', length: 32 })
  type: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  body: string | null;

  @Column({ name: 'related_type', type: 'varchar', length: 32, nullable: true })
  relatedType: string | null;

  @Column({ name: 'related_id', type: 'varchar', length: 128, nullable: true })
  relatedId: string | null;

  @Column({ name: 'read_at', type: 'datetime', precision: 6, nullable: true })
  readAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;
}
