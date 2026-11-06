import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { TrendPreset } from '../overview-date.util';

export class OverviewPlaybackTrendQueryDto {
  @IsOptional()
  @IsIn(['7d', '30d'])
  preset?: TrendPreset;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;
}

export class OverviewPlaybackTopVideosQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  limit?: number;
}
