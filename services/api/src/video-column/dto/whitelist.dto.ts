import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsArray,
  IsOptional,
  ValidateNested,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AccessPermissionType } from '../enums/access-permission-type.enum';
import { IsInternationalPhone } from '../../common/is-international-phone';

export class AccessPermissionSettingDto {
  @IsEnum(AccessPermissionType)
  type: AccessPermissionType;

  @IsString()
  @IsNotEmpty()
  value: string; // 权限值（手机号码、标签ID或观众ID）
}

/**
 * 添加专栏观看权限DTO
 */
export class AddAccessPermissionDto {
  @IsInt()
  @Min(1)
  columnId: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AccessPermissionSettingDto)
  settings: AccessPermissionSettingDto[];
}

/**
 * 删除专栏观看权限DTO
 */
export class RemoveAccessPermissionDto {
  @IsInt()
  @Min(1)
  columnId: number;

  @IsEnum(AccessPermissionType)
  @IsOptional()
  type?: AccessPermissionType;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  values?: string[];
}

/**
 * 查询专栏观看权限DTO
 */
export class QueryAccessPermissionDto {
  @IsInt()
  @Min(1)
  columnId: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @IsInt()
  @Min(1)
  @IsOptional()
  pageSize?: number = 20;

  @IsEnum(AccessPermissionType)
  @IsOptional()
  type?: AccessPermissionType;
}

/**
 * 订阅专栏DTO（带手机号码）
 */
export class SubscribeWithPhoneDto {
  @IsString()
  @IsNotEmpty()
  rid: string;

  @IsString()
  @IsNotEmpty()
  @IsInternationalPhone({ message: '手机号格式不正确' })
  phone: string;

  @IsString()
  @IsOptional()
  password?: string; // 如果专栏需要密码
}

/**
 * 检查订阅资格DTO
 */
export class CheckSubscriptionEligibilityDto {
  @IsString()
  @IsNotEmpty()
  rid: string;
}

/**
 * 观看权限响应DTO
 */
export class AccessPermissionResponseDto {
  id: number;
  columnId: number;
  type: AccessPermissionType;
  value: string;
  displayValue?: string; // 用于展示的值（如标签名称、观众昵称等）
  userId: string;
  created_at: Date;
}

/**
 * 查询观看权限响应DTO
 */
export class QueryAccessPermissionResponseDto {
  @ApiProperty({
    description: '观看权限列表',
    type: () => AccessPermissionResponseDto,
    isArray: true,
  })
  list: AccessPermissionResponseDto[];

  total: number;
  page: number;
  pageSize: number;
}

/**
 * 订阅资格检查响应DTO
 */
export class SubscriptionEligibilityResponseDto {
  eligible: boolean; // 是否有资格订阅
  reason?: string; // 如果没有资格，说明原因（可含 #z00x）
  requirePhone?: boolean; // 是否需要填写手机号码
  /** 稳定错误码，如 #z002；requirePhone 时不返回 */
  code?: string;
}
