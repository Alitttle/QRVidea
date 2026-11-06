import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { HealthRuleSeverity } from '../services/health-rule.types';

export class PlatformAccountSnapshotQueryDto {
  @ApiPropertyOptional({
    description: '页码，从 1 开始',
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: '每页条数',
    default: 20,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @ApiPropertyOptional({
    description: '关键词（支持 company/name/userid 模糊匹配）',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({
    description: '套餐类型（packagetype.id）',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === '' || value === null || value === undefined) {
      return undefined;
    }
    const parsed = Number(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  })
  @IsInt()
  planType?: number;
}

export class PlatformAccountSnapshotItemDto {
  @ApiProperty({ description: '用户 ID' })
  userid: string;

  @ApiPropertyOptional({ description: '公司名称' })
  company: string | null;

  @ApiPropertyOptional({ description: '账号负责人名称' })
  owner: string | null;

  @ApiPropertyOptional({ description: '套餐名称' })
  planName: string | null;

  @ApiProperty({ description: '存储已使用（字节）' })
  storageUsed: number;

  @ApiPropertyOptional({ description: '存储上限（字节）' })
  storageLimit: number | null;

  @ApiPropertyOptional({ description: '存储使用率（0-100）' })
  storageUsagePercent: number | null;

  @ApiProperty({ description: '流量已使用（字节）' })
  trafficUsed: number;

  @ApiPropertyOptional({ description: '流量上限（字节）' })
  trafficLimit: number | null;

  @ApiPropertyOptional({ description: '流量使用率（0-100）' })
  trafficUsagePercent: number | null;

  @ApiPropertyOptional({ description: '距离到期天数' })
  daysUntilExpire: number | null;

  @ApiProperty({ description: '是否已过期' })
  isExpired: boolean;

  @ApiProperty({ description: '专栏数' })
  columnCount: number;

  @ApiProperty({ description: '自定义页面数' })
  customPageCount: number;

  @ApiProperty({ description: '视频数' })
  videoCount: number;

  @ApiProperty({ description: '健康等级', enum: HealthRuleSeverity })
  health: HealthRuleSeverity;

  @ApiProperty({ description: '健康建议文案' })
  advice: string;

  @ApiProperty({ description: '是否内部账号' })
  isInternal: boolean;
}

export class PlatformAccountSnapshotPageDto {
  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页条数' })
  pageSize: number;

  @ApiProperty({ description: '总条数' })
  total: number;

  @ApiProperty({
    description: '账号快照列表',
    type: () => PlatformAccountSnapshotItemDto,
    isArray: true,
  })
  list: PlatformAccountSnapshotItemDto[];
}
