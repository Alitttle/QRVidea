import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const SUPER_VIDEO_REVIEW_FILTERS = [
  'pending',
  'reviewing',
  'approved',
  'rejected',
  'forbidden',
  'all',
] as const;

export type SuperVideoReviewFilter =
  (typeof SUPER_VIDEO_REVIEW_FILTERS)[number];

export class SuperVideoReviewQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @ApiPropertyOptional({ enum: SUPER_VIDEO_REVIEW_FILTERS })
  @IsOptional()
  @IsIn(SUPER_VIDEO_REVIEW_FILTERS)
  status?: SuperVideoReviewFilter = 'pending';

  @ApiPropertyOptional({ description: '视频标题、视频ID或账号ID' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  keyword?: string;

  @ApiPropertyOptional({ description: '按B端账号筛选' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  userid?: string;
}

export class SuperVideoReviewActionDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  action: 'approve' | 'reject';

  @ApiPropertyOptional({ description: '驳回或审核备注' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class SuperVideoAuditLogQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @ApiPropertyOptional({ description: '视频ID或账号ID' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  keyword?: string;

  @ApiPropertyOptional({ enum: ['approve', 'reject'] })
  @IsOptional()
  @IsIn(['approve', 'reject'])
  action?: 'approve' | 'reject';
}
