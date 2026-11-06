import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class LikeVideoDto {
  @ApiProperty({
    description: '视频ID（video_pool_id）',
    example: 'abc123video',
    maxLength: 32,
  })
  @IsNotEmpty({ message: '视频ID不能为空' })
  @IsString()
  @MaxLength(32, { message: '视频ID长度不能超过32' })
  video_pool_id: string;

  @ApiPropertyOptional({
    description:
      '本次累加的点赞次数，前端可将连续点击聚合后一次性上报，默认 1，最大 100',
    example: 5,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt({ message: '点赞次数必须是整数' })
  @Min(1, { message: '点赞次数最少为 1' })
  @Max(100, { message: '单次累计点赞次数不能超过 100' })
  count?: number;
}
