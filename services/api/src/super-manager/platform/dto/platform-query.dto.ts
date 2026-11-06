import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { SuperAuditAlertStatus } from '../entities/super-audit-alert.entity';

export class PlatformAssetsQueryDto {
  @ApiPropertyOptional({ description: '按账号筛选' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  userid?: string;
}

export class PlatformPlanUsageQueryDto {
  @ApiPropertyOptional({ description: '按账号筛选' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  userid?: string;
}

export class PlatformRiskSignalsQueryDto {
  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页条数', default: 20 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;
}

export class PlatformAuditListQueryDto {
  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 1)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页条数', default: 20 })
  @IsOptional()
  @Transform(({ value }) => Number(value) || 20)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @ApiPropertyOptional({ enum: SuperAuditAlertStatus, description: '状态筛选' })
  @IsOptional()
  @IsEnum(SuperAuditAlertStatus)
  status?: SuperAuditAlertStatus;
}

export class UpdateAuditAlertStatusDto {
  @ApiPropertyOptional({
    enum: SuperAuditAlertStatus,
    description: '更新后的状态',
  })
  @IsEnum(SuperAuditAlertStatus)
  status: SuperAuditAlertStatus;
}
