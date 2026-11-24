import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NEW_PASSWORD_PATTERN, NEW_PASSWORD_MESSAGE } from '../../auth/password-policy';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class UserInfoVO {
  @ApiProperty({ description: 'User email' })
  email: string | null;

  @ApiProperty({ description: 'User name' })
  name: string;

  @ApiProperty({ description: 'User job' })
  job?: string;

  @ApiProperty({ description: 'User QQ' })
  qq: string;

  @ApiProperty({ description: 'User telephone' })
  telephone: string;

  @ApiProperty({ description: 'User company' })
  company: string;

  @ApiProperty({ description: 'User business' })
  business: string;

  @ApiProperty({ description: 'Team scale' })
  teamScale: string;

  @ApiProperty({ description: 'Whether is cuplayer register user' })
  cuplayerRegisterUser: boolean;

  @ApiProperty({ description: 'Account type' })
  accountType: string | null;

  @ApiPropertyOptional({ description: 'Current package service expiration' })
  serviceExpiration?: string | Date | null;

  packagetypeId?: number | null;

  packagetypeName?: string | null;

  @ApiPropertyOptional({ description: '是否为子账号 Y/N' })
  isChild?: string;

  @ApiPropertyOptional({ description: '子账号 ID' })
  childuserid?: string;

  @ApiPropertyOptional({ description: '子账号用户名' })
  childusername?: string;

  @ApiPropertyOptional({ description: '子账号邮箱' })
  childEmail?: string;

  @ApiPropertyOptional({ description: '子账号角色 userlevel' })
  userlevel?: string | number;
}

export class UpdateProfileDto {
  /** 库表可为空；只读展示也可能为空，避免校验挡死保存 */
  @ApiPropertyOptional({ description: '公司名称' })
  @IsOptional()
  @IsString()
  orgName?: string;

  @ApiProperty({ description: '联系人' })
  @IsNotEmpty()
  @IsString()
  contactName: string;

  /** 库表可为空；表单可能禁用未改 */
  @ApiPropertyOptional({ description: '联系电话' })
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional({ description: '行业' })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional({ description: '规模' })
  @IsOptional()
  @IsString()
  scale?: string;

  @ApiPropertyOptional({ description: '网站' })
  @IsOptional()
  @IsString()
  website?: string;
}

export class ChangeUserPasswordDto {
  @ApiProperty({ description: '旧密码' })
  @IsNotEmpty()
  @IsString()
  oldpassword: string;

  @ApiProperty({ description: '新密码' })
  @IsNotEmpty()
  @IsString()
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({ description: '确认新密码' })
  @IsNotEmpty()
  @IsString()
  confirmPassword: string;
}

export class SetPasswordDto {
  @ApiProperty({ description: '新密码' })
  @IsNotEmpty()
  @IsString()
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({ description: '确认新密码' })
  @IsNotEmpty()
  @IsString()
  confirmPassword: string;
}
