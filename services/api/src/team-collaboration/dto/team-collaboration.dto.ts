import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  TeamMemberRole,
  TeamShareAccessLevel,
  TeamShareResourceType,
  TeamTaskPriority,
  TeamTaskStatus,
} from '../entities/team-collaboration.entity';

export class InviteTeamMemberDto {
  @ApiPropertyOptional({ description: '已有子账号 ID' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  childUserId?: string;

  @ApiPropertyOptional({ description: '待邀请邮箱' })
  @IsOptional()
  @IsEmail()
  @MaxLength(120)
  email?: string;

  @ApiPropertyOptional({ description: '成员显示名称' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @ApiProperty({
    description: '协作角色',
    enum: [TeamMemberRole.ADMIN, TeamMemberRole.EDITOR, TeamMemberRole.VIEWER],
  })
  @IsEnum(TeamMemberRole)
  role: TeamMemberRole;
}

export class UpdateTeamMemberRoleDto {
  @ApiProperty({
    enum: [TeamMemberRole.ADMIN, TeamMemberRole.EDITOR, TeamMemberRole.VIEWER],
  })
  @IsEnum(TeamMemberRole)
  role: TeamMemberRole;
}

export class CreateTeamTaskDto {
  @ApiProperty({ description: '任务标题' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ description: '任务描述' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ enum: TeamTaskStatus, default: TeamTaskStatus.TODO })
  @IsOptional()
  @IsEnum(TeamTaskStatus)
  status?: TeamTaskStatus;

  @ApiPropertyOptional({
    enum: TeamTaskPriority,
    default: TeamTaskPriority.NORMAL,
  })
  @IsOptional()
  @IsEnum(TeamTaskPriority)
  priority?: TeamTaskPriority;

  @ApiPropertyOptional({ description: '负责人成员 ID' })
  @IsOptional()
  @IsUUID()
  assigneeMemberId?: string | null;

  @ApiPropertyOptional({ description: '截止日期（ISO 日期）' })
  @IsOptional()
  @IsISO8601()
  dueAt?: string | null;

  @ApiPropertyOptional({ description: '关联内容类型' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  relatedType?: string | null;

  @ApiPropertyOptional({ description: '关联内容 ID' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  relatedId?: string | null;
}

export class UpdateTeamTaskDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @ApiPropertyOptional({ enum: TeamTaskStatus })
  @IsOptional()
  @IsEnum(TeamTaskStatus)
  status?: TeamTaskStatus;

  @ApiPropertyOptional({ enum: TeamTaskPriority })
  @IsOptional()
  @IsEnum(TeamTaskPriority)
  priority?: TeamTaskPriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assigneeMemberId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  dueAt?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  relatedType?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  relatedId?: string | null;
}

export class CreateTeamShareDto {
  @ApiProperty({ enum: TeamShareResourceType })
  @IsEnum(TeamShareResourceType)
  resourceType: TeamShareResourceType;

  @ApiProperty({ description: '现有内容 ID' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  resourceId: string;

  @ApiProperty({ enum: TeamShareAccessLevel })
  @IsEnum(TeamShareAccessLevel)
  accessLevel: TeamShareAccessLevel;

  @ApiPropertyOptional({ description: '共享说明' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class MarkTeamNotificationReadDto {
  @ApiPropertyOptional({ description: '指定通知 ID，不传则全部已读' })
  @IsOptional()
  @IsUUID()
  notificationId?: string;
}
