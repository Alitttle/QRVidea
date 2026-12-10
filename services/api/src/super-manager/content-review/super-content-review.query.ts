import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { UserContent } from '../../content/content.entity';

export class SuperContentReviewQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @IsOptional()
  @IsIn(['video', 'image', 'link', 'audio', 'file'])
  type?: UserContent['type'];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  keyword?: string;
}
