import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { NEW_PASSWORD_PATTERN, NEW_PASSWORD_MESSAGE } from '../../auth/password-policy';

export class ListUserChildrenQueryDto {
  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页条数', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number = 10;

  @ApiPropertyOptional({ description: '邮箱或用户名关键字' })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class CheckEmailQueryDto {
  @ApiProperty({ description: '子账号邮箱' })
  @IsNotEmpty()
  @IsEmail()
  email: string;
}

export class CreateUserChildrenDto {
  @ApiProperty({ description: '子账号邮箱' })
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty({ description: '密码（明文，服务端 LittleSHA1）' })
  @IsNotEmpty()
  @IsString()
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({ description: '子账号用户名' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  childusername: string;

  @ApiPropertyOptional({ description: '手机号（纯数字，可空）' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^[0-9]*$/, { message: '手机号须为纯数字' })
  childPhone?: string;

  @ApiProperty({ description: '角色 userlevel', example: 1 })
  @Type(() => Number)
  @IsInt()
  userlevel: number;

  @ApiProperty({ description: '过期日期 yyyy-MM-dd' })
  @IsNotEmpty()
  @IsString()
  expiredate: string;

  @ApiPropertyOptional({ description: '是否可看全部视频 Y/N', default: 'Y' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  viewAllVideosEnabled?: 'Y' | 'N';

  @ApiPropertyOptional({ description: '是否允许改密 Y/N', default: 'N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  updatePasswdEnabled?: 'Y' | 'N';

  @ApiPropertyOptional({ description: '是否允许下载原片 Y/N', default: 'N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  downloadSourceFileEnabled?: 'Y' | 'N';

  @ApiPropertyOptional({ description: '允许下载原片的分类 ID，逗号分隔' })
  @IsOptional()
  @IsString()
  downloadSourceFileCataIds?: string;

  @ApiPropertyOptional({ description: '分类 ID（分类者/维护员必填）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cataid?: number;

  @ApiPropertyOptional({ description: '套餐短信预警 Y/N', default: 'N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  alertNotificationEnabled?: 'Y' | 'N';
}

export class UpdateUserChildrenDto {
  @ApiPropertyOptional({ description: '新密码（可选）' })
  @IsOptional()
  @IsString()
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password?: string;

  @ApiProperty({ description: '子账号用户名' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  childusername: string;

  @ApiProperty({ description: '角色 userlevel' })
  @Type(() => Number)
  @IsInt()
  userlevel: number;

  @ApiProperty({ description: '过期日期 yyyy-MM-dd' })
  @IsNotEmpty()
  @IsString()
  expiredate: string;

  @ApiPropertyOptional({ description: '是否可看全部视频 Y/N', default: 'Y' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  viewAllVideosEnabled?: 'Y' | 'N';

  @ApiPropertyOptional({ description: '是否允许改密 Y/N', default: 'N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  updatePasswdEnabled?: 'Y' | 'N';

  @ApiPropertyOptional({ description: '是否允许下载原片 Y/N', default: 'N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  downloadSourceFileEnabled?: 'Y' | 'N';

  @ApiPropertyOptional({ description: '允许下载原片的分类 ID，逗号分隔' })
  @IsOptional()
  @IsString()
  downloadSourceFileCataIds?: string;

  @ApiPropertyOptional({ description: '分类 ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cataid?: number;

  @ApiPropertyOptional({ description: '手机号' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^[0-9]*$/, { message: '手机号须为纯数字' })
  childPhone?: string;

  @ApiPropertyOptional({ description: '套餐短信预警 Y/N', default: 'N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  alertNotificationEnabled?: 'Y' | 'N';
}

export class UpdateAccessDto {
  @ApiProperty({ description: '分类授权类型 0全部/1禁止/2允许' })
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1, 2])
  type: number;

  @ApiPropertyOptional({ description: '禁止分类' })
  @IsOptional()
  @IsString()
  denyCatalog?: string;

  @ApiPropertyOptional({ description: '允许分类' })
  @IsOptional()
  @IsString()
  allowCatalog?: string;

  @ApiPropertyOptional({
    description: 'API 权限，逗号分隔 player,read,upload,manage',
  })
  @IsOptional()
  @IsString()
  permissions?: string;

  @ApiPropertyOptional({ description: '是否启用 Y/N' })
  @IsOptional()
  @IsIn(['Y', 'N'])
  enabled?: string;
}
