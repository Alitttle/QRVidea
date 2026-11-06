import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsInt, Min, Max, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';

export class GetViewerListDto {
  @ApiProperty({
    description: '页码，从1开始',
    example: 1,
    required: false,
    default: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiProperty({
    description: '每页大小，最大100',
    example: 20,
    required: false,
    default: 20,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;

  @ApiProperty({
    description: '昵称搜索（模糊匹配）',
    example: '张三',
    required: false,
  })
  @IsOptional()
  @IsString()
  nickname?: string;

  @ApiProperty({
    description: '标签ID列表，支持多标签搜索（逗号分隔）',
    example:
      '550e8400-e29b-41d4-a716-446655440001,550e8400-e29b-41d4-a716-446655440002',
    required: false,
  })
  @IsOptional()
  @IsString()
  tagIds?: string;

  @ApiProperty({
    description:
      '是否已激活（超级管理员列表用：Y-仅已激活，N-仅未激活，不传-全部）',
    example: 'Y',
    required: false,
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'], { message: 'isActivated 只能为 Y 或 N' })
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const v = String(value).toUpperCase();
    return v === 'Y' || v === 'N' ? v : undefined;
  })
  isActivated?: 'Y' | 'N';

  @ApiProperty({
    description: '按账号筛选（超级管理员下钻）',
    example: 'polyv-test-001',
    required: false,
  })
  @IsOptional()
  @IsString()
  userId?: string;
}
