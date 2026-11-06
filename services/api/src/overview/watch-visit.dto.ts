import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  WATCH_PAGE_TYPES,
  WATCH_VISIT_EVENT_TYPES,
  WatchPageType,
  WatchVisitEventType,
} from './watch-stats.types';

export class CreateWatchVisitDto {
  @IsIn(WATCH_PAGE_TYPES)
  pageType: WatchPageType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  resourceId: string;

  @IsIn(WATCH_VISIT_EVENT_TYPES)
  eventType: WatchVisitEventType;

  @IsInt()
  @Min(0)
  @Max(1)
  fromQrcode: 0 | 1;

  @IsString()
  @IsOptional()
  @MaxLength(64)
  sessionId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  visitorKey: string;

  @IsString()
  @IsOptional()
  @MaxLength(10)
  currentDay?: string;

  @IsDateString()
  @IsOptional()
  visitTime?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  dwellMs?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  stayTick?: number;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  clickTarget?: string;

  @IsString()
  @IsOptional()
  @MaxLength(512)
  visitPath?: string;

  @IsString()
  @IsOptional()
  @MaxLength(512)
  userAgent?: string;
}

export class WatchStatsQueryDto {
  @IsIn(['7d', '30d'])
  @IsOptional()
  preset?: '7d' | '30d';

  @IsString()
  @IsOptional()
  startDate?: string;

  @IsString()
  @IsOptional()
  endDate?: string;
}
