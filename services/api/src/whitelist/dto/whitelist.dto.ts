import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * 导入白名单DTO
 */
export class ImportWhitelistDto {
  @ApiProperty({
    description: '白名单项列表',
    type: () => WhitelistItemDto,
    isArray: true,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WhitelistItemDto)
  items: WhitelistItemDto[];
}

/**
 * 白名单项DTO
 */
export class WhitelistItemDto {
  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsOptional()
  nickname?: string;

  @IsString()
  @IsOptional()
  realName?: string; // 用户姓名（写入 viewer_to_user）

  @IsString()
  @IsOptional()
  tags?: string; // 逗号分隔的标签名称
}
